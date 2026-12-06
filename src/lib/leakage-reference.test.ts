/**
 * The leakage reference shared with BoardJudgement and AIStrategise (leakage-reference.json, master in
 * C:/Apps/5_Models/Leakage). This estimator has no ledger, so duplicate payments are estimated as
 * overpayments and the reference's estimatedDup figures apply. The copy here must be the master's when
 * the master is on the machine.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

import { inputDefs, leaks, presets, size, totals, type Case, type Inputs, type Shares } from "./leakage";

const text = readFileSync(new URL("./leakage-reference.json", import.meta.url), "utf8");
const ref = JSON.parse(text);
const MASTER = "C:/Apps/5_Models/Leakage/leakage-reference.json";
const X = ref.example.inputs as Inputs;
const S = ref.example.shares as Shares;
const close = (got: number | null, want: number | null, what: string) => {
  if (want === null) return assert.equal(got, null, what);
  assert.ok(got !== null && Math.abs(got - want) <= Math.max(1e-6, Math.abs(want) * 1e-9), `${what}: ${got} is not ${want}`);
};

test("names, groups and packs every leak as the reference does", () => {
  assert.deepEqual(leaks.map((l) => l.id).sort(), ref.leaks.map((l: { id: string }) => l.id).sort());
  for (const r of ref.leaks) {
    const l = leaks.find((x) => x.id === r.id)!;
    assert.equal(l.group, r.group, r.id);
    assert.equal(l.pack, r.pack, r.id);
    assert.deepEqual(l.needs, r.needs, r.id);
    assert.equal(l.name, r.id === "dup" ? ref.dup.estimatedName : r.name, r.id);
  }
  assert.deepEqual(inputDefs.map((d) => [d.id, d.kind, d.pack]), ref.inputs.map((d: { id: string; kind: string; pack: string }) => [d.id, d.kind, d.pack]));
});

test("gives the reference's likely size for every leak", () => {
  for (const [id, want] of Object.entries(ref.expected.likelySizes as Record<string, number>))
    close(size(id as never, X, S, 1), want, id);
});

test("gives the reference's totals for the construction example, with and without its pack", () => {
  for (const [key, packs] of [["construction", ["core", "construction"]], ["general", ["core"]]] as const)
    for (const c of [0, 1, 2] as Case[]) {
      const t = totals(X, S, c, packs);
      const w = ref.expected[key].estimatedDup[c];
      for (const k of ["P", "C", "T", "benefit"] as const) close(t[k], w[k], `${k} ${key} ${c}`);
    }
});

test("gives the reference's figures for every preset", () => {
  for (const p of ref.presets) {
    const mine = presets.find((x) => x.id === p.id)!;
    assert.deepEqual(mine.packs, p.packs, p.id);
    assert.deepEqual(mine.inputs, p.inputs, p.id);
    for (const [id, want] of Object.entries(p.expected.likelySizes as Record<string, number | null>))
      close(size(id as never, p.inputs, S, 1), want, `${p.id} ${id}`);
    for (const c of [0, 1, 2] as Case[]) {
      const t = totals(p.inputs, S, c, p.packs);
      for (const k of ["P", "C", "T", "benefit"] as const) close(t[k], p.expected.estimatedDup[c][k], `${p.id} ${k} ${c}`);
    }
  }
});

test("is the master's copy", { skip: !existsSync(MASTER) }, () => {
  assert.deepEqual(JSON.parse(text), JSON.parse(readFileSync(MASTER, "utf8")));
});
