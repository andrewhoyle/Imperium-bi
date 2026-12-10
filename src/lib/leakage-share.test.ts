import assert from "node:assert/strict";
import { test } from "node:test";

import { defaultShares, exampleInputs, type Pack } from "./leakage";
import { decodeEstimate, encodeEstimate } from "./leakage-share";

test("an estimate survives the link", () => {
  const shares = { ...defaultShares, mon: [5, null, 40] as [number, null, number] };
  const e = { inputs: { ...exampleInputs, tgt: null }, shares, packs: ["core", "construction"] as Pack[], sel: 2 as const };
  const back = decodeEstimate(`#${encodeEstimate(e)}`)!;
  const { tgt: _t, ...typed } = exampleInputs;
  assert.deepEqual(back.inputs, typed);
  assert.deepEqual(back.shares, shares);
  assert.deepEqual(back.packs, ["core", "construction"]);
  assert.equal(back.sel, 2);
});

test("anything else in the fragment is ignored", () => {
  assert.equal(decodeEstimate(""), null);
  assert.equal(decodeEstimate("#top"), null);
  assert.equal(decodeEstimate("#est=!!"), null);
  const forged = btoa(JSON.stringify({ v: 1, i: { turn: -5, evil: 3, me: 4 }, s: { mon: [1, 2, 300] }, k: 9 }));
  const e = decodeEstimate(`#est=${forged.replace(/=+$/, "")}`)!;
  assert.deepEqual(e.inputs, { me: 4 });
  assert.deepEqual(e.shares.mon, defaultShares.mon);
  assert.equal(e.sel, 1);
});

test("a link from before packs still opens with construction", () => {
  const old = btoa(JSON.stringify({ v: 1, i: { turn: 5 }, s: {}, c: 1, k: 1 })).replace(/=+$/, "");
  assert.deepEqual(decodeEstimate(`#est=${old}`)!.packs, ["core", "construction"]);
  const none = btoa(JSON.stringify({ v: 1, i: {}, s: {}, c: 0, k: 1 })).replace(/=+$/, "");
  assert.deepEqual(decodeEstimate(`#est=${none}`)!.packs, ["core"]);
});
