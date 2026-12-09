import { formatLocal, displayLabel } from "./time.js";

const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const COLORS = { CRITICAL: "#c62828", WARNING: "#ef6c00", NORMAL: "#2e7d32", TEST: "#455a64" };

function row(label, value) {
  return `<tr><td style="padding:6px 12px;color:#555">${esc(label)}</td><td style="padding:6px 12px"><strong>${esc(value)}</strong></td></tr>`;
}

function wrap(level, title, intro, rowsHtml) {
  return `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;border:1px solid #ddd;border-radius:8px;overflow:hidden">
  <div style="background:${COLORS[level]};color:#fff;padding:16px 20px"><h2 style="margin:0">${esc(title)}</h2></div>
  <div style="padding:16px 20px"><p style="margin:0 0 12px">${esc(intro)}</p>
  <table style="border-collapse:collapse;width:100%;background:#fafafa">${rowsHtml}</table>
  <p style="color:#888;font-size:12px;margin-top:16px">Sent automatically by ChillSense.</p></div></div>`;
}

export function buildAlertEmail(deviceId, result, data) {
  const tz = displayLabel();
  const when = `${formatLocal(data?.timestamp)} (${tz})`;
  const { level, reasons, temp, curr, tempLimit, currLimit } = result;
  const reasonText = reasons
    .map((r) => `${r.label}: ${r.value.toFixed(r.unit === "A" ? 2 : 1)} ${r.unit} (limit ${r.limit} ${r.unit})`)
    .join("; ");
  const subject = `[${level}] ChillSense: ${deviceId} - ${reasons.map((r) => r.label.toLowerCase()).join(" + ")}`;
  const volt = Number(data?.voltage ?? 0);
  const power = Number(data?.active_power ?? volt * curr);

  const text = [
    `ChillSense ${level} ALERT`,
    `Device: ${deviceId}`,
    reasonText,
    "",
    `Temperature: ${temp.toFixed(1)} C (limit ${tempLimit})`,
    `Current: ${curr.toFixed(2)} A (limit ${currLimit})`,
    `Voltage: ${volt.toFixed(1)} V`,
    `Active power: ${power.toFixed(1)} W`,
    `Reading time: ${when}`
  ].join("\n");

  const rows =
    row("Device", deviceId) +
    row("Status", level) +
    reasons
      .map((r) => row(r.label, `${r.value.toFixed(r.unit === "A" ? 2 : 1)} ${r.unit} (limit ${r.limit} ${r.unit})`))
      .join("") +
    row("Temperature", `${temp.toFixed(1)} °C (limit ${tempLimit})`) +
    row("Current", `${curr.toFixed(2)} A (limit ${currLimit})`) +
    row("Voltage", `${volt.toFixed(1)} V`) +
    row("Active power", `${power.toFixed(1)} W`) +
    row("Reading time", when);

  const title = level === "CRITICAL" ? "CRITICAL ALERT" : "WARNING";
  return { subject, text, html: wrap(level, `${title}: ${deviceId}`, reasonText, rows) };
}

export function buildRecoveryEmail(deviceId, result, data) {
  const { temp, curr } = result;
  const when = `${formatLocal(data?.timestamp)} (${displayLabel()})`;
  const subject = `[RESOLVED] ChillSense: ${deviceId} is back to normal`;
  const text = `${deviceId} is back within safe limits.\nTemperature: ${temp.toFixed(1)} C\nCurrent: ${curr.toFixed(2)} A\nReading time: ${when}`;
  const rows =
    row("Device", deviceId) +
    row("Temperature", `${temp.toFixed(1)} °C`) +
    row("Current", `${curr.toFixed(2)} A`) +
    row("Reading time", when);
  return { subject, text, html: wrap("NORMAL", `Resolved: ${deviceId}`, "All parameters are back within safe limits.", rows) };
}

export function buildTestEmail() {
  const subject = "ChillSense: test email";
  const text = "This is a test email from your ChillSense alert server. Email alerts are working.";
  return { subject, text, html: wrap("TEST", "Test email", text, row("Sent at", `${formatLocal(new Date())} (${displayLabel()})`)) };
}
