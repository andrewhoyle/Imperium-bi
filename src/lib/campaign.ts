/**
 * The campaign a contact form or emailed estimate arrived with: the visit's
 * first-touch utm_* tags and Studio's click reference (sref), as the browser's
 * analytics.visitCampaign() gives them. Read strictly on the server: only those
 * keys, short single-line strings, emails and phone numbers scrubbed, an sref only
 * in its exact shape. Anything else is dropped, and a missing or unreadable
 * campaign is simply null: it never fails the form.
 */
import { STUDIO_CLICK_PARAM } from "../vendor/imperium-analytics/index";
import { scrubUtmValue } from "../vendor/imperium-analytics/scrub";

export const CAMPAIGN_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "utm_id",
  "sref",
] as const;

export type CampaignKey = (typeof CAMPAIGN_KEYS)[number];
export type LeadCampaign = Partial<Record<CampaignKey, string>>;

/** The library caps values at 200 characters; anything longer did not come from it. */
const MAX_VALUE = 200;
const SREF = STUDIO_CLICK_PARAM.sref;

/** The campaign from a request body, or null when there is none worth keeping. */
export function readCampaign(raw: unknown): LeadCampaign | null {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return null;
  const input = raw as Record<string, unknown>;
  const out: LeadCampaign = {};
  for (const key of CAMPAIGN_KEYS) {
    const value = input[key];
    if (typeof value !== "string") continue;
    const line = value.replace(/[\u0000-\u001f\u007f]+/g, " ").trim();
    if (!line || line.length > MAX_VALUE) continue;
    if (key === "sref") {
      if (SREF.test(line)) out.sref = line;
      continue;
    }
    const clean = scrubUtmValue(line).trim();
    if (clean) out[key] = clean;
  }
  return Object.keys(out).length > 0 ? out : null;
}

/** One line for the owner's email, e.g. "utm_source=linkedin, utm_campaign=dec, sref=…". */
export function campaignLine(campaign: LeadCampaign | null): string {
  if (!campaign) return "";
  return CAMPAIGN_KEYS.filter((k) => campaign[k])
    .map((k) => `${k}=${campaign[k]}`)
    .join(", ");
}
