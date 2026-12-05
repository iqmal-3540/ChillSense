import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getDatabase } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";

const firebaseConfig = {
  apiKey: "",
  authDomain: "chillsense-47c86.firebaseapp.com",
  databaseURL: "https://chillsense-47c86-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "chillsense-47c86",
  storageBucket: "chillsense-47c86.firebasestorage.app",
  messagingSenderId: "864056037660",
  appId: "1:864056037660:web:14d87d5cf5690bf0f2aad9"
};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);

export function initNavigationAuth() {
  const savedEmail = sessionStorage.getItem("chillsense_email");
  const topAuthLink = document.getElementById("topAuthLink");
  if (savedEmail && topAuthLink) {
    topAuthLink.textContent = savedEmail;
    topAuthLink.href = "setting.html";
  }

  const logoutBtn = document.getElementById("logoutBtn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      sessionStorage.clear();
      window.location.href = "login.html";
    });
  }
}