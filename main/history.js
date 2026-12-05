import { ref, onValue, query, limitToLast } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";
import { db, initNavigationAuth } from "./firebase-config.js";

initNavigationAuth();

let tempThreshold = 8.0;
let currThreshold = 5.0;
let historyList = [];

onValue(ref(db, "settings/chiller_01"), (snapshot) => {
  if (snapshot.exists()) {
    const data = snapshot.val();
    tempThreshold = Number(data.temp_threshold ?? 8.0);
    currThreshold = Number(data.current_threshold ?? 5.0);
    renderTable();
  }
});

onValue(query(ref(db, "history"), limitToLast(50)), (snapshot) => {
  historyList = [];
  if (snapshot.exists()) {
    snapshot.forEach((child) => {
      historyList.push(child.val());
    });
  }
  renderTable();
});

function getStatus(temp, curr) {
  if (curr > currThreshold) return "CRITICAL";
  if (temp > tempThreshold) return "WARNING";
  return "NORMAL";
}

function renderTable() {
  const tbody = document.getElementById("logTableBody");
  tbody.innerHTML = "";

  [...historyList].reverse().forEach((item) => {
    const temp = Number(item.temperature ?? item.hourly_temp_logs ?? 0);
    const volt = Number(item.voltage ?? 0);
    const curr = Number(item.current ?? 0);
    const power = Number(item.power ?? item.daily_energy_records ?? volt * curr);
    const st = getStatus(temp, curr);

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${item.timestamp || "-"}</td>
      <td>${temp.toFixed(1)}</td>
      <td>${volt.toFixed(1)}</td>
      <td>${curr.toFixed(2)}</td>
      <td>${power.toFixed(1)}</td>
      <td><span class="badge badge-${st}">${st}</span></td>
    `;
    tbody.appendChild(tr);
  });
}

document.getElementById("exportCsvBtn").addEventListener("click", () => {
  if (historyList.length === 0) {
    alert("No history data available to export.");
    return;
  }

  let csv = "Timestamp,Temperature(C),Voltage(V),Current(A),Power(W),Status\n";
  historyList.forEach((item) => {
    const temp = Number(item.temperature ?? item.hourly_temp_logs ?? 0);
    const volt = Number(item.voltage ?? 0);
    const curr = Number(item.current ?? 0);
    const power = Number(item.power ?? item.daily_energy_records ?? volt * curr);
    const st = getStatus(temp, curr);
    csv += `${item.timestamp || ""},${temp.toFixed(1)},${volt.toFixed(1)},${curr.toFixed(2)},${power.toFixed(1)},${st}\n`;
  });

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "ChillSense_History_Logs.csv";
  a.click();
  URL.revokeObjectURL(url);
});