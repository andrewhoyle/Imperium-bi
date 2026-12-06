import assert from "node:assert/strict";
import { test } from "node:test";

import { estimateLines, readEmailedEstimate } from "./leakage-email";

test("reads only a well-formed estimate, and keeps leak ids it knows", () => {
  assert.equal(readEmailedEstimate(null), null);
  assert.equal(readEmailedEstimate({ benefit: [1, null, 3], P: [0, 0, 0], C: [0, 0, 0], T: [0, 0, 0] }), null);
  assert.equal(readEmailedEstimate({ benefit: [1, 2, "<b>"], P: [0, 0, 0], C: [0, 0, 0], T: [0, 0, 0] }), null);
  const e = readEmailedEstimate({ benefit: [95521, 230843, 429765], P: [1, 2, 3], C: [1, 2, 3], T: [97, 195, 292], top: ["gap", "<script>", "late"], construction: true })!;
  assert.deepEqual(e.top, ["gap", "late"]);
});

test("writes the estimate in house style", () => {
  const e = readEmailedEstimate({ benefit: [95521, 230843, 429765], P: [54600, 149000, 307000], C: [null, 870959, null], T: [97.3, 194.7, 292], top: ["gap"], construction: false })!;
  assert.deepEqual(estimateLines(e), [
    "All amounts in GBP, k = thousands.",
    "Annual benefit: 231k likely (96k to 430k)",
    "Profit leak a year: 149k likely (55k to 307k)",
    "Cash to release, once: 871k likely",
    "Time freed a year: 195 days likely (97 days to 292 days)",
    "Biggest leaks: Slow billing",
  ]);
});
