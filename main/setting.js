import { ref, set, onValue } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";
import { db, initNavigationAuth } from "./firebase-config.js";

initNavigationAuth();

const savedEmail = sessionStorage.getItem("chillsense_email") || "Authorized Retailer";
document.getElementById("accountInput").value = savedEmail;

onValue(ref(db, "system_settings/chiller_01"), (snapshot) => {
  if (snapshot.exists()) {
    const data = snapshot.val();
    if (data.network_config) document.getElementById("networkConfigInput").value = data.network_config;
    if (data.notification_gateway) document.getElementById("apiGatewayInput").value = data.notification_gateway;
  }
});

document.getElementById("saveSettingBtn").addEventListener("click", async () => {
  const netVal = document.getElementById("networkConfigInput").value.trim();
  const apiVal = document.getElementById("apiGatewayInput").value.trim();

  await set(ref(db, "system_settings/chiller_01"), {
    network_config: netVal,
    notification_gateway: apiVal,
    account_email: savedEmail
  });

  alert("System settings saved.");
});