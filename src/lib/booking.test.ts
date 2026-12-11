import assert from "node:assert/strict";
import { test } from "node:test";

import { bookingHref, CONTACT_PATH, parseBookingUrl } from "./booking";

const INTRO = "https://book.imperium-bi.co.uk/imperium-bi/intro-call";

test("with no booking page configured, booking buttons go to /contact as before", () => {
  assert.equal(bookingHref("header", null), CONTACT_PATH);
  assert.equal(CONTACT_PATH, "/contact");
});

test("with a booking page, each button links there with its placement as ref", () => {
  assert.equal(bookingHref("home-hero", parseBookingUrl(INTRO)), `${INTRO}?ref=home-hero`);
  assert.equal(
    bookingHref("finance", parseBookingUrl(`${INTRO}?lang=en`)),
    `${INTRO}?lang=en&ref=finance`,
  );
  assert.equal(bookingHref("ai-cta", parseBookingUrl(`${INTRO}?ref=fixed`)), `${INTRO}?ref=fixed`);
});

test("only an https booking URL counts", () => {
  assert.equal(parseBookingUrl(""), null);
  assert.equal(parseBookingUrl("  "), null);
  assert.equal(parseBookingUrl(undefined), null);
  assert.equal(parseBookingUrl("http://book.imperium-bi.co.uk/x"), null);
  assert.equal(parseBookingUrl("ftp://book.imperium-bi.co.uk/x"), null);
  assert.equal(parseBookingUrl("not a url"), null);
  assert.equal(parseBookingUrl(` ${INTRO} `)?.href, INTRO);
});
