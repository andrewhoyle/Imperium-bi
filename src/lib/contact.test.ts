import assert from "node:assert/strict";
import { test } from "node:test";

import { handleContact, recipientKey, RECIPIENT_DAILY_LIMIT, type ContactDeps } from "./contact";
import { signStart } from "./form-start";

const SECRET = "test-secret";
const NOW = 1_760_000_000_000;
const env = {
  FORM_START_SECRET: SECRET,
  RESEND_API_KEY: "re_test",
  CONTACT_FROM: "Imperium <hello@imperium-bi.co.uk>",
  CONTACT_TO: "owner@imperium-bi.co.uk",
};

type Sent = { to: string | string[]; subject: string };

function setup(over: Partial<ContactDeps> & { upstash?: boolean } = {}) {
  const store = new Map<string, number>();
  const sent: Sent[] = [];
  const { upstash, ...rest } = over;
  const deps: ContactDeps = {
    redis: async (cmd) => {
      if (upstash === false) return null;
      const [op, key] = cmd as [string, string];
      if (op === "INCR") {
        const n = (store.get(key) ?? 0) + 1;
        store.set(key, n);
        return n;
      }
      if (op === "RPUSH") return 1;
      return "OK";
    },
    send: async (a) => {
      sent.push({ to: a.to, subject: a.subject });
      return new Response("{}", { status: 200 });
    },
    notify: async () => undefined,
    checkBot: async () => ({ isBot: false }),
    now: () => NOW,
    env,
    ...rest,
  };
  return { deps, sent };
}

const post = (extra: Record<string, unknown> = {}, ip = "1.2.3.4") =>
  new Request("https://imperium-bi.co.uk/api/contact", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify({
      type: "contact",
      name: "Ann",
      email: "ann@example.com",
      message: "Hello",
      start: signStart(NOW - 10_000, SECRET),
      ...extra,
    }),
  });

const estimate = { benefit: [95521, 230843, 429765], P: [1, 2, 3], C: [1, 2, 3], T: [97, 195, 292], top: ["gap"] };

test("a real enquiry notifies the owner and sends one auto-reply", async () => {
  const { deps, sent } = setup();
  const res = await handleContact(post(), deps);
  assert.equal(res.status, 200);
  assert.deepEqual(sent.map((s) => s.to), ["owner@imperium-bi.co.uk", "ann@example.com"]);
});

test("a request BotID calls a bot sends nothing", async () => {
  const { deps, sent } = setup({ checkBot: async () => ({ isBot: true }) });
  assert.equal((await handleContact(post(), deps)).status, 403);
  assert.equal((await handleContact(post({ type: "leakage", estimate }), deps)).status, 403);
  assert.equal(sent.length, 0);
});

test("a failing bot check fails closed", async () => {
  const { deps, sent } = setup({
    checkBot: async () => {
      throw new Error("no OIDC token");
    },
  });
  assert.equal((await handleContact(post(), deps)).status, 403);
  assert.equal(sent.length, 0);
});

test("the fill time comes from the signed start, not the browser", async () => {
  const { deps, sent } = setup();
  // The old browser-supplied value is ignored: a claimed long wait without a token sends nothing.
  assert.equal((await handleContact(post({ start: undefined, elapsed: 60_000 }), deps)).status, 400);
  // A token signed 0.5 s ago is a script: told it worked, nothing sent.
  assert.equal((await handleContact(post({ start: signStart(NOW - 500, SECRET) }), deps)).status, 200);
  // A token signed with another key is refused.
  assert.equal((await handleContact(post({ start: signStart(NOW - 10_000, "attacker") }), deps)).status, 400);
  assert.equal(sent.length, 0);
});

test("the honeypot sends nothing", async () => {
  const { deps, sent } = setup();
  assert.equal((await handleContact(post({ website: "x" }), deps)).status, 200);
  assert.equal(sent.length, 0);
});

test("with Upstash down or unset nothing is sent", async () => {
  const { deps, sent } = setup({ upstash: false });
  assert.equal((await handleContact(post(), deps)).status, 503);
  assert.equal((await handleContact(post({ type: "leakage", estimate }), deps)).status, 503);
  assert.equal(sent.length, 0);
});

test("auto-replies to one address stop at the daily cap, from any IP", async () => {
  const { deps, sent } = setup();
  for (let i = 0; i < RECIPIENT_DAILY_LIMIT + 2; i++) {
    assert.equal((await handleContact(post({}, `10.0.0.${i}`), deps)).status, 200);
  }
  assert.equal(sent.filter((s) => s.to === "ann@example.com").length, RECIPIENT_DAILY_LIMIT);
  // The owner still hears about every enquiry.
  assert.equal(sent.filter((s) => s.to === "owner@imperium-bi.co.uk").length, RECIPIENT_DAILY_LIMIT + 2);
});

test("emailed estimates to one address stop at the daily cap, whatever the case", async () => {
  const { deps, sent } = setup();
  const codes: number[] = [];
  for (const [i, email] of ["ann@example.com", "ANN@Example.com", "Ann@example.com"].entries()) {
    codes.push((await handleContact(post({ type: "leakage", estimate, email }, `10.0.1.${i}`), deps)).status);
  }
  assert.deepEqual(codes, [200, 200, 429]);
  assert.equal(sent.filter((s) => s.subject === "Your leakage estimate").length, RECIPIENT_DAILY_LIMIT);
});

test("the per-IP limit still applies", async () => {
  const { deps } = setup();
  const codes: number[] = [];
  for (let i = 0; i < 6; i++) codes.push((await handleContact(post({ email: `p${i}@example.com` }), deps)).status);
  assert.deepEqual(codes, [200, 200, 200, 200, 200, 429]);
});

test("the recipient key holds the day and a hash, never the address", () => {
  const k = recipientKey(" Ann@Example.com ", NOW);
  assert.equal(k, recipientKey("ann@example.com", NOW));
  assert.ok(!k.includes("example"));
  assert.match(k, /^rcpt:\d{4}-\d{2}-\d{2}:[0-9a-f]{32}$/);
});
