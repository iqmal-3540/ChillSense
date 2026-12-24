import { ref, set, push, onValue } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";
import { db, initNavigationAuth } from "./firebase-config.js";
import { DEFAULT_DEVICE } from "./chillers.js";

initNavigationAuth();

const deviceId = DEFAULT_DEVICE;
const nameEl = document.getElementById("chillerNameInput");
const tempEl = document.getElementById("tempLimitInput");
const currEl = document.getElementById("currLimitInput");
const emailEl = document.getElementById("alertEmailInput");
const simTargetEl = document.getElementById("simTarget");
simTargetEl.textContent = deviceId;

onValue(ref(db, `settings/${deviceId}`), (snapshot) => {
  const data = snapshot.val() || {};
  nameEl.value = data.name ?? "";
  tempEl.value = data.temp_threshold ?? 8.0;
  currEl.value = data.current_threshold ?? 5.0;
  emailEl.value = data.alert_email ?? "";
});

document.getElementById("saveThresholdBtn").addEventListener("click", async () => {
  const tempThreshold = Number(tempEl.value);
  const currentThreshold = Number(currEl.value);
  const alertEmail = emailEl.value.trim();

  if (tempEl.value.trim() === "" || !Number.isFinite(tempThreshold)) {
    alert("Enter a valid temperature threshold in °C.");
    tempEl.focus();
    return;
  }
  if (currEl.value.trim() === "" || !Number.isFinite(currentThreshold)) {
    alert("Enter a valid maximum current in amps.");
    currEl.focus();
    return;
  }
  if (alertEmail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(alertEmail)) {
    alert("Enter a valid alert email address.");
    emailEl.focus();
    return;
  }

  try {
    await set(ref(db, `settings/${deviceId}`), {
      name: nameEl.value.trim(),
      temp_threshold: tempThreshold,
      current_threshold: currentThreshold,
      alert_email: alertEmail
    });
    alert(`Temperature warning threshold saved: ${tempThreshold.toFixed(1)} °C.`);
  } catch (error) {
    alert(`Could not save settings: ${error.message}`);
  }
});

async function pushSimulation(temp, voltage, current) {
  const timestamp = new Date().toISOString().replace("T", " ").substring(0, 19);
  const power = Number((voltage * current).toFixed(1));
  try {
    await set(ref(db, `live_data/${deviceId}`), {
      device_id: deviceId,
      current_temp: temp,
      voltage,
      current_draw: current,
      active_power: power,
      timestamp
    });
    await push(ref(db, "history"), {
      device_id: deviceId,
      temperature: temp,
      voltage,
      current,
      power,
      timestamp
    });
    alert(`Simulated reading pushed for ${deviceId}.`);
  } catch (error) {
    alert(`Simulation failed: ${error.message}`);
  }
}

document.getElementById("simNormalBtn").addEventListener("click", () => pushSimulation(4.2, 238.0, 2.10));
document.getElementById("simWarningBtn").addEventListener("click", () => pushSimulation(10.5, 238.0, 2.30));
document.getElementById("simCriticalBtn").addEventListener("click", () => pushSimulation(6.0, 238.0, 6.50));

const ALERT_SERVER_URL = import.meta.env?.VITE_ALERT_SERVER_URL || "http://127.0.0.1:3001";
document.getElementById("testEmailBtn").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  const to = emailEl.value.trim();
  if (!to) {
    alert("Enter and save an alert email first.");
    emailEl.focus();
    return;
  }

  button.disabled = true;
  button.textContent = "Sending...";
  try {
    const response = await fetch(`${ALERT_SERVER_URL}/api/test-email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to })
    });
    const result = await response.json().catch(() => ({}));
    alert(response.ok ? `Test email sent to ${to}.` : result.error || "Failed to send test email.");
  } catch {
    alert("Cannot reach the alert service. It must be running at " + ALERT_SERVER_URL + ".");
  } finally {
    button.disabled = false;
    button.textContent = "Send test email";
  }
});
