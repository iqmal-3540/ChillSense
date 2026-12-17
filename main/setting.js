import { ref, get, update, set, onValue } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";
import { getAuth, onAuthStateChanged, sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { app, db, initNavigationAuth } from "./firebase-config.js";

initNavigationAuth();

const auth = getAuth(app);
const $ = (id) => document.getElementById(id);
const FIELDS = ["fullName", "storeName", "phone", "address"];

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.href = "../login/login.html";
    return;
  }
  $("accountEmail").value = user.email;
  $("resetPwBtn").disabled = false;
  try {
    const data = (await get(ref(db, `Users/${user.uid}`))).val() || {};
    FIELDS.forEach((f) => { $(f).value = data[f] || ""; });
    $("saveProfileBtn").disabled = false; // only after loading, so blanks never overwrite data
  } catch (err) {
    alert(`Could not load profile: ${err.message}`);
  }
});

$("saveProfileBtn").addEventListener("click", async () => {
  const profile = Object.fromEntries(FIELDS.map((f) => [f, $(f).value.trim()]));
  if (!profile.fullName || !profile.storeName) {
    alert("Full name and store name are required.");
    return;
  }
  try {
    await update(ref(db, `Users/${auth.currentUser.uid}`), profile);
    alert("Profile updated.");
  } catch (err) {
    alert(`Save failed: ${err.message}`);
  }
});

$("resetPwBtn").addEventListener("click", async () => {
  try {
    await sendPasswordResetEmail(auth, auth.currentUser.email);
    alert("Password reset link sent. Check your inbox and spam folder.");
  } catch (err) {
    alert(`Failed to send: ${err.message}`);
  }
});

const alertsRef = ref(db, "preferences/email_alerts");
onValue(alertsRef, (snap) => { $("emailAlerts").checked = snap.val() !== false; });
$("emailAlerts").addEventListener("change", async (e) => {
  try {
    await set(alertsRef, e.target.checked);
  } catch (err) {
    e.target.checked = !e.target.checked;
    alert(`Save failed: ${err.message}`);
  }
});
