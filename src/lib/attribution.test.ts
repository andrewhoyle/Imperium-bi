import assert from "node:assert/strict";
import { test } from "node:test";

import { analytics } from "./analytics";
import { addCampaign, isAttributedLink, withCampaign } from "./attribution";

const SCORECARD = "https://app.aistrategise.com/scorecard?src=imperium-leakage";
const SREF = "AbCdEfGhIjKlMnOpQrSt";

test("only https links to the scorecard app and the booking page are attributed", () => {
  assert.ok(isAttributedLink(SCORECARD));
  assert.ok(isAttributedLink("https://book.imperium-bi.co.uk/imperium-bi/intro-call"));
  assert.ok(!isAttributedLink("http://app.aistrategise.com/scorecard"));
  assert.ok(!isAttributedLink("https://aistrategise.com/"));
  assert.ok(!isAttributedLink("https://evil.example/?u=app.aistrategise.com"));
  assert.ok(!isAttributedLink("/contact"));
});

test("the campaign goes after the existing parameters, and the fragment is kept exactly", () => {
  const href = `${SCORECARD}#est=Ab-_c.d%2F~`;
  assert.equal(
    addCampaign(href, { utm_source: "linkedin", utm_campaign: "dec 26", sref: SREF }),
    `${SCORECARD}&utm_source=linkedin&utm_campaign=dec%2026&sref=${SREF}#est=Ab-_c.d%2F~`,
  );
});

test("existing parameters are never overwritten", () => {
  assert.equal(
    addCampaign(`${SCORECARD}&utm_source=site`, { utm_source: "linkedin", utm_medium: "social" }),
    `${SCORECARD}&utm_source=site&utm_medium=social`,
  );
  assert.equal(
    addCampaign("https://book.imperium-bi.co.uk/x?ref=header", { utm_source: "a" }, { ref: "home-hero" }),
    "https://book.imperium-bi.co.uk/x?ref=header&utm_source=a",
  );
});

test("a link with no query gets one, and ref is added when asked for", () => {
  assert.equal(
    addCampaign("https://book.imperium-bi.co.uk/x#top", { utm_medium: "email" }, { ref: "header" }),
    "https://book.imperium-bi.co.uk/x?utm_medium=email&ref=header#top",
  );
});

test("nothing but utm_* tags and sref is passed on, and no campaign leaves the link as it was", () => {
  assert.equal(addCampaign(SCORECARD, { other: "x", ia_source: "y" }), SCORECARD);
  assert.equal(addCampaign(SCORECARD, {}), SCORECARD);
});

test("withCampaign adds the visit's first-touch tags to attributed links only", () => {
  analytics.rememberCampaign(`https://imperium-bi.co.uk/?utm_source=linkedin&utm_medium=social&sref=${SREF}&x=1`);
  assert.equal(
    withCampaign(`${SCORECARD}#est=1`),
    `${SCORECARD}&utm_source=linkedin&utm_medium=social&sref=${SREF}#est=1`,
  );
  assert.equal(withCampaign("https://aistrategise.com/"), "https://aistrategise.com/");
  assert.equal(withCampaign("/contact"), "/contact");
  // A later tagged page keeps the first touch's utm tags, but a newer Studio click wins.
  analytics.rememberCampaign("https://imperium-bi.co.uk/ai?utm_source=other&sref=ZZZZZZZZZZZZZZZZZZZZ");
  assert.equal(
    withCampaign(SCORECARD),
    `${SCORECARD}&utm_source=linkedin&utm_medium=social&sref=ZZZZZZZZZZZZZZZZZZZZ`,
  );
});

test("after an objection no campaign is passed on", () => {
  analytics.applyConsent("objected");
  assert.equal(withCampaign(SCORECARD), SCORECARD);
  analytics.applyConsent(null);
});
