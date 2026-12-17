import { ref, onValue, query, limitToLast, remove, get, update } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";
import { db, initNavigationAuth } from "./firebase-config.js";
import { DEFAULT_DEVICE, getSelectedDevice, setSelectedDevice, watchDevices, fillSelect, deviceLabel } from "./chillers.js";
import { toGmt8, fileStamp } from "./time.js";

initNavigationAuth();

const selectEl = document.getElementById("deviceSelect");
let selected = getSelectedDevice(); // "" = all chillers
let allSettings = {};
let historyList = [];
const checked = new Set(); // record keys ticked by the user (survives live refresh)
const selectAllEl = document.getElementById("selectAll");
const deleteSelectedBtn = document.getElementById("deleteSelectedBtn");

watchDevices((ids, settings) => {
  allSettings = settings;
  fillSelect(selectEl, ids, settings, selected, { all: true });
  renderTable();
});

selectEl.addEventListener("change", () => {
  selected = selectEl.value;
  checked.clear();
  if (selected) setSelectedDevice(selected);
  renderTable();
});

onValue(query(ref(db, "history"), limitToLast(300)), (snapshot) => {
  historyList = [];
  if (snapshot.exists()) {
    snapshot.forEach((child) => {
      historyList.push({ ...child.val(), key: child.key }); // key needed for delete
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
      <td><input type="checkbox" class="row-check" aria-label="Select record" /></td>
      <td>${toGmt8(item.timestamp)}</td>
      <td></td>
      <td>${temp.toFixed(1)}</td>
      <td>${volt.toFixed(1)}</td>
      <td>${curr.toFixed(2)}</td>
      <td>${power.toFixed(1)}</td>
      <td><span class="badge badge-${st}">${st}</span></td>
      <td><button type="button" class="btn-delete">Delete</button></td>
    `;
    tr.children[2].textContent = deviceLabel(idOf(item), allSettings); // textContent: chiller names are user-typed
    tr.querySelector(".btn-delete").addEventListener("click", () => deleteLog(item));
    const box = tr.querySelector(".row-check");
    box.dataset.key = item.key;
    box.checked = checked.has(item.key);
    box.addEventListener("change", () => {
      box.checked ? checked.add(item.key) : checked.delete(item.key);
      syncSelection();
    });
    tbody.appendChild(tr);
  });
  syncSelection();
}

function syncSelection() {
  const boxes = [...document.querySelectorAll(".row-check")];
  const shown = new Set(boxes.map((b) => b.dataset.key));
  checked.forEach((k) => { if (!shown.has(k)) checked.delete(k); }); // never delete hidden rows
  selectAllEl.checked = boxes.length > 0 && checked.size === boxes.length;
  selectAllEl.indeterminate = checked.size > 0 && checked.size < boxes.length;
  deleteSelectedBtn.disabled = checked.size === 0;
  deleteSelectedBtn.textContent = checked.size ? `Delete Selected (${checked.size})` : "Delete Selected";
}

selectAllEl.addEventListener("change", () => {
  document.querySelectorAll(".row-check").forEach((b) => {
    b.checked = selectAllEl.checked;
    b.checked ? checked.add(b.dataset.key) : checked.delete(b.dataset.key);
  });
  syncSelection();
});

async function deleteLog(item) {
  if (!confirm(`Delete the record from ${toGmt8(item.timestamp)}? This cannot be undone.`)) return;
  try {
    await remove(ref(db, `history/${item.key}`)); // onValue refreshes the table
  } catch (err) {
    alert(`Delete failed: ${err.message}`);
  }
}

// Remove many records in one write (null = delete)
const removeKeys = (keys) => update(ref(db, "history"), Object.fromEntries(keys.map((k) => [k, null])));

deleteSelectedBtn.addEventListener("click", async () => {
  const keys = [...checked];
  if (!confirm(`Delete ${keys.length} selected record(s)? This cannot be undone.`)) return;
  try {
    await removeKeys(keys);
  } catch (err) {
    alert(`Delete failed: ${err.message}`);
  }
});

document.getElementById("deleteAllBtn").addEventListener("click", async () => {
  const device = selected; // "" = all chillers
  try {
    // Read the full history, not only the rows loaded on screen
    const snapshot = await get(ref(db, "history"));
    const keys = [];
    snapshot.forEach((child) => {
      if (!device || idOf(child.val()) === device) keys.push(child.key);
    });
    if (keys.length === 0) {
      alert("No history records to delete.");
      return;
    }
    const target = device ? deviceLabel(device, allSettings) : "ALL chillers";
    if (!confirm(`Delete all ${keys.length} record(s) for ${target}? This cannot be undone.`)) return;
    await removeKeys(keys);
  } catch (err) {
    alert(`Delete failed: ${err.message}`);
  }
});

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
