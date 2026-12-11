import assert from "node:assert/strict";
import { test } from "node:test";

import { campaignLine, readCampaign } from "./campaign";

const SREF = "AbCdEfGhIjKlMnOpQrSt";

test("a campaign from visitCampaign() is read as sent", () => {
  const c = readCampaign({ utm_source: "linkedin", utm_medium: "social", utm_campaign: "dec", sref: SREF });
  assert.deepEqual(c, { utm_source: "linkedin", utm_medium: "social", utm_campaign: "dec", sref: SREF });
  assert.equal(campaignLine(c), `utm_source=linkedin, utm_medium=social, utm_campaign=dec, sref=${SREF}`);
});

test("missing, empty or malformed campaigns are null, never an error", () => {
  for (const raw of [undefined, null, "utm_source=x", 42, [], {}, { utm_source: "" }, { utm_source: 5 }]) {
    assert.equal(readCampaign(raw), null, JSON.stringify(raw));
  }
  assert.equal(campaignLine(null), "");
});

test("only the campaign keys are kept", () => {
  assert.deepEqual(readCampaign({ utm_source: "a", name: "Ann", ia_source: "b", __proto__x: "c", ref: "header" }), {
    utm_source: "a",
  });
});

test("emails and phone numbers are scrubbed, line breaks flattened, long values dropped", () => {
  assert.deepEqual(
    readCampaign({
      utm_source: "ann@example.com",
      utm_term: "call 07700 900123",
      utm_content: "a\r\nb",
      utm_campaign: "x".repeat(201),
    }),
    { utm_source: "[email]", utm_term: "call [phone]", utm_content: "a b" },
  );
});

test("an sref is kept only in its exact shape", () => {
  assert.equal(readCampaign({ sref: "short" }), null);
  assert.equal(readCampaign({ sref: `${SREF}x` }), null);
  assert.equal(readCampaign({ sref: "AbCdEfGhIj-lMnOpQrSt" }), null);
  assert.deepEqual(readCampaign({ sref: SREF }), { sref: SREF });
});
