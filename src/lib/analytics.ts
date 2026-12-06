/**
 * Two-tier PostHog analytics (browser only).
 *
 * 1. Undecided or "Reject": anonymous, cookieless counting under legitimate
 *    interests. PostHog runs with `cookieless_mode: "on_reject"` and is opted
 *    out by default, so it stores nothing in the browser (no cookies, no local
 *    or session storage), sends a shared placeholder instead of a visitor id,
 *    and creates no person profiles. PostHog's servers turn each event into an
 *    aggregate count ("Cookieless server hash mode" must be on in the project).
 * 2. "Accept": full analytics with consent. Opting in switches PostHog to
 *    local-storage persistence with a fresh device id; the cookieless state is
 *    reset first, so nothing from before acceptance carries over. Session replay
 *    runs only in this tier, with all text, images and inputs masked, and stops
 *    on withdrawal or objection.
 * 3. "Don't count my visits" (an objection): nothing is sent at all and
 *    PostHog's storage is cleared. Only the choice itself is remembered.
 *
 * With NEXT_PUBLIC_POSTHOG_KEY unset, nothing loads and nothing is sent.
 */
import type { PostHog, PostHogConfig } from "posthog-js";

import { scrubSnapshotData } from "./replay-scrub";

/** Where the visitor's choice is remembered. */
export const CONSENT_STORAGE_KEY = "ibi-cookie-consent";
/** Fired on window to reopen the cookie banner. */
export const OPEN_COOKIE_SETTINGS_EVENT = "ibi-open-cookie-settings";

/**
 * "accepted": identified analytics with consent. "rejected": anonymous,
 * cookieless counting only. "objected": no analytics at all.
 */
export type ConsentChoice = "accepted" | "rejected" | "objected";

/** Tags every event, so all of the owner's apps can share one PostHog project. */
const APP_SLUG = "imperium-bi";
const DEFAULT_HOST = "https://eu.i.posthog.com";
/** PostHog's storage keys, under any project key. */
const POSTHOG_STORAGE_KEY = /^(?:ph_|__ph_opt_in_out_)/;

let client: PostHog | null = null;
let loading = false;
/** The choice being applied; null while the visitor has not decided. */
let current: ConsentChoice | null = null;

function apiKey(): string {
  return (process.env.NEXT_PUBLIC_POSTHOG_KEY ?? "").trim();
}

/** True when a PostHog project key is configured for this build. */
export function isAnalyticsConfigured(): boolean {
  return apiKey() !== "";
}

/**
 * The stored choice, or null when the visitor has not decided (or storage is
 * blocked). Records from before the objection option existed ("accepted",
 * "rejected") stay valid as they are.
 */
export function readStoredConsent(): ConsentChoice | null {
  try {
    const value = globalThis.localStorage?.getItem(CONSENT_STORAGE_KEY);
    return value === "accepted" || value === "rejected" || value === "objected" ? value : null;
  } catch {
    return null;
  }
}

/** Remembers the choice and applies it. */
export function saveConsent(choice: ConsentChoice): void {
  try {
    globalThis.localStorage?.setItem(CONSENT_STORAGE_KEY, choice);
  } catch {
    // Blocked storage: the choice still applies for this page view.
  }
  applyConsent(choice);
}

/**
 * The options PostHog is initialised with. It always starts in the anonymous
 * tier; acceptance is applied afterwards with opt_in_capturing().
 */
export function posthogConfig(): Partial<PostHogConfig> {
  return {
    api_host: (process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "").trim() || DEFAULT_HOST,
    // Opted out by default + "on_reject" = cookieless until the visitor accepts.
    cookieless_mode: "on_reject",
    opt_out_capturing_by_default: true,
    opt_out_capturing_persistence_type: "localStorage",
    // Used only once the visitor accepts; cookieless mode disables persistence.
    persistence: "localStorage",
    // Cookieless events never create a person; accepted ones only once identified.
    person_profiles: "identified_only",
    // App Router navigations use pushState, which this picks up.
    capture_pageview: "history_change",
    capture_pageleave: true,
    // Clicks, form submits and link follows. Typed text is never captured.
    autocapture: true,
    // Session replay never starts on its own: only after Accept (consent), see
    // sync(). Every piece of text and every image, video, canvas and embed is
    // masked or blocked, and inputs are never recorded.
    disable_session_recording: true,
    session_recording: {
      maskAllInputs: true,
      maskTextSelector: "*",
      blockSelector: "img, video, canvas, iframe, [data-ph-block]",
      // Never network headers or bodies, whatever the project's settings say.
      recordHeaders: false,
      recordBody: false,
      // Uncompressed, so before_send can scrub element attributes and addresses.
      compress_events: false,
    },
    // Nor console logs inside a recording.
    enable_recording_console_log: false,
    // The recorder is bundled, so nothing is ever fetched from PostHog's CDN.
    disable_external_dependency_loading: true,
    // Not described in the privacy notice, so never turned on from the PostHog project:
    // error reports (messages and stack traces), heatmaps (mouse movement and scrolling)
    // and page-speed measurements.
    capture_exceptions: false,
    capture_heatmaps: false,
    capture_performance: false,
    // Send each event straight away. A batch waits a few seconds in memory, so events
    // queued just before "Don't count my visits" would otherwise still go out after it.
    request_batching: false,
    // Unused here, and they would keep state in the browser.
    disable_surveys: true,
    disable_conversations: true,
    disable_product_tours: true,
    // Last line of defence: an objection drops every event, every event is tagged, and
    // no fragment, email address or query parameter but the utm_* campaign tags
    // leaves the browser.
    before_send: (event) => {
      if (!event || current === "objected") return null;
      // Replay snapshots leave only for a visitor who accepted.
      if (event.event === "$snapshot" && current !== "accepted") return null;
      // Snapshots are rrweb events: their element attributes and addresses are scrubbed
      // on their own (the recorder already masked the text).
      const { $snapshot_data: snapshot, ...rest } = event.properties ?? {};
      const scrubbed = scrubEvent({ ...event, properties: rest });
      scrubbed.properties = { ...scrubbed.properties, app: APP_SLUG };
      if (snapshot !== undefined) {
        scrubbed.properties.$snapshot_data = scrubSnapshotData(snapshot, scrubText);
      }
      return scrubbed;
    },
  };
}

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
/** An absolute URL inside longer text, such as the element chain PostHog builds for a click. */
const EMBEDDED_URL = /https?:\/\/[^\s"'<>]+/gi;
/** An href attribute in that element chain, which may hold a relative URL. */
const EMBEDDED_HREF = /(href=")([^"]*)(")/gi;

/** Campaign tags kept on URLs; every other query parameter is dropped. */
const CAMPAIGN_PARAMS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
]);

/**
 * Drops the fragment and every query parameter except the utm_* campaign tags
 * from a URL, keeping the origin and path. Search terms, tokens and email
 * addresses in links pasted to the site travel in these, so they are never sent
 * anywhere.
 */
export function stripUrl(url: string): string {
  const withoutFragment = url.replace(/#[\s\S]*$/, "");
  const start = withoutFragment.indexOf("?");
  if (start === -1) return withoutFragment;
  const kept = withoutFragment
    .slice(start + 1)
    .split("&")
    .filter((pair) => CAMPAIGN_PARAMS.has(pair.split("=")[0]));
  return withoutFragment.slice(0, start) + (kept.length > 0 ? `?${kept.join("&")}` : "");
}

/** Removes query strings (apart from campaign tags), fragments and email addresses from one piece of text. */
export function scrubText(value: string): string {
  const whole = /^(?:https?:\/\/|\/)/i.test(value) ? stripUrl(value) : value;
  return whole
    .replace(EMBEDDED_URL, (url) => stripUrl(url))
    .replace(
      EMBEDDED_HREF,
      (_m, open: string, href: string, close: string) => `${open}${stripUrl(href)}${close}`,
    )
    .replace(EMAIL, "[email]");
}

function scrubValue(value: unknown): unknown {
  if (typeof value === "string") return scrubText(value);
  if (Array.isArray(value)) return value.map(scrubValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, inner]) => [scrubText(key), scrubValue(inner)]),
    );
  }
  return value;
}

/**
 * Applies scrubText to every string in an event's properties (page and referrer
 * URLs, the clicked element's text and attributes, mailto links) and its person
 * properties.
 */
export function scrubEvent<T extends { properties?: object; $set?: object; $set_once?: object }>(
  event: T,
): T {
  const out = { ...event };
  for (const field of ["properties", "$set", "$set_once"] as const) {
    if (out[field]) out[field] = scrubValue(out[field]) as T[typeof field];
  }
  return out;
}

/**
 * Vercel Web Analytics hook: an objection stops it too, and it sends the path
 * and campaign tags without the rest of the query string or the fragment.
 */
export function vercelBeforeSend<E extends { url: string }>(event: E): E | null {
  if (readStoredConsent() === "objected") return null;
  return { ...event, url: stripUrl(event.url) };
}

async function load(): Promise<void> {
  const key = apiKey();
  if (client || loading || !key) return;

  loading = true;
  try {
    const { default: posthog } = await import("posthog-js");
    // Objected while this loaded: do not even initialise, as init contacts PostHog.
    if (current === "objected") return;
    // Without acceptance, start from a clean browser so no earlier id is picked up.
    if (current !== "accepted") clearStoredState();

    posthog.init(key, posthogConfig());
    client = posthog;
    sync(posthog);
  } catch {
    // Analytics must never break the page.
  } finally {
    loading = false;
  }
}

/** Moves a loaded PostHog into the tier for the current choice. */
function sync(posthog: PostHog): void {
  if (current === "accepted") {
    // Resets the cookieless state, then persists a fresh device id.
    if (!posthog.has_opted_in_capturing()) posthog.opt_in_capturing({ captureEventName: false });
    void startRecording(posthog);
  } else {
    posthog.stopSessionRecording();
  }
  if (current !== "accepted" && (posthog.has_opted_in_capturing() || current === "objected")) {
    // Back to cookieless (opting out resets the identity); then drop the stored opt-out
    // flag too, as the anonymous tier keeps nothing in the browser.
    posthog.opt_out_capturing();
    clearStoredState();
  }
  // Opting in or out resets super properties, so tag the app again.
  posthog.register({ app: APP_SLUG });
}

/**
 * Starts masked session replay for a visitor who accepted. The recorder is
 * bundled (posthog-recorder carries everything replay needs) and loaded only on
 * Accept.
 */
async function startRecording(posthog: PostHog): Promise<void> {
  try {
    await import("posthog-js/dist/posthog-recorder");
  } catch {
    return;
  }
  // The visitor may have changed their mind while the recorder loaded.
  if (current === "accepted") posthog.startSessionRecording();
}

/** Removes the opt-in, distinct id and session state PostHog keeps in the browser. */
function clearStoredState(): void {
  for (const name of ["localStorage", "sessionStorage"] as const) {
    try {
      const storage = globalThis[name];
      const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i));
      for (const key of keys) if (key && POSTHOG_STORAGE_KEY.test(key)) storage.removeItem(key);
    } catch {
      // Blocked storage holds nothing to clear.
    }
  }
}

/**
 * Applies the visitor's decision (null = undecided). Anything but an objection
 * loads PostHog: anonymously unless the visitor accepted.
 */
export function applyConsent(choice: ConsentChoice | null): void {
  current = choice;
  if (choice === "objected") {
    clearStoredState();
    if (client) sync(client);
    return;
  }
  if (client) sync(client);
  else void load();
}

/**
 * Records a product event in the tier the visitor chose: anonymous counting unless they accepted, and
 * nothing at all after an objection or before PostHog loads. Never pass figures or anything typed.
 */
export function track(event: string, properties?: Record<string, string | number | boolean>): void {
  if (!client || current === "objected") return;
  try {
    client.capture(event, properties);
  } catch {
    // Analytics must never break the page.
  }
}
