import assert from "node:assert/strict";
import { test } from "node:test";

import {
  activeLeaks, benefit, defaultShares as S, exampleInputs as X, formatInput, formatK, leaks,
  parseFigure, shareOrderProblem, size, steps, totals, type Case, type Inputs,
} from "./leakage";

const near = (a: number | null, b: number) =>
  assert.ok(a !== null && Math.abs(a - b) < 1e-6, `${a} is not ${b}`);
const CASES: Case[] = [0, 1, 2];

test("matches the reference model's likely case", () => {
  const want = { late: 90000, con: 40000, dup: 19000, rel: 190000, gap: (60e6 / 365) * 2.5, cert: 270000, mon: 72, cv: 67.2, sq: (16 * 46) / 15, cx: 6.4 };
  for (const l of leaks) near(size(l.id, X, S, 1), want[l.id]);
  const t = CASES.map((c) => totals(X, S, c, true));
  assert.deepEqual(t.map((x) => formatK(x.benefit!)), ["96k", "231k", "430k"]);
  assert.deepEqual(t.map((x) => formatK(x.P!)), ["55k", "149k", "307k"]);
  assert.deepEqual(t.map((x) => formatK(x.C!)), ["435k", "871k", "1,306k"]);
  assert.deepEqual(t.map((x) => Math.round(x.T!)), [97, 195, 292]);
});

test("annual benefit is profit plus funding saved plus time counted; cash is never added", () => {
  const t = totals(X, S, 1, true);
  near(t.benefit, t.P! + t.C! * 0.08 + t.T! * 250 * 0.25);
});

test("every waterfall adds up at both levels", () => {
  for (const c of CASES)
    for (const con of [true, false]) {
      near(totals(X, S, c, con).benefit, activeLeaks(con).reduce((a, l) => a + benefit(l.id, X, S, c)!, 0));
      for (const l of activeLeaks(con))
        near(steps(l.id, X, S, c)!.reduce((a, x) => a + x.value, 0), benefit(l.id, X, S, c)!);
    }
});

test("a blank is not available, and a typed 0 is 0", () => {
  const empty = totals({}, S, 1, false);
  assert.deepEqual([empty.P, empty.C, empty.T, empty.benefit], [null, null, null, null]);
  assert.equal(empty.missing.length, 4);
  const d: Inputs = { ...X, fund: null };
  assert.equal(benefit("gap", d, S, 1), null);
  assert.ok(size("gap", d, S, 1)! > 0);
  assert.deepEqual(totals(d, S, 1, false).missing, ["Slow billing"]);
  assert.equal(size("dup", { spend: 0 }, S, 1), 0);
  assert.equal(steps("gap", d, S, 1), null);
});

test("construction leaks stay out unless switched on", () => {
  assert.deepEqual(activeLeaks(false).map((l) => l.id), ["dup", "gap", "mon", "sq"]);
  assert.equal(formatK(totals(X, S, 1, false).P!), "19k");
});

test("billing faster than target is no leak", () => near(size("gap", { ...X, bill: 2 }, S, 1), 0));

test("reads and writes figures", () => {
  for (const t of ["60m", "60,000k", "60,000,000", " 60000 K "]) assert.equal(parseFigure(t, "money"), 60e6);
  assert.equal(parseFigure("", "money"), null);
  for (const t of ["-5", "abc", "1e9", "1.2.3", "."]) assert.equal(parseFigure(t, "money"), undefined);
  assert.equal(parseFigure("101", "pct"), undefined);
  assert.equal(parseFigure("8%", "pct"), 8);
  assert.equal(parseFigure("5k", "num"), undefined);
  for (const v of [60e6, 250, 1234567.89, 0]) assert.equal(parseFigure(formatInput(v, "money"), "money"), v);
  assert.deepEqual([formatK(1306000), formatK(-810000), formatK(4500), formatK(0), formatK(-1)], ["1,306k", "(810k)", "4.5k", "0k", "0k"]);
});

test("parses each kind on its own rules", () => {
  assert.equal(parseFigure("5%", "money"), undefined);
  assert.equal(parseFigure("5%", "num"), undefined);
  assert.equal(parseFigure("6,0,0", "money"), undefined);
  assert.equal(parseFigure("1,234.5", "num"), 1234.5);
  assert.equal(parseFigure("12.5 %", "pct"), 12.5);
  assert.equal(parseFigure(".5", "pct"), 0.5);
});

test("a blank share leaves that case not available, never 0", () => {
  const s = { ...S, mon: [null, 20, 30] as [null, number, number] };
  assert.equal(size("mon", X, s, 0), null);
  near(size("mon", X, s, 1), 72);
  assert.ok(totals(X, s, 0, false).missing.includes("Month end"));
  const l = { ...S, lost: [5, null, 15] as [number, null, number] };
  assert.equal(size("late", X, l, 1), null);
});

test("cautious, likely and best stay in order", () => {
  assert.equal(shareOrderProblem([10, 20, 30]), null);
  assert.equal(shareOrderProblem([null, 20, 30]), null);
  assert.ok(shareOrderProblem([25, 20, 30]));
  assert.ok(shareOrderProblem([10, 40, 30]));
  assert.ok(shareOrderProblem([40, null, 30]));
});
