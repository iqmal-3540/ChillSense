import { ref, set, push, onValue } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";
import { db, initNavigationAuth } from "./firebase-config.js";
import { DEFAULT_DEVICE, getSelectedDevice, setSelectedDevice, watchDevices, fillSelect, isValidDeviceId } from "./chillers.js";

initNavigationAuth();

const selectEl = document.getElementById("deviceSelect");
const nameEl = document.getElementById("chillerNameInput");
const tempEl = document.getElementById("tempLimitInput");
const currEl = document.getElementById("currLimitInput");
const emailEl = document.getElementById("alertEmailInput");

let deviceId = "";
let knownIds = [];
let knownSettings = {};
const unsavedIds = new Set(); // chillers added here but not saved to Firebase yet
let stopSettingsListener = null;

watchDevices((ids, settings) => {
  knownSettings = settings;
  knownIds = [...new Set([...ids, ...unsavedIds])].sort();
  if (knownIds.length === 0) knownIds = [DEFAULT_DEVICE];

  const saved = getSelectedDevice();
  const wanted = knownIds.includes(deviceId) ? deviceId : knownIds.includes(saved) ? saved : knownIds[0];
  fillSelect(selectEl, knownIds, settings, wanted);
  if (wanted !== deviceId) selectDevice(wanted);
});

selectEl.addEventListener("change", () => selectDevice(selectEl.value));

function selectDevice(id) {
  deviceId = id;
  setSelectedDevice(id);
  document.getElementById("simTarget").textContent = id;

  if (stopSettingsListener) stopSettingsListener();
  stopSettingsListener = onValue(ref(db, `settings/${id}`), (snapshot) => {
    const data = snapshot.val() || {};
    nameEl.value = data.name ?? "";
    tempEl.value = data.temp_threshold ?? 8.0;
    currEl.value = data.current_threshold ?? 5.0;
    emailEl.value = data.alert_email ?? "";
  });
}

document.getElementById("addChillerBtn").addEventListener("click", () => {
  const input = document.getElementById("newChillerInput");
  const id = input.value.trim();
  if (!isValidDeviceId(id)) {
    alert("Chiller ID can only use letters, numbers, _ and - (max 40 characters).");
    return;
  }
  if (!knownIds.includes(id)) {
    unsavedIds.add(id);
    knownIds = [...knownIds, id].sort();
  }
  fillSelect(selectEl, knownIds, knownSettings, id);
  selectDevice(id);
  input.value = "";
});

document.getElementById("saveThresholdBtn").addEventListener("click", async () => {
  const tVal = parseFloat(tempEl.value);
  const cVal = parseFloat(currEl.value);
  const emailVal = emailEl.value.trim();

  if (isNaN(tVal) || isNaN(cVal)) {
    alert("Please enter valid numeric thresholds.");
    return;
  }

  await set(ref(db, `settings/${deviceId}`), {
    name: nameEl.value.trim(),
    temp_threshold: tVal,
    current_threshold: cVal,
    alert_email: emailVal
  });
  unsavedIds.delete(deviceId);
  alert(`Settings saved for ${deviceId}.`);
});

async function pushSimulation(temp, volt, curr) {
  const now = new Date().toISOString().replace("T", " ").substring(0, 19); // stored in UTC
  const power = Number((volt * curr).toFixed(1));

  await set(ref(db, `live_data/${deviceId}`), {
    device_id: deviceId,
    current_temp: temp,
    voltage: volt,
    current_draw: curr,
    active_power: power,
    timestamp: now
  });

  await push(ref(db, "history"), {
    device_id: deviceId,
    temperature: temp,
    voltage: volt,
    current: curr,
    power: power,
    timestamp: now
  });

  alert(`Simulated reading pushed for ${deviceId}.`);
}

document.getElementById("simNormalBtn").addEventListener("click", () => pushSimulation(4.2, 238.0, 2.10));
document.getElementById("simWarningBtn").addEventListener("click", () => pushSimulation(10.5, 238.0, 2.30));
document.getElementById("simCriticalBtn").addEventListener("click", () => pushSimulation(6.0, 238.0, 6.50));

// ---- Send test email (needs the local alert-server running) ----
const ALERT_SERVER_URL = import.meta.env?.VITE_ALERT_SERVER_URL || "http://127.0.0.1:3001";

document.getElementById("testEmailBtn").addEventListener("click", async () => {
  const btn = document.getElementById("testEmailBtn");
  const to = emailEl.value.trim();
  if (!to) {
    alert("Enter and save an alert email first.");
    return;
  }

  btn.disabled = true;
  btn.textContent = "Sending...";
  try {
    const res = await fetch(`${ALERT_SERVER_URL}/api/test-email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to })
    });
    const out = await res.json().catch(() => ({}));
    alert(res.ok ? `Test email sent to ${to}.` : out.error || "Failed to send test email.");
  } catch {
    alert("Cannot reach the alert server at " + ALERT_SERVER_URL + ".\n\nOpen a second terminal and run:  npm run alerts\nThen check that terminal for errors (Gmail / Firebase key).");
  } finally {
    btn.disabled = false;
    btn.textContent = "Send test email";
  }
});
