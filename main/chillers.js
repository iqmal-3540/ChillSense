import { ref, onValue } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";
import { db } from "./firebase-config.js";

export const DEFAULT_DEVICE = "chiller_01";
const STORAGE_KEY = "chillsense_device";

export const getSelectedDevice = () => localStorage.getItem(STORAGE_KEY) || "";
export const setSelectedDevice = (id) => localStorage.setItem(STORAGE_KEY, id);
export const isValidDeviceId = (id) => /^[A-Za-z0-9_-]{1,40}$/.test(id);

export function deviceLabel(id, settings) {
  const name = settings?.[id]?.name;
  return name ? `${name} (${id})` : id;
}

// Calls back with every chiller ID found in live_data or settings, plus the settings map.
export function watchDevices(callback) {
  let live = {};
  let settings = {};
  const emit = () => {
    const ids = [...new Set([...Object.keys(live), ...Object.keys(settings)])].sort();
    callback(ids, settings);
  };
  onValue(ref(db, "live_data"), (s) => { live = s.val() || {}; emit(); });
  onValue(ref(db, "settings"), (s) => { settings = s.val() || {}; emit(); });
}

export function fillSelect(select, ids, settings, selected, { all = false } = {}) {
  select.innerHTML = "";
  if (all) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = "All chillers";
    select.appendChild(opt);
  }
  ids.forEach((id) => {
    const opt = document.createElement("option");
    opt.value = id;
    opt.textContent = deviceLabel(id, settings);
    select.appendChild(opt);
  });
  select.value = selected;
}
