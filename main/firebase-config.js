import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getDatabase } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";

// Values come from the .env file in the project root (see .env.example).
// Vite only exposes variables that start with VITE_.
export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

if (!firebaseConfig.apiKey) {
  console.error("Missing VITE_FIREBASE_API_KEY. Copy .env.example to .env and fill it in, then restart Vite.");
}

// Single shared Firebase app for every page.
export const app = initializeApp(firebaseConfig);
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
      window.location.href = "../login/login.html";
    });
  }
}
