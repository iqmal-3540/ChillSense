import { ref, onValue } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";
import { db, initNavigationAuth } from "./firebase-config.js";

initNavigationAuth();

let tempThreshold = 8.0;
let currThreshold = 5.0;
let latestTelemetry = {
  current_temp: 0,
  voltage: 0,
  current_draw: 0,
  active_power: 0,
  timestamp: "-"
};

const dbStatusEl = document.getElementById("dbStatus");

onValue(ref(db, "settings/chiller_01"), (snapshot) => {
  if (snapshot.exists()) {
    const data = snapshot.val();
    tempThreshold = Number(data.temp_threshold ?? 8.0);
    currThreshold = Number(data.current_threshold ?? 5.0);
    renderDashboard(latestTelemetry);
  }
});

onValue(ref(db, "live_data/chiller_01"), (snapshot) => {
  dbStatusEl.textContent = "Connected";
  if (snapshot.exists()) {
    latestTelemetry = snapshot.val();
    renderDashboard(latestTelemetry);
  }
}, () => {
  dbStatusEl.textContent = "Connection Error";
});

function renderDashboard(data) {
  const temp = Number(data.current_temp ?? 0);
  const volt = Number(data.voltage ?? 0);
  const curr = Number(data.current_draw ?? 0);
  const power = Number(data.active_power ?? volt * curr);

  document.getElementById("tempVal").textContent = temp.toFixed(1);
  document.getElementById("voltVal").textContent = volt.toFixed(1);
  document.getElementById("currVal").textContent = curr.toFixed(2);
  document.getElementById("powerVal").textContent = power.toFixed(1);
  document.getElementById("lastSyncTime").textContent = data.timestamp || new Date().toLocaleTimeString();

  const banner = document.getElementById("statusBanner");
  const title = document.getElementById("statusTitle");
  const desc = document.getElementById("statusDesc");

  if (curr > currThreshold) {
    banner.className = "status-banner status-critical";
    title.textContent = "CRITICAL OVERLOAD";
    desc.textContent = `Current (${curr.toFixed(2)}A) exceeded limit (${currThreshold}A).`;
  } else if (temp > tempThreshold) {
    banner.className = "status-banner status-warning";
    title.textContent = "TEMPERATURE WARNING";
    desc.textContent = `Temperature (${temp.toFixed(1)}°C) exceeded limit (${tempThreshold}°C).`;
  } else {
    banner.className = "status-banner status-normal";
    title.textContent = "SYSTEM NORMAL";
    desc.textContent = "All thermal and electrical parameters are within safe limits.";
  }
}