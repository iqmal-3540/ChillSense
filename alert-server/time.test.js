import test from "node:test";
import assert from "node:assert/strict";
import { formatLocal, displayLabel } from "./time.js";

test("UTC timestamps convert to GMT+8", () => {
  assert.equal(formatLocal("2026-12-05 23:30:00", 0, 8), "2026-12-06 07:30:00");
  assert.equal(formatLocal("2026-12-06 10:00:00", 0, 8), "2026-12-06 18:00:00");
});
test("source already GMT+8 is not shifted twice", () => {
  assert.equal(formatLocal("2026-12-06 18:00:00", 8, 8), "2026-12-06 18:00:00");
});
test("bad input is returned safely", () => {
  assert.equal(formatLocal(""), "-");
  assert.equal(formatLocal("garbage"), "garbage");
  assert.equal(displayLabel(8), "GMT+8");
});
