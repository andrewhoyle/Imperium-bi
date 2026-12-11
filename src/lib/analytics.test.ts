import assert from "node:assert/strict";
import { test } from "node:test";

import type { CaptureResult } from "posthog-js";

// A plain in-memory localStorage, so the stored choice can be checked as the browser keeps it.
const store = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    key: (i: number) => [...store.keys()][i] ?? null,
    get length() {
      return store.size;
    },
  },
});

const {
  CONSENT_STORAGE_KEY,
  OPEN_COOKIE_SETTINGS_EVENT,
  applyConsent,
  consentOptions,
  needsConsent,
  posthogConfig,
  readStoredConsent,
  vercelBeforeSend,
} = await import("./analytics");

// No project key is set, so applying a choice never loads PostHog: only before_send is exercised.
const beforeSend = posthogConfig().before_send as (e: CaptureResult | null) => CaptureResult | null;

const snapshot = () =>
  ({
    uuid: "u",
    event: "$snapshot",
    properties: {
      $snapshot_data: [
        {
          type: 2,
          data: {
            href: "https://imperium-bi.test/contact?token=secret-1",
            node: {
              attributes: {
                class: "card",
                "aria-label": "Ann Example",
                title: "ann@example.com",
                href: "/magic?t=secret-2",
              },
              childNodes: [{ attributes: { href: "mailto:ann@example.com", class: "mail" } }],
            },
          },
        },
      ],
    },
  }) as unknown as CaptureResult;

test("the consent key and settings event keep their old names", () => {
  assert.equal(CONSENT_STORAGE_KEY, "ibi-cookie-consent");
  assert.equal(OPEN_COOKIE_SETTINGS_EVENT, "ibi-open-cookie-settings");
});

test("a choice stored by the old banner still applies, so returning visitors are not asked again", () => {
  for (const choice of ["accepted", "rejected", "objected"] as const) {
    store.clear();
    store.set(CONSENT_STORAGE_KEY, choice);
    assert.equal(readStoredConsent(), choice);
    assert.equal(needsConsent(), false, choice);
    // Migrated once into the package's format: the choice stays, a record is kept beside it.
    assert.equal(store.get(CONSENT_STORAGE_KEY), choice);
    assert.equal(JSON.parse(store.get("ibi-consent-record") ?? "{}").choice, choice);
    assert.equal(readStoredConsent(), choice);
  }
  store.set(CONSENT_STORAGE_KEY, "something-else");
  assert.equal(readStoredConsent(), null);
  store.clear();
  assert.equal(readStoredConsent(), null);
  assert.equal(needsConsent(), true);
});

test("the banner offers Accept, Accept without recording, Reject and the objection", () => {
  assert.deepEqual(
    consentOptions().map((o) => [o.choice, o.label]),
    [
      ["accepted", "Accept"],
      ["accepted-without-replay", "Accept without recording"],
      ["rejected", "Reject"],
      ["objected", "Don't count my visits at all"],
    ],
  );
});

test("PostHog sends only to the EU and tracks App Router navigations itself", () => {
  const config = posthogConfig();
  assert.equal(config.api_host, "https://eu.i.posthog.com");
  assert.equal(config.capture_pageview, "history_change");
});

test("session replay is recorded uncompressed, so snapshots reach before_send", () => {
  assert.equal(
    (posthogConfig().session_recording as { compress_events?: boolean }).compress_events,
    false,
  );
});

test("replay snapshots keep layout attributes only, with addresses redacted, after Accept", () => {
  applyConsent("accepted");
  const sent = JSON.stringify(beforeSend(snapshot()));
  assert.doesNotMatch(sent, /secret|Ann Example|ann@example\.com/);
  assert.ok(sent.includes('"class":"card"'));
  assert.ok(sent.includes('"href":"mailto:"'));
  assert.ok(sent.includes('"app":"imperium-bi"'));
});

test("replay snapshots are never sent outside Accept with recording", () => {
  for (const choice of [null, "accepted-without-replay", "rejected", "objected"] as const) {
    applyConsent(choice);
    assert.equal(beforeSend(snapshot()), null, String(choice));
  }
});

test("events keep campaign tags but lose other parameters, the estimate fragment and the click reference", () => {
  applyConsent("rejected");
  const sent = beforeSend({
    uuid: "u",
    event: "leakage_cta",
    properties: {
      $current_url:
        "https://imperium-bi.co.uk/leakage?utm_source=linkedin&sref=AbCdEfGhIjKlMnOpQrSt&q=ann@example.com#est=abc",
      to: "scorecard",
    },
  } as unknown as CaptureResult);
  assert.equal(
    (sent?.properties as Record<string, unknown>).$current_url,
    "https://imperium-bi.co.uk/leakage?utm_source=linkedin",
  );
  assert.equal((sent?.properties as Record<string, unknown>).to, "scorecard");
});

test("Vercel Analytics gets the scrubbed address, and nothing after an objection", () => {
  store.clear();
  assert.deepEqual(vercelBeforeSend({ url: "https://imperium-bi.co.uk/contact?topic=x&utm_medium=email#est=1" }), {
    url: "https://imperium-bi.co.uk/contact?utm_medium=email",
  });
  store.set(CONSENT_STORAGE_KEY, "objected");
  assert.equal(vercelBeforeSend({ url: "https://imperium-bi.co.uk/" }), null);
  store.clear();
});
