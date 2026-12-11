/**
 * Where "Book a call" buttons go. With NEXT_PUBLIC_BOOKING_URL set (intended:
 * https://book.imperium-bi.co.uk/imperium-bi/intro-call) they open that booking
 * page in the same tab, with ?ref=<placement> saying which button was used. Unset
 * (or not an https URL), they go to /contact exactly as before. Links about
 * sending a message (Contact, "Book a leakage review") always stay on /contact.
 */

/** The page every booking button falls back to. */
export const CONTACT_PATH = "/contact";

/** Which button sent the visitor, sent to the booking page as ?ref=. */
export type BookingPlacement =
  | "header"
  | "header-mobile"
  | "home-hero"
  | "why-us-how-to-book"
  | "why-us-cta"
  | "ai-hero"
  | "ai-cta"
  | "ecosystem"
  | "finance"
  | "fractional-hero"
  | "fractional-cta";

/** The configured booking page as an https URL, or null. */
export function parseBookingUrl(raw: string | undefined): URL | null {
  const value = (raw ?? "").trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

// Read literally so Next.js inlines it into the browser bundle too.
const BOOKING_URL = parseBookingUrl(process.env.NEXT_PUBLIC_BOOKING_URL);

/** The booking page's host, when one is configured. */
export const BOOKING_HOST: string | null = BOOKING_URL?.hostname ?? null;

/**
 * The link for a booking button: the booking page with ?ref=<placement> when it
 * is configured, else /contact. An existing ref on the configured URL is kept.
 */
export function bookingHref(placement: BookingPlacement, bookingUrl: URL | null = BOOKING_URL): string {
  if (!bookingUrl) return CONTACT_PATH;
  const url = new URL(bookingUrl.href);
  if (!url.searchParams.has("ref")) url.searchParams.set("ref", placement);
  return url.href;
}
