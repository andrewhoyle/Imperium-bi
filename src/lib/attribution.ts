/**
 * Outbound campaign attribution. Links to the AIStrategise app (the scorecard)
 * and to the booking page get the visit's first-touch campaign tags (utm_* and
 * Studio's click reference, sref), so the site they lead to can credit the
 * campaign that brought the visitor. The tags come from analytics.visitCampaign():
 * read from the landing page and kept in memory (session storage only after
 * Accept); nothing after an objection.
 *
 * Existing parameters are never overwritten, and the fragment is kept exactly as
 * it is (the scorecard link carries the leakage estimate there).
 */
import { analytics, type Campaign } from "./analytics";
import { BOOKING_HOST } from "./booking";

/** Hosts whose links carry the campaign: the AIStrategise app and the booking page. */
export const ATTRIBUTED_HOSTS: readonly string[] = [
  ...new Set(
    ["app.aistrategise.com", "book.imperium-bi.co.uk", BOOKING_HOST].filter(
      (h): h is string => !!h,
    ),
  ),
];

/** True for an absolute https link to one of the attributed hosts. */
export function isAttributedLink(href: string, hosts: readonly string[] = ATTRIBUTED_HOSTS): boolean {
  if (!/^https:\/\//i.test(href)) return false;
  try {
    return hosts.includes(new URL(href).hostname.toLowerCase());
  } catch {
    return false;
  }
}

/** The campaign parameters passed on: utm_* tags and sref. */
const isCarried = (name: string) => /^utm_[a-z]+$/.test(name) || name === "sref";

/**
 * Adds the campaign (and ref, if given) to a link's query, leaving every
 * parameter already there as it is and the fragment untouched. Pure: the caller
 * decides which links get it.
 */
export function addCampaign(href: string, campaign: Campaign, options: { ref?: string } = {}): string {
  const hashAt = href.indexOf("#");
  const base = hashAt === -1 ? href : href.slice(0, hashAt);
  const fragment = hashAt === -1 ? "" : href.slice(hashAt);
  const queryAt = base.indexOf("?");
  const path = queryAt === -1 ? base : base.slice(0, queryAt);
  const query = queryAt === -1 ? "" : base.slice(queryAt + 1);
  const present = new Set(new URLSearchParams(query).keys());

  const added: string[] = [];
  const add = (name: string, value: string) => {
    if (!value || present.has(name)) return;
    present.add(name);
    added.push(`${encodeURIComponent(name)}=${encodeURIComponent(value)}`);
  };
  for (const [name, value] of Object.entries(campaign)) if (isCarried(name)) add(name, value);
  if (options.ref) add("ref", options.ref);
  if (added.length === 0) return href;

  const joined = query && !query.endsWith("&") ? `${query}&` : query;
  return `${path}?${joined}${added.join("&")}${fragment}`;
}

/**
 * A link to the scorecard or the booking page with the visit's campaign tags
 * (and ref) added. Any other link comes back unchanged.
 */
export function withCampaign(href: string, options: { ref?: string } = {}): string {
  if (!isAttributedLink(href)) return href;
  return addCampaign(href, analytics.visitCampaign(), options);
}

/**
 * Adds the campaign to links to the attributed hosts as they are clicked (in the
 * capture phase, before the browser follows them). Only the clicked link's href
 * changes; the click itself is left alone. Returns a function that stops it.
 */
export function carryCampaignOnOutboundLinks(): () => void {
  const doc = globalThis.document;
  if (!doc?.addEventListener) return () => {};
  const carry = (e: Event) => {
    const target = e.target as { closest?: (s: string) => Element | null } | null;
    const a = typeof target?.closest === "function" ? target.closest("a[href]") : null;
    const href = a?.getAttribute("href");
    if (!a || !href) return;
    const next = withCampaign(href);
    if (next !== href) a.setAttribute("href", next);
  };
  doc.addEventListener("click", carry, true);
  doc.addEventListener("auxclick", carry, true);
  return () => {
    doc.removeEventListener("click", carry, true);
    doc.removeEventListener("auxclick", carry, true);
  };
}
