import assert from "node:assert/strict";
import { test } from "node:test";

import { checkStart, MAX_FORM_AGE_MS, MIN_FILL_MS, signStart, startSecret } from "./form-start";

const secret = "test-secret";
const t0 = 1_760_000_000_000;

test("a signed start checks out once the form has been open long enough", () => {
  const token = signStart(t0, secret);
  assert.deepEqual(checkStart(token, t0 + 5000, secret), { ok: true, elapsed: 5000 });
});

test("a post faster than a person could type is caught by the server's clock", () => {
  assert.deepEqual(checkStart(signStart(t0, secret), t0 + MIN_FILL_MS - 1, secret), { ok: false, reason: "fast" });
});

test("the browser can't back-date its start: a changed time or another key fails", () => {
  const token = signStart(t0, secret);
  const [, sig] = token.split(".");
  assert.deepEqual(checkStart(`${t0 - 60_000}.${sig}`, t0, secret), { ok: false, reason: "bad" });
  assert.deepEqual(checkStart(signStart(t0 - 60_000, "other"), t0, secret), { ok: false, reason: "bad" });
  assert.deepEqual(checkStart(undefined, t0, secret), { ok: false, reason: "missing" });
  assert.deepEqual(checkStart(4000, t0, secret), { ok: false, reason: "missing" });
  assert.deepEqual(checkStart("nonsense", t0, secret), { ok: false, reason: "bad" });
});

test("an old start expires", () => {
  assert.deepEqual(checkStart(signStart(t0, secret), t0 + MAX_FORM_AGE_MS + 1, secret), { ok: false, reason: "expired" });
});

test("the key: the dedicated secret, else one derived from the Resend key, else none", () => {
  assert.equal(startSecret({ FORM_START_SECRET: "s", RESEND_API_KEY: "r" }), "s");
  const derived = startSecret({ RESEND_API_KEY: "r" });
  assert.ok(derived && derived !== "r" && derived.length === 64);
  assert.equal(startSecret({}), null);
});
