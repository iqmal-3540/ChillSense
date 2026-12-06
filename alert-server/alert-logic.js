// Pure functions (no I/O) so they are easy to test.

export const RANK = { NORMAL: 0, WARNING: 1, CRITICAL: 2 };

/**
 * Same rules as dashboard.js:
 *  - current > limit  -> CRITICAL (overcurrent)
 *  - temp    > limit  -> WARNING  (high temperature)
 * If both are exceeded the level is CRITICAL and both reasons are listed.
 */
export function classify(data, settings, defaults) {
  const temp = Number(data?.current_temp ?? 0);
  const curr = Number(data?.current_draw ?? 0);
  const tempLimit = Number(settings?.temp_threshold ?? defaults.temp);
  const currLimit = Number(settings?.current_threshold ?? defaults.current);

  const reasons = [];
  if (curr > currLimit) {
    reasons.push({ type: "overcurrent", label: "Overcurrent", value: curr, limit: currLimit, unit: "A" });
  }
  if (temp > tempLimit) {
    reasons.push({ type: "high_temp", label: "High temperature", value: temp, limit: tempLimit, unit: "°C" });
  }

  let level = "NORMAL";
  if (curr > currLimit) level = "CRITICAL";
  else if (temp > tempLimit) level = "WARNING";

  return { level, reasons, temp, curr, tempLimit, currLimit };
}

/**
 * Decide what to do for one reading.
 * prev = { level, lastSentAt } (lastSentAt in ms, 0 if never)
 * Returns { action: "alert" | "recovery" | "none", next: newState }
 */
export function decide(prev, level, now, { cooldownMs, sendRecovery }) {
  const before = prev ?? { level: "NORMAL", lastSentAt: 0 };

  if (level === "NORMAL") {
    const recovered = before.level !== "NORMAL";
    return {
      action: recovered && sendRecovery ? "recovery" : "none",
      next: { level: "NORMAL", lastSentAt: 0 }
    };
  }

  const escalated = RANK[level] > RANK[before.level];
  const due = now - before.lastSentAt >= cooldownMs;
  if (escalated || due) {
    return { action: "alert", next: { level, lastSentAt: now } };
  }
  return { action: "none", next: { level, lastSentAt: before.lastSentAt } };
}
