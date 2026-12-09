import { ref, onValue, query, limitToLast } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";
import { db, initNavigationAuth } from "./firebase-config.js";
import { DEFAULT_DEVICE, getSelectedDevice, setSelectedDevice, watchDevices, fillSelect, deviceLabel } from "./chillers.js";
import { toGmt8, fileStamp } from "./time.js";

initNavigationAuth();

const selectEl = document.getElementById("deviceSelect");
let selected = getSelectedDevice(); // "" = all chillers
let allSettings = {};
let historyList = [];

watchDevices((ids, settings) => {
  allSettings = settings;
  fillSelect(selectEl, ids, settings, selected, { all: true });
  renderTable();
});

selectEl.addEventListener("change", () => {
  selected = selectEl.value;
  if (selected) setSelectedDevice(selected);
  renderTable();
});

onValue(query(ref(db, "history"), limitToLast(300)), (snapshot) => {
  historyList = [];
  if (snapshot.exists()) {
    snapshot.forEach((child) => {
      historyList.push(child.val());
    });
  }
  renderTable();
});

const idOf = (item) => item.device_id || DEFAULT_DEVICE;

function visibleRows() {
  return historyList.filter((item) => !selected || idOf(item) === selected);
}

function getStatus(item, temp, curr) {
  const s = allSettings[idOf(item)] || {};
  const tLimit = Number(s.temp_threshold ?? 8.0);
  const cLimit = Number(s.current_threshold ?? 5.0);
  if (curr > cLimit) return "CRITICAL";
  if (temp > tLimit) return "WARNING";
  return "NORMAL";
}

function readRow(item) {
  const temp = Number(item.temperature ?? item.hourly_temp_logs ?? 0);
  const volt = Number(item.voltage ?? 0);
  const curr = Number(item.current ?? 0);
  const power = Number(item.power ?? item.daily_energy_records ?? volt * curr);
  return { temp, volt, curr, power, st: getStatus(item, temp, curr) };
}

function renderTable() {
  const tbody = document.getElementById("logTableBody");
  tbody.innerHTML = "";

  [...visibleRows()].reverse().slice(0, 50).forEach((item) => {
    const { temp, volt, curr, power, st } = readRow(item);
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${toGmt8(item.timestamp)}</td>
      <td></td>
      <td>${temp.toFixed(1)}</td>
      <td>${volt.toFixed(1)}</td>
      <td>${curr.toFixed(2)}</td>
      <td>${power.toFixed(1)}</td>
      <td><span class="badge badge-${st}">${st}</span></td>
    `;
    tr.children[1].textContent = deviceLabel(idOf(item), allSettings); // textContent: chiller names are user-typed
    tbody.appendChild(tr);
  });
}

const csvCell = (v) => {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

document.getElementById("exportCsvBtn").addEventListener("click", () => {
  const rows = visibleRows();
  if (rows.length === 0) {
    alert("No history data available to export.");
    return;
  }

  let csv = "Timestamp (GMT+8),Chiller ID,Chiller Name,Temperature(C),Voltage(V),Current(A),Power(W),Status\n";
  rows.forEach((item) => {
    const { temp, volt, curr, power, st } = readRow(item);
    const id = idOf(item);
    csv += [
      toGmt8(item.timestamp),
      csvCell(id),
      csvCell(allSettings[id]?.name ?? ""),
      temp.toFixed(1),
      volt.toFixed(1),
      curr.toFixed(2),
      power.toFixed(1),
      st
    ].join(",") + "\n";
  });

  // BOM so Excel opens it as UTF-8
  const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `ChillSense_${selected || "all_chillers"}_${fileStamp()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
});
