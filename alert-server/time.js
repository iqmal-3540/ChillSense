// Same GMT+8 conversion as the website (main/time.js).
// SOURCE_UTC_OFFSET_HOURS: timezone of the timestamps stored in Firebase (0 = UTC, what the simulator writes).
// DISPLAY_UTC_OFFSET_HOURS: timezone shown in emails (8 = GMT+8).
const pad = (n) => String(n).padStart(2, "0");

export function displayLabel(display = Number(process.env.DISPLAY_UTC_OFFSET_HOURS ?? 8)) {
  return `GMT${display >= 0 ? "+" : ""}${display}`;
}

export function formatLocal(ts, source = Number(process.env.SOURCE_UTC_OFFSET_HOURS ?? 0), display = Number(process.env.DISPLAY_UTC_OFFSET_HOURS ?? 8)) {
  if (ts === undefined || ts === null || ts === "") return "-";
  let utcMs;
  if (ts instanceof Date) utcMs = ts.getTime();
  else if (typeof ts === "number") utcMs = ts < 1e12 ? ts * 1000 : ts;
  else {
    const m = String(ts).match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);
    if (!m) return String(ts);
    utcMs = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) - source * 3600e3;
  }
  const d = new Date(utcMs + display * 3600e3);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
}

// "YYYY-MM-DD HH:MM:SS" in UTC - the format stored in Firebase
export const utcStamp = (d = new Date()) => d.toISOString().replace("T", " ").substring(0, 19);
