import { ref, set, push, onValue } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";
import { db, initNavigationAuth } from "./firebase-config.js";

initNavigationAuth();

onValue(ref(db, "settings/chiller_01"), (snapshot) => {
  if (snapshot.exists()) {
    const data = snapshot.val();
    document.getElementById("tempLimitInput").value = data.temp_threshold ?? 8.0;
    document.getElementById("currLimitInput").value = data.current_threshold ?? 5.0;
    document.getElementById("alertEmailInput").value = data.alert_email ?? "";
  }
});

document.getElementById("saveThresholdBtn").addEventListener("click", async () => {
  const tVal = parseFloat(document.getElementById("tempLimitInput").value);
  const cVal = parseFloat(document.getElementById("currLimitInput").value);
  const emailVal = document.getElementById("alertEmailInput").value.trim();

  if (isNaN(tVal) || isNaN(cVal)) {
    alert("Please enter valid numeric thresholds.");
    return;
  }

  await set(ref(db, "settings/chiller_01"), {
    temp_threshold: tVal,
    current_threshold: cVal,
    alert_email: emailVal
  });
  alert("Thresholds saved successfully.");
});

async function pushSimulation(temp, volt, curr) {
  const now = new Date().toISOString().replace("T", " ").substring(0, 19);
  const power = Number((volt * curr).toFixed(1));

  await set(ref(db, "live_data/chiller_01"), {
    device_id: "chiller_01",
    current_temp: temp,
    voltage: volt,
    current_draw: curr,
    active_power: power,
    timestamp: now
  });

  await push(ref(db, "history"), {
    device_id: "chiller_01",
    temperature: temp,
    voltage: volt,
    current: curr,
    power: power,
    timestamp: now
  });

  alert("Simulated reading pushed to Firebase.");
}

document.getElementById("simNormalBtn").addEventListener("click", () => pushSimulation(4.2, 238.0, 2.10));
document.getElementById("simWarningBtn").addEventListener("click", () => pushSimulation(10.5, 238.0, 2.30));
document.getElementById("simCriticalBtn").addEventListener("click", () => pushSimulation(6.0, 238.0, 6.50));