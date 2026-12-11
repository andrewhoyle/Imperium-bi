/**
 * The site's analytics: the shared Imperium library (src/vendor/imperium-analytics,
 * synced from C:\Apps\1_Shared_App_Tools\imperium-analytics by `pnpm sync:shared`;
 * never edit the copy by hand) with this site's settings. The library documents
 * the three consent tiers:
 *
 * 1. Undecided or "Reject": anonymous, cookieless counting. Nothing is stored in
 *    the browser but the choice.
 * 2. "Accept": a device id in local storage and masked session replay.
 *    "Accept without recording" is the same without replay.
 * 3. "Don't count my visits", or a Global Privacy Control signal with no choice
 *    made: nothing is sent at all.
 *
 * URLs sent anywhere keep only their utm_* campaign tags: every other query
 * parameter is dropped, and so is a fragment holding parameters (the leakage
 * estimate's #est=...). Studio's click reference (sref) is remembered for the
 * visit (the latest click wins; utm_* tags stay first touch), never sent to PostHog.
 *
 * With NEXT_PUBLIC_POSTHOG_KEY unset, nothing loads and nothing is sent. The
 * visit's campaign tags are still read from the landing page (in memory only),
 * so links to the scorecard and booking page and the contact form can carry them.
 */
import {
  createAnalytics,
  jsonConsentRecord,
  STUDIO_CLICK_PARAM,
  STUDIO_LAST_TOUCH,
  type Campaign,
  type ConsentChoice,
} from "../vendor/imperium-analytics/index";

export type { Campaign, ConsentChoice };

export const analytics = createAnalytics({
  app: "imperium-bi",
  // Read literally so Next.js inlines them into the browser bundle.
  apiKey: () => process.env.NEXT_PUBLIC_POSTHOG_KEY,
  apiHost: () => process.env.NEXT_PUBLIC_POSTHOG_HOST,
  euOnly: true,
  // "ibi-cookie-consent" holds the choice, as before. The old banner stored a bare
  // word (accepted, rejected, objected) with no record beside it; each is read as
  // that choice with no policy version and migrated to the package's format once,
  // so returning visitors keep their choice and are not asked again.
  storagePrefix: "ibi",
  legacyConsent: jsonConsentRecord({ bareWordVersion: null }),
  // Masked replay after Accept, as before.
  sessionReplay: true,
  // App Router navigations use pushState, which PostHog picks up itself.
  manualPageviews: false,
  campaignExtraParams: STUDIO_CLICK_PARAM,
  campaignLastTouch: STUDIO_LAST_TOUCH,
  consentText: {
    accepted: {
      label: "Accept",
      description: "Count my visits with an id stored on this device, and record my session fully masked.",
    },
    objected: {
      label: "Don't count my visits at all",
      description: "Send nothing at all about my visits.",
    },
  },
});

/** Where the visitor's choice is remembered ("ibi-cookie-consent", unchanged). */
export const CONSENT_STORAGE_KEY = analytics.consentStorageKey;
/** Fired on window to reopen the cookie banner ("ibi-open-cookie-settings", unchanged). */
export const OPEN_COOKIE_SETTINGS_EVENT = analytics.openSettingsEvent;

export const isAnalyticsConfigured = analytics.isConfigured;
export const readStoredConsent = analytics.readStoredConsent;
export const needsConsent = analytics.needsConsent;
export const consentOptions = analytics.consentOptions;
export const saveConsent = analytics.saveConsent;
export const applyConsent = analytics.applyConsent;
export const posthogConfig = analytics.posthogConfig;
export const visitCampaign = analytics.visitCampaign;

/** The visitor's own stored choice, for showing it (not a Global Privacy Control signal). */
export const ownConsent = (): ConsentChoice | null => analytics.consentRecord()?.choice ?? null;

/**
 * Records a product event in the tier the visitor chose: anonymous counting unless they accepted,
 * nothing after an objection. Never pass figures or anything typed.
 */
export function track(event: string, properties?: Record<string, string | number | boolean>): void {
  try {
    analytics.captureEvent(event, properties);
  } catch {
    // Analytics must never break the page.
  }
}

/**
 * Vercel Web Analytics hook: an objection (or a Global Privacy Control signal with no
 * choice made) stops it too, and it sends the path and utm_* tags without the rest
 * of the query string or a fragment holding parameters.
 */
export function vercelBeforeSend<E extends { url: string }>(event: E): E | null {
  if (analytics.readStoredConsent() === "objected") return null;
  return { ...event, url: analytics.scrubUrl(event.url) };
}
