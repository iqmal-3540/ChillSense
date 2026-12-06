import test from "node:test";
import assert from "node:assert/strict";
import { classify, decide } from "./alert-logic.js";

const defaults = { temp: 8, current: 5 };
const opts = { cooldownMs: 15 * 60_000, sendRecovery: true };

test("classify matches dashboard rules", () => {
  assert.equal(classify({ current_temp: 4.2, current_draw: 2.1 }, null, defaults).level, "NORMAL");
  assert.equal(classify({ current_temp: 10.5, current_draw: 2.3 }, null, defaults).level, "WARNING");
  assert.equal(classify({ current_temp: 6, current_draw: 6.5 }, null, defaults).level, "CRITICAL");
  const both = classify({ current_temp: 10, current_draw: 6 }, null, defaults);
  assert.equal(both.level, "CRITICAL");
  assert.equal(both.reasons.length, 2);
});

test("classify uses saved thresholds", () => {
  const r = classify({ current_temp: 5, current_draw: 1 }, { temp_threshold: 4, current_threshold: 5 }, defaults);
  assert.equal(r.level, "WARNING");
});

test("first alarm sends, repeats are suppressed until cooldown", () => {
  let d = decide(null, "WARNING", 1000, opts);
  assert.equal(d.action, "alert");
  d = decide(d.next, "WARNING", 1000 + 60_000, opts);
  assert.equal(d.action, "none");
  d = decide(d.next, "WARNING", 1000 + 15 * 60_000, opts);
  assert.equal(d.action, "alert");
});

test("escalation sends immediately", () => {
  let d = decide(null, "WARNING", 1000, opts);
  d = decide(d.next, "CRITICAL", 2000, opts);
  assert.equal(d.action, "alert");
});

test("de-escalation does not resend inside cooldown", () => {
  let d = decide(null, "CRITICAL", 1000, opts);
  d = decide(d.next, "WARNING", 2000, opts);
  assert.equal(d.action, "none");
});

test("recovery email only after an alarm, and respects the flag", () => {
  assert.equal(decide(null, "NORMAL", 1, opts).action, "none");
  const alarm = decide(null, "WARNING", 1, opts);
  assert.equal(decide(alarm.next, "NORMAL", 2, opts).action, "recovery");
  assert.equal(decide(alarm.next, "NORMAL", 2, { ...opts, sendRecovery: false }).action, "none");
});

test("after recovery a new alarm sends again", () => {
  let d = decide(null, "WARNING", 1000, opts);
  d = decide(d.next, "NORMAL", 2000, opts);
  d = decide(d.next, "WARNING", 3000, opts);
  assert.equal(d.action, "alert");
});
