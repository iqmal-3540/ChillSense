import { ref, onValue } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";
import { db, initNavigationAuth } from "./firebase-config.js";
import { DEFAULT_DEVICE, getSelectedDevice, setSelectedDevice, watchDevices, fillSelect } from "./chillers.js";
import { toGmt8, DISPLAY_TZ_LABEL } from "./time.js";

initNavigationAuth();

const EMPTY_TELEMETRY = { empty: true, current_temp: 0, voltage: 0, current_draw: 0, active_power: 0, timestamp: "-" };

let deviceId = "";
let tempThreshold = 8.0;
let currThreshold = 5.0;
let latestTelemetry = { ...EMPTY_TELEMETRY };
let alertStatus = null;
let currentLevel = "NORMAL";
let unsubscribers = [];

const dbStatusEl = document.getElementById("dbStatus");
const selectEl = document.getElementById("deviceSelect");

watchDevices((ids, settings) => {
  if (ids.length === 0) ids = [DEFAULT_DEVICE];
  const saved = getSelectedDevice();
  const wanted = ids.includes(deviceId) ? deviceId : ids.includes(saved) ? saved : ids[0];
  fillSelect(selectEl, ids, settings, wanted);
  if (wanted !== deviceId) selectDevice(wanted);
});

selectEl.addEventListener("change", () => selectDevice(selectEl.value));

function selectDevice(id) {
  deviceId = id;
  setSelectedDevice(id);
  unsubscribers.forEach((off) => off());
  unsubscribers = [];

  tempThreshold = 8.0;
  currThreshold = 5.0;
  latestTelemetry = { ...EMPTY_TELEMETRY };
  alertStatus = null;
  renderDashboard(latestTelemetry);

  unsubscribers.push(
    onValue(ref(db, `settings/${id}`), (snapshot) => {
      const data = snapshot.val() || {};
      tempThreshold = Number(data.temp_threshold ?? 8.0);
      currThreshold = Number(data.current_threshold ?? 5.0);
      renderDashboard(latestTelemetry);
    })
  );

  unsubscribers.push(
    onValue(
      ref(db, `live_data/${id}`),
      (snapshot) => {
        dbStatusEl.textContent = "Connected";
        latestTelemetry = snapshot.exists() ? snapshot.val() : { ...EMPTY_TELEMETRY };
        renderDashboard(latestTelemetry);
      },
      () => { dbStatusEl.textContent = "Connection Error"; }
    )
  );

  // Written by the alert server whenever it sends (or fails to send) an alert email.
  unsubscribers.push(
    onValue(ref(db, `alert_status/${id}`), (snapshot) => {
      alertStatus = snapshot.exists() ? snapshot.val() : null;
      renderAlertNotice();
    })
  );
}

function renderDashboard(data) {
  const temp = Number(data.current_temp ?? 0);
  const volt = Number(data.voltage ?? 0);
  const curr = Number(data.current_draw ?? 0);
  const power = Number(data.active_power ?? volt * curr);

  // tempVal is set inside renderTempGauge()
  document.getElementById("voltVal").textContent = volt.toFixed(1);
  document.getElementById("currVal").textContent = curr.toFixed(2);
  document.getElementById("powerVal").textContent = power.toFixed(1);
  document.getElementById("lastSyncTime").textContent =
    data.timestamp && data.timestamp !== "-" ? `${toGmt8(data.timestamp)} (${DISPLAY_TZ_LABEL})` : "-";

  const banner = document.getElementById("statusBanner");
  const title = document.getElementById("statusTitle");
  const desc = document.getElementById("statusDesc");

  if (curr > currThreshold) {
    currentLevel = "CRITICAL";
    banner.className = "status-banner status-critical";
    title.textContent = "CRITICAL OVERLOAD";
    desc.textContent = `Current (${curr.toFixed(2)}A) exceeded limit (${currThreshold}A).`;
  } else if (temp > tempThreshold) {
    currentLevel = "WARNING";
    banner.className = "status-banner status-warning";
    title.textContent = "TEMPERATURE WARNING";
    desc.textContent = `Temperature (${temp.toFixed(1)}°C) exceeded limit (${tempThreshold}°C).`;
  } else {
    currentLevel = "NORMAL";
    banner.className = "status-banner status-normal";
    title.textContent = "SYSTEM NORMAL";
    desc.textContent = "All thermal and electrical parameters are within safe limits.";
  }
  renderTempGauge(data, temp);

  const hasData = !data.empty;
  setArc("volt", hasData ? volt : 0, 300);
  setArc("curr", hasData ? curr : 0, Math.ceil(Math.max(currThreshold * 1.5, curr)), curr > currThreshold);
  setArc("power", hasData ? power : 0, Math.ceil(Math.max(1000, power) / 500) * 500);
  if (!hasData) ["voltVal", "currVal", "powerVal"].forEach((id) => { document.getElementById(id).textContent = "--"; });
  renderAlertNotice();
}

function setArc(name, value, max, danger = false) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100)) || 0;
  const arc = document.getElementById(`${name}Arc`);
  arc.setAttribute("stroke-dasharray", `${pct} 100`);
  arc.classList.toggle("is-danger", danger);
  document.getElementById(`${name}Max`).textContent = max;
}

function renderTempGauge(data, temp) {
  const hasData = !data.empty && data.current_temp != null; // timestamp not required
  const warm = hasData && temp > tempThreshold;

  // Same scale as the landing page: -2..14°C -> bar height 12%..95%
  const clamped = Math.max(-2, Math.min(14, temp));
  const pct = hasData ? Math.max(12, Math.min(95, ((clamped + 2) / 16) * 100)) : 0;

  const fill = document.getElementById("thermometerFill");
  const ring = document.getElementById("tempRing");

  fill.style.height = `${pct}%`;
  fill.classList.toggle("is-warm", warm);
  ring.classList.toggle("is-warm", warm);

  document.getElementById("tempVal").textContent = hasData ? temp.toFixed(1) : "--";
  document.getElementById("gaugeState").textContent =
    !hasData ? "Waiting for data" : warm ? "Above Threshold" : "Optimal Chilling";

  const badge = document.getElementById("gaugeBadge");
  const level = hasData ? currentLevel : "WAITING";
  badge.textContent = level;
  badge.className = `status-pill pill-${level.toLowerCase()}`;
  document.getElementById("gaugeDevice").textContent = selectEl.selectedOptions[0]?.textContent || deviceId;
}

function renderAlertNotice() {
  const box = document.getElementById("alertNotice");
  if (currentLevel === "NORMAL") {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  box.classList.remove("alert-failed");

  if (!alertStatus) {
    box.textContent = "No alert email recorded yet. If this stays, check that the alert server is running (npm run alerts).";
  } else if (alertStatus.ok) {
    box.textContent = `Alert email sent to ${alertStatus.sent_to} at ${toGmt8(alertStatus.sent_at)} (${DISPLAY_TZ_LABEL}).`;
  } else {
    box.classList.add("alert-failed");
    box.textContent = `Alert email NOT sent: ${alertStatus.error || "unknown error"} (${toGmt8(alertStatus.sent_at)} ${DISPLAY_TZ_LABEL}).`;
  }
}
