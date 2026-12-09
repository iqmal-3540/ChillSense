// Timestamps in Firebase are stored as "YYYY-MM-DD HH:MM:SS".
// SOURCE_UTC_OFFSET_HOURS = the timezone those stored values are in (0 = UTC, which is what
// the simulator uses). If your ESP32 already sends GMT+8 time, set this to 8.
export const SOURCE_UTC_OFFSET_HOURS = 0;
export const DISPLAY_UTC_OFFSET_HOURS = 8; // GMT+8 (Malaysia)
export const DISPLAY_TZ_LABEL = "GMT+8";

const pad = (n) => String(n).padStart(2, "0");

function fmt(utcMs) {
  const d = new Date(utcMs + DISPLAY_UTC_OFFSET_HOURS * 3600e3);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
}

// Convert a stored timestamp (or Date / epoch) to "YYYY-MM-DD HH:MM:SS" in GMT+8.
export function toGmt8(ts) {
  if (ts === undefined || ts === null || ts === "") return "-";
  if (ts instanceof Date) return fmt(ts.getTime());
  if (typeof ts === "number") return fmt(ts < 1e12 ? ts * 1000 : ts);
  const m = String(ts).match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);
  if (!m) return String(ts);
  const utcMs = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) - SOURCE_UTC_OFFSET_HOURS * 3600e3;
  return fmt(utcMs);
}

// e.g. 20261206_143005 (GMT+8) - used in CSV file names
export function fileStamp() {
  return toGmt8(new Date()).replace(/[-:]/g, "").replace(" ", "_");
}
