import "dotenv/config";
import fs from "node:fs";
import express from "express";
import cors from "cors";
import nodemailer from "nodemailer";
import admin from "firebase-admin";
import { classify, decide } from "./alert-logic.js";
import { buildAlertEmail, buildRecoveryEmail, buildTestEmail } from "./email-templates.js";
import { utcStamp } from "./time.js";

const env = process.env;

function requireEnv(name) {
  if (!env[name] || !env[name].trim()) {
    console.error(`Missing ${name} in alert-server/.env (see .env.example)`);
    process.exit(1);
  }
  return env[name].trim();
}

const GMAIL_USER = requireEnv("GMAIL_USER");
const GMAIL_APP_PASSWORD = requireEnv("GMAIL_APP_PASSWORD").replace(/\s+/g, "");
const DATABASE_URL = requireEnv("FIREBASE_DATABASE_URL");
const CREDENTIALS_PATH = requireEnv("GOOGLE_APPLICATION_CREDENTIALS");

const PORT = Number(env.PORT || 3001);
const CHILLER_ID = (env.CHILLER_ID || "chiller_01").trim();
const COOLDOWN_MS = Number(env.ALERT_COOLDOWN_MINUTES || 5) * 60_000;
const SEND_RECOVERY = String(env.SEND_RECOVERY_EMAIL || "false").toLowerCase() === "true";
const FALLBACK_EMAIL = (env.ALERT_FALLBACK_EMAIL || "").trim();
const DEFAULTS = {
  temp: Number(env.DEFAULT_TEMP_THRESHOLD || 8.0),
  current: Number(env.DEFAULT_CURRENT_THRESHOLD || 5.0)
};
const ALLOWED_ORIGINS = (env.ALLOWED_ORIGINS || "http://localhost:5173,http://127.0.0.1:5173").split(",").map((s) => s.trim()).filter(Boolean);

// ---------- Firebase Admin ----------
admin.initializeApp({
  credential: admin.credential.cert(JSON.parse(fs.readFileSync(CREDENTIALS_PATH, "utf8"))),
  databaseURL: DATABASE_URL
});
const db = admin.database();

// ---------- Gmail SMTP ----------
const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 465,
  secure: true,
  auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD }
});

async function sendMail(to, { subject, text, html }) {
  return transporter.sendMail({
    from: `"${env.MAIL_FROM_NAME || "ChillSense Alerts"}" <${GMAIL_USER}>`,
    to,
    subject,
    text,
    html
  });
}

// ---------- State ----------
let allSettings = {}; // { chiller_01: { temp_threshold, current_threshold, alert_email }, ... }
const deviceState = new Map(); // deviceId -> { level, lastSentAt }

function recipientFor(deviceId) {
  return (allSettings[deviceId]?.alert_email || "").trim() || FALLBACK_EMAIL;
}

function chillerLabel(deviceId) {
  const name = (allSettings[deviceId]?.name || "").trim();
  return name ? `${name} (${deviceId})` : deviceId;
}

// Shown on the dashboard ("Alert email sent to ... at ...").
function writeStatus(deviceId, status) {
  db.ref(`alert_status/${deviceId}`)
    .set({ ...status, sent_at: utcStamp() })
    .catch((err) => console.error(`[${deviceId}] could not write alert_status: ${err.message}`));
}

function clearStatus(deviceId) {
  db.ref(`alert_status/${deviceId}`)
    .remove()
    .catch((err) => console.error(`[${deviceId}] could not clear alert_status: ${err.message}`));
}

let emailAlertsOn = true; // switch on the Setting page
db.ref("preferences/email_alerts").on("value", (snap) => { emailAlertsOn = snap.val() !== false; });

async function handleReading(deviceId, data) {
  if (!data || typeof data !== "object") return;

  const result = classify(data, allSettings[deviceId], DEFAULTS);
  const prev = deviceState.get(deviceId);
  const { action, next } = decide(prev, result.level, Date.now(), { cooldownMs: COOLDOWN_MS, sendRecovery: SEND_RECOVERY });
  deviceState.set(deviceId, next);

  // Back to normal (or first reading after the server started): remove the old dashboard notice.
  if (result.level === "NORMAL" && (!prev || prev.level !== "NORMAL")) clearStatus(deviceId);

  if (action === "none") return;

  if (!emailAlertsOn) {
    if (action === "alert") writeStatus(deviceId, { ok: false, level: result.level, error: "Email alerts are turned off in Setting" });
    return;
  }

  const label = chillerLabel(deviceId);
  const reasonText = result.reasons.map((r) => r.label).join(" + ");
  const to = recipientFor(deviceId);
  if (!to) {
    console.warn(`[${deviceId}] ${result.level} but no alert email set (Configuration page or ALERT_FALLBACK_EMAIL).`);
    if (action === "alert") writeStatus(deviceId, { ok: false, level: result.level, reasons: reasonText, error: "No alert email saved for this chiller" });
    return;
  }

  const mail = action === "recovery" ? buildRecoveryEmail(label, result, data) : buildAlertEmail(label, result, data);
  try {
    await sendMail(to, mail);
    console.log(`[${deviceId}] ${action === "recovery" ? "RECOVERY" : result.level} email sent to ${to}`);
    if (action === "alert") writeStatus(deviceId, { ok: true, level: result.level, reasons: reasonText, sent_to: to });
  } catch (err) {
    console.error(`[${deviceId}] failed to send email: ${err.message}`);
    if (action === "alert") {
      writeStatus(deviceId, { ok: false, level: result.level, reasons: reasonText, sent_to: to, error: "Email failed - check the alert server window" });
      // Retry in about a minute instead of waiting for the full cooldown.
      deviceState.set(deviceId, { level: next.level, lastSentAt: Date.now() - COOLDOWN_MS + 60_000 });
    }
  }
}

// ---------- Firebase listeners ----------
db.ref("settings").on("value", (snap) => {
  allSettings = snap.val() || {};
  console.log(`Settings loaded for ${Object.keys(allSettings).length} device(s).`);
});

// This installation monitors a single configured chiller.
db.ref(`live_data/${CHILLER_ID}`).on("value", (snap) => {
  if (snap.exists()) handleReading(CHILLER_ID, snap.val());
});

// ---------- HTTP API ----------
const app = express();
app.use(cors({ origin: ALLOWED_ORIGINS }));
app.use(express.json({ limit: "1kb" }));

app.get("/health", (_req, res) => res.json({ ok: true }));

let lastTestAt = 0;
app.post("/api/test-email", async (req, res) => {
  const to = String(req.body?.to || "").trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) {
    return res.status(400).json({ ok: false, error: "Enter a valid email address." });
  }

  // Only allow addresses already saved as an alert email (stops the endpoint being used to spam others).
  const known = new Set(
    [...Object.values(allSettings).map((s) => (s?.alert_email || "").trim().toLowerCase()), FALLBACK_EMAIL.toLowerCase()].filter(Boolean)
  );
  if (!known.has(to.toLowerCase())) {
    return res.status(403).json({ ok: false, error: "Save this email in Configuration first, then send the test." });
  }

  if (Date.now() - lastTestAt < 15_000) {
    return res.status(429).json({ ok: false, error: "Please wait a few seconds before sending another test." });
  }
  lastTestAt = Date.now();

  try {
    await sendMail(to, buildTestEmail());
    res.json({ ok: true });
  } catch (err) {
    console.error("Test email failed:", err.message);
    res.status(502).json({ ok: false, error: "Could not send email. Check GMAIL_USER / GMAIL_APP_PASSWORD." });
  }
});

// Localhost only: the server runs on your PC and is not meant to be exposed.
// Listen on IPv4 AND IPv6 loopback, because the browser may resolve "localhost" to either one.
app.listen(PORT, "127.0.0.1", () => {
  console.log(`ChillSense alert server running on http://localhost:${PORT}`);
  console.log(`Monitoring chiller: ${CHILLER_ID}`);
  console.log(`Cooldown: ${COOLDOWN_MS / 60_000} min | Recovery emails: ${SEND_RECOVERY}`);
  transporter.verify().then(
    () => console.log("Gmail SMTP connection OK."),
    (err) => console.error("Gmail SMTP check failed:", err.message)
  );
});
app.listen(PORT, "::1").on("error", () => {
  /* IPv6 loopback not available on this PC - IPv4 is enough */
});
