import "./drawer.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getDatabase, ref, onValue } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";

// Values come from the .env file in the project root (see .env.example).
// Vite only exposes variables that start with VITE_.
// import.meta.env only exists when the page is served by Vite (npm run dev).
// If the page is opened with Live Server / file://, it is undefined, so guard it.
const env = import.meta.env ?? {};

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: env.VITE_FIREBASE_DATABASE_URL,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID
};

if (!firebaseConfig.apiKey) {
  const reason = import.meta.env
    ? "VITE_FIREBASE_API_KEY is empty. Make sure the .env file is in the project root (next to vite.config.js), then stop and restart `npm run dev`."
    : "This page is not running through Vite. Open a terminal in the project folder, run `npm install` then `npm run dev`, and use the http://localhost:5173 address.";
  console.error("ChillSense config error: " + reason);
  window.addEventListener("DOMContentLoaded", () => {
    const bar = document.createElement("div");
    bar.textContent = "Configuration error: " + reason;
    bar.style.cssText = "position:fixed;top:0;left:0;right:0;z-index:99999;padding:12px 16px;background:#b71c1c;color:#fff;font:14px/1.4 Arial,sans-serif";
    document.body.prepend(bar);
  });
}

// Single shared Firebase app for every page.
export const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);

export function initNavigationAuth() {
  const savedEmail = sessionStorage.getItem("chillsense_email");
  const topAuthLink = document.getElementById("topAuthLink");
  if (savedEmail && topAuthLink) {
    topAuthLink.textContent = "My Store"; // shown until a store name is available
    topAuthLink.href = "setting.html";

    const uid = sessionStorage.getItem("chillsense_uid");
    if (uid) {
      // Live listener: updates as soon as the name is saved in Setting
      onValue(ref(db, `Users/${uid}/storeName`), (snap) => {
        topAuthLink.textContent = snap.val() || "My Store";
      });
    }
  }

  const logoutBtn = document.getElementById("logoutBtn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      sessionStorage.clear();
      window.location.href = "../login/login.html";
    });
  }
}
