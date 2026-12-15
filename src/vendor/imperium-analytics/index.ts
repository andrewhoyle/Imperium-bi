/**
 * @imperium/analytics: one consent-aware PostHog setup for every app, all sending
 * to the shared EU project and told apart by an `app` tag on every event.
 *
 * Tiers, chosen by the visitor (a banner shows up to four options):
 *
 * 1. Undecided or "Reject": anonymous, cookieless counting under legitimate
 *    interests. PostHog runs with in-memory persistence and
 *    `cookieless_mode: 'on_reject'`, opted out by default, so it stores nothing
 *    in the browser (no cookies, no local or session storage), sends one shared
 *    stand-in id instead of a visitor id, and creates no person profiles.
 *    PostHog's servers turn each event into an aggregate count ("Cookieless
 *    server hash mode" must be on in the project).
 * 2. "Accept" (or "Accept without recording"): identified analytics with
 *    consent. Opting in switches PostHog to local-storage persistence with a
 *    fresh device id; the cookieless state is reset first, so nothing from
 *    before acceptance carries over. identify()/reset() work only here. Session
 *    replay (if the app turns it on, and not for "without recording") runs only
 *    in this tier, with all text, images and inputs masked, and stops on
 *    withdrawal or objection.
 * 3. "Don't count my visits" (an objection): nothing is sent at all and
 *    PostHog's storage is cleared. Only the choice itself is remembered.
 *
 * A stored choice made under an older `policyVersion` is asked again (an old
 * objection keeps applying until the visitor answers).
 * With setViewer(), a choice also belongs to the account that made it: another
 * account signing in is asked again, and is never identified under the first
 * one's Accept. Each choice is kept as a record { choice, version, at, user }.
 *
 * In every tier, each URL in an event keeps only the query parameters the app
 * allows (plus utm_ tags, cleaned of emails and phone numbers), path tokens the
 * app names are replaced, email addresses are redacted everywhere, and
 * captured page text can be dropped. Excluded routes load and send nothing.
 *
 * PostHog loads only after the page has loaded and the browser is idle, so it
 * never competes with the app's own first paint. With no key, nothing loads.
 *
 * The source of truth is C:\Apps\1_Shared_App_Tools\imperium-analytics. Apps
 * vendor `src/` (see README.md); edit it here, then sync.
 */
import type { CaptureResult, PostHog, PostHogConfig } from 'posthog-js';

import {
  guardHost,
  isAccepted,
  isConsentChoice,
  looksLikeEmail,
  tierOf,
  type ConsentChoice,
  type ConsentTier,
  type HostGuardOptions,
} from './common';
import { maskCredentials, withoutProperties } from './credentials';
import { asConsentRecord, type ConsentRecord, type LegacyConsentReader } from './legacy-consent';
import { elementsChainTagAndPosition, elementsTagAndPosition } from './elements';
import { DEFAULT_REPLAY_BLOCK_SELECTOR, maskReplayText, scrubSnapshotData } from './replay-scrub';
import { eventOnExcludedRoute, onExcludedRoute, originOf, type RouteRule } from './routes';
import { createScrubber, scrubUtmValue, type PathRedaction } from './scrub';

export {
  DEFAULT_REPLAY_BLOCK_SELECTOR,
  maskReplayText,
  REPLAY_BLOCK_CHARTS,
  REPLAY_ICON_ATTRIBUTE,
  scrubSnapshotData,
  type SnapshotScrubOptions,
} from './replay-scrub';
export { elementsChainTagAndPosition, elementsTagAndPosition } from './elements';
export { CREDENTIAL_MASK, maskCredentials } from './credentials';
export { eventOnExcludedRoute, type RouteRule } from './routes';
export {
  jsonConsentRecord,
  type ConsentRecord,
  type JsonConsentRecordOptions,
  type LegacyConsentReader,
} from './legacy-consent';
export { createScrubber, scrubUtmValue, type PathRedaction, type ScrubOptions, type Scrubber } from './scrub';
export {
  CONSENT_CHOICES,
  EU_HOSTS,
  type HostGuardOptions,
  isAccepted,
  SHARED_HOST,
  tierOf,
  type ConsentChoice,
  type ConsentTier,
} from './common';

/** Banner copy for one choice. */
export interface ConsentText {
  label: string;
  description: string;
}

export interface ConsentOption extends ConsentText {
  choice: ConsentChoice;
}

/**
 * Who is signed in, for setViewer(): the internal user id, null when nobody is,
 * `{ pending: true }` while sign-in is still loading, or undefined on a page with
 * no sign-in at all (the default), where the stored choice stands as it is.
 */
export type Viewer = string | null | { readonly pending: true } | undefined;

/** A visit's campaign tags (first touch, but for campaignLastTouch), e.g. { utm_source: 'newsletter' }. */
export type Campaign = Readonly<Record<string, string>>;

export interface CaptureBeforeLeavingOptions {
  /** The longest the returned promise waits (default 1500 ms); the send carries on after it. */
  timeoutMs?: number | undefined;
}

export interface AnalyticsOptions extends HostGuardOptions {
  /** Short, unique slug stamped on every event as `app` (e.g. 'agiterminator'). */
  app: string;
  /** The project key (public). A function is read on each use; empty disables analytics. */
  apiKey: string | (() => string | undefined);
  /** Ingestion host; defaults to the shared EU host. */
  apiHost?: (string | (() => string | undefined)) | undefined;
  /** Prefix for the consent storage key and window events; defaults to `app`. */
  storagePrefix?: string | undefined;
  /**
   * Query parameters kept in URLs sent to PostHog (utm_ tags are always kept).
   * Keep only values that can never hold personal data.
   */
  keepQueryParams?: RegExp | undefined;
  /** Path tokens replaced in every URL, pathname and referrer, e.g. ['/c/:token', '/accept-invitation/:id']. */
  redactPaths?: readonly PathRedaction[] | undefined;
  /** Drops captured page text ($el_text, element text, copied text) and $external_click_url. Off by default. */
  dropPageText?: boolean | undefined;
  /**
   * How much of an autocaptured element is sent. 'full' (the default) is PostHog's
   * own detail, scrubbed. 'tag-and-position' sends each element as its tag and
   * position among its siblings only: PostHog is told to mask every attribute,
   * `$elements` becomes `{ tag_name, nth_child, nth_of_type }` items, and
   * `$elements_chain` is rebuilt from tags and positions (dropped whole if it does
   * not parse); `$el_text` and `$external_click_url` are dropped.
   */
  elementDetail?: 'full' | 'tag-and-position' | undefined;
  /** Property names removed from every event (properties, not $set) before anything else. */
  dropProperties?: Iterable<string> | undefined;
  /**
   * Masks credential-named keys and credential-looking values (API keys, bearer
   * tokens, JWTs, database URLs) in properties, $set and $set_once. Off by default.
   */
  maskCredentials?: boolean | undefined;
  /**
   * Routes where nothing loads or sends, e.g. ['/admin', /^\/c\//]. Hash routes are
   * matched too. An event is also dropped when its $pathname, $prev_pageview_pathname
   * or $prev_pageview_url, or a same-origin $referrer, $initial_referrer or
   * $session_entry_referrer, is on an excluded route (since 0.7.3).
   */
  excludeRoutes?: readonly RouteRule[] | undefined;
  /**
   * True: once the page is seen on an excluded route, nothing loads or sends for
   * the rest of the page's life, until a full reload. Seen when the page starts
   * there, on popstate and hashchange, and whenever routeChanged(),
   * capturePageview() or capture runs there. Off by default.
   */
  excludeSticky?: boolean | undefined;
  /**
   * True: a page opened from an excluded route of this site (a same-origin
   * document.referrer on one) never starts: nothing loads or sends. Off by default.
   */
  excludeFromReferrer?: boolean | undefined;
  /**
   * The app's own last word on each event, run after the package's rules and
   * scrubbing: return the event (changed or not), or null to drop it. A hook
   * that throws drops the event.
   */
  beforeSend?: ((event: CaptureResult) => CaptureResult | null) | undefined;
  /** Masked session replay after Accept. Off unless the app turns it on. */
  sessionReplay?: boolean | undefined;
  /**
   * More elements replay blanks out, added to the default
   * 'img, video, canvas, iframe, [data-ph-block]', e.g. 'svg:not([data-ph-icon])' for inline charts.
   */
  replayBlockSelector?: string | undefined;
  /**
   * The replay text mask. true: maskReplayText (a word with a digit becomes a
   * fixed '***', so a figure's length does not show its size); or your own
   * function. Unset: PostHog's own mask, one '*' per character.
   */
  replayMaskText?: (boolean | ((text: string) => string)) | undefined;
  /**
   * Strips what can carry a figure from replay snapshots before they leave: SVG
   * drawing data except under a small icon marked data-ph-icon, the size of
   * shapes inside an SVG, and inline style declarations that size or place an
   * element (a bar's width, a meter's custom property). Off by default. For apps
   * showing figures, use it with replayBlockSelector: REPLAY_BLOCK_CHARTS and
   * replayMaskText: true.
   */
  replayScrubFigures?: boolean | undefined;
  /**
   * Waits this many ms after the page's load event, then for an idle moment (at
   * most 4 s more), before PostHog downloads, so its script never runs beside the
   * page's own start-up (BoardJudgement uses 6000). Events wait in the queue;
   * captureBeforeLeaving() does not wait. Unset: load on the first idle moment
   * after the load event (at most 3 s), as before.
   */
  loadDelayMs?: number | undefined;
  /** Captures $web_vitals (LCP, CLS, FCP, INP) in the anonymous and identified tiers. Off by default. */
  webVitals?: boolean | undefined;
  /**
   * The privacy policy or banner version. A choice stored under another version
   * is asked again: needsConsent() turns true. Unset: choices never expire.
   * Versions are compared as strings, by exact equality: '2' matches '2' only,
   * not '2.0' or '02' (a numeric version in a stored JSON record reads as its
   * string, so 2 matches '2').
   */
  policyVersion?: string | undefined;
  /**
   * Reads consent the app stored itself before it used this package. Called with
   * the raw value and its key when the consent key (`<storagePrefix>-cookie-consent`)
   * holds something that isn't the package's own format, and, while that key is
   * empty, for each of legacyConsentKeys in order. A record returned is used as
   * if the package had stored it, `at` and `user` included, and is migrated on
   * that first read: the consent key and the record key are written in the
   * package's format, and nothing else is removed (a legacy key stays until the
   * app removes it). No onConsentRecorded or consentEndpoint call: it is not a
   * new choice. Return null to ignore the value (the visitor is asked again), or
   * undefined to leave it to the package's own reading. jsonConsentRecord()
   * makes one for the common JSON-record and bare-word shapes.
   */
  legacyConsent?: LegacyConsentReader | undefined;
  /** More keys an app stored consent under, read by legacyConsent while the consent key is empty. */
  legacyConsentKeys?: readonly string[] | undefined;
  /**
   * True (the default): with no choice of the visitor's own in force, a browser's
   * Global Privacy Control signal (navigator.globalPrivacyControl === true) is
   * taken as "Don't count my visits", and the banner is not shown. An explicit
   * choice still wins. False: ignore the signal (0.3.0 behaviour).
   */
  respectGpc?: boolean | undefined;
  /** Overrides the banner copy returned by consentOptions(). */
  consentText?: Partial<Record<ConsentChoice, ConsentText>> | undefined;
  /**
   * Called with every consent record stored (a new choice, or one claimed by the
   * account that signs in), e.g. to keep it on the server as evidence.
   */
  onConsentRecorded?: ((record: ConsentRecord) => void) | undefined;
  /**
   * Same-origin URL that each record of a signed-in account (record.user set) is
   * POSTed to as JSON, with credentials and keepalive. Best effort. The server
   * should take the account from its own session, not from the body.
   */
  consentEndpoint?: string | undefined;
  /**
   * Prefix of the URL parameters that carry the visit's campaign tags from page
   * to page without storage (carryCampaign): `utm_source` travels as
   * `ia_source`. Default 'ia_'. These parameters are always scrubbed from event
   * URLs. An empty string turns carrying off.
   */
  campaignCarryPrefix?: string | undefined;
  /**
   * More campaign parameters, by name, each with the pattern its whole value must
   * match, e.g. STUDIO_CLICK_PARAM ({ sref: /^[A-Za-z0-9]{20}$/ }). A matching
   * value is remembered first-touch and carried (`sref` → `ia_sref`) exactly like
   * the utm tags, and returned by visitCampaign(); a value that doesn't match is
   * ignored. These parameters (and their carry forms) are always dropped from
   * event URLs, matched or not, and never sent as properties unless the app adds
   * them itself. Names that are utm_ tags or campaign tag words are ignored.
   */
  campaignExtraParams?: Readonly<Record<string, RegExp>> | undefined;
  /**
   * Campaign parameters kept last touch instead of first touch, e.g. ['sref']
   * (STUDIO_LAST_TOUCH) for Studio, which credits the click that brought the
   * visitor to sign up. When a page arrives with its own well-formed value (the
   * parameter itself, not its carry form), that value replaces the remembered
   * one, in memory and in session storage; the other tags stay as they were. A
   * carried or stored copy never replaces a newer click, and a malformed value
   * neither replaces nor is stored. Names from campaignExtraParams, or utm_ tag
   * names (`utm_campaign`); others are ignored. Default: none, all first touch.
   * @since 0.7.4
   */
  campaignLastTouch?: readonly string[] | undefined;
  /**
   * True (the default): the app calls capturePageview() on each route change,
   * which a hash router needs. False: PostHog tracks history changes itself.
   */
  manualPageviews?: boolean | undefined;
}

export interface Analytics {
  /** Where the visitor's choice is remembered (`choice` or `choice@version`, as in 0.2.0). */
  readonly consentStorageKey: string;
  /** Where the full consent record (JSON: choice, version, at, user) is kept beside it. */
  readonly consentRecordStorageKey: string;
  /** Fired on window when the choice changes (detail: { consent }). */
  readonly consentEvent: string;
  /** Fire on window to reopen the cookie banner. */
  readonly openSettingsEvent: string;
  isConfigured(): boolean;
  /**
   * The choice to apply: null while undecided. A choice made under an older
   * policyVersion reads as null, except an objection, which keeps applying.
   */
  readStoredConsent(): ConsentChoice | null;
  /** True when the banner should be shown: no choice yet, or one made under an older policyVersion. */
  needsConsent(): boolean;
  /** The banner's options in order (3, or 4 when session replay is on), with their copy. */
  consentOptions(): ConsentOption[];
  /** The stored record, whoever made it and under whichever version; null when there is none. */
  consentRecord(): ConsentRecord | null;
  saveConsent(choice: ConsentChoice): void;
  applyConsent(choice: ConsentChoice | null): void;
  /** The tier now applied. */
  tier(): ConsentTier;
  captureEvent(event: string, properties?: Record<string, unknown>): void;
  capturePageview(): void;
  /**
   * For an event fired just before a full navigation (a form post, a redirect to
   * checkout or sign-in). Loads PostHog at once if needed, without waiting for the
   * idle moment, and sends by sendBeacon, along with anything held. Same rules as
   * captureEvent: nothing after an objection, on an excluded route, without a key
   * or before applyConsent(); anonymous unless accepted. Resolves true once handed
   * to the browser, or false (not sent, or the cap of `timeoutMs` reached first).
   */
  captureBeforeLeaving(
    event: string,
    properties?: Record<string, unknown>,
    options?: CaptureBeforeLeavingOptions,
  ): Promise<boolean>;
  /**
   * Links events to the app's internal user id (never an email). Accept tier only:
   * returns false, and sends nothing, in any other tier.
   */
  identify(internalUserId: string, properties?: Record<string, unknown>): boolean;
  /** Forgets the identified user (call on logout). Accept tier only. */
  reset(): void;
  /**
   * Binds consent to the signed-in account. A choice belongs to whoever made it:
   * once the viewer is known, an Accept or Reject made under another account (or
   * under none) is removed, so consent reads as undecided and needsConsent() turns
   * true; an objection stays. A choice made while sign-in was pending is claimed
   * by the account that turns out to be signed in. The tier is re-applied before
   * anyone is identified, and the viewer is identified only under their own
   * Accept; null resets the identity. Returns false (and changes nothing) for an
   * email-shaped id.
   */
  setViewer(viewer: Viewer): boolean;
  /** Call after a route change in a path router: loads PostHog once the visitor leaves an excluded route. */
  routeChanged(): void;
  /** Where the campaign is kept in session storage, after Accept only. */
  readonly campaignStorageKey: string;
  /**
   * Notes the utm_ tags of a URL (default: the current page), first touch: the
   * first page with any sets them for the visit. Values lose emails and phone
   * numbers and are capped at 200 characters. Tags carried in `ia_` parameters
   * count when the page has no utm_ tags of its own. Kept in memory; after Accept
   * also in session storage, so they survive a reload. Nothing after an
   * objection or on an excluded route. Called by applyConsent(), routeChanged()
   * and capturePageview(). Parameters in campaignLastTouch are the exception:
   * a page's own well-formed value replaces the remembered one.
   */
  rememberCampaign(url?: string): void;
  /** The visit's campaign tags, for a conversion event: `{}` when none, or after an objection. */
  visitCampaign(): Campaign;
  /**
   * A same-site link (a path, or a URL on this origin) with the visit's tags added
   * as carry parameters, so a page that loads afresh with nothing stored (the
   * anonymous tiers, or after a sign-in round trip) still knows them. Anything
   * else, a link that already carries tags, an excluded route, or a visit with no
   * tags, comes back unchanged. With campaignLastTouch set, a link whose carry
   * parameters differ from the visit's tags (written before a newer click) gets
   * the current ones instead.
   */
  carryCampaign(href: string): string;
  /** Rewrites same-site links with carryCampaign() as they are clicked. Returns a function that stops it. */
  carryCampaignOnLinks(): () => void;
  /** True for a URL or path (default: the current page) on an excluded route. */
  isExcludedRoute(urlOrPath?: string): boolean;
  /** The options PostHog is initialised with (exposed for tests and audits). */
  posthogConfig(): Partial<PostHogConfig>;
  /** Reduces a URL (or path, or hash route) to its allowed query parameters, with tokens and emails redacted. */
  scrubUrl(url: string): string;
}

/** Sent at once by beacon, so a navigation can't cut it off. */
const BEACON = { transport: 'sendBeacon', send_instantly: true } as const;
/** Default cap on how long captureBeforeLeaving() holds the caller. */
const DEFAULT_LEAVE_TIMEOUT_MS = 1500;

/** Bounds what is held while the library loads. */
const MAX_QUEUED_EVENTS = 50;
/** Longest wait for an idle moment before PostHog loads anyway, once the page has loaded. */
const LOAD_IDLE_TIMEOUT_MS = 3000;
/** The same, after a loadDelayMs wait. */
const DELAYED_LOAD_IDLE_TIMEOUT_MS = 4000;
/** PostHog's storage keys, under any project key. */
const POSTHOG_STORAGE_KEY = /^(?:ph_|__ph_opt_in_out_)/;

const DEFAULT_TEXT: Record<ConsentChoice, ConsentText> = {
  accepted: {
    label: 'Accept',
    description: 'Count my visits with an id stored on this device, so you can see how I use the app.',
  },
  'accepted-without-replay': {
    label: 'Accept without recording',
    description: 'As Accept, but never record my session, even masked.',
  },
  rejected: {
    label: 'Reject',
    description: 'Count my visits anonymously, storing nothing on this device.',
  },
  objected: {
    label: "Don't count my visits",
    description: 'Send nothing at all about my visits.',
  },
};

type QueuedEvent = [event: string, properties: Record<string, unknown> | undefined];

const read = (v: string | (() => string | undefined) | undefined): string =>
  (typeof v === 'function' ? v() : v)?.trim() ?? '';

/** The campaign tags remembered and carried: utm_<tag>. */
const CAMPAIGN_TAGS = ['source', 'medium', 'campaign', 'term', 'content', 'id'] as const;
const isCampaignTag = (tag: string) => (CAMPAIGN_TAGS as readonly string[]).includes(tag);
const MAX_CAMPAIGN_VALUE = 200;

/**
 * Imperium Studio's click reference, which its short links add beside the utm
 * tags (`?sref=<20 letters and digits>`). One shared definition for every app
 * that reports to Studio: `campaignExtraParams: STUDIO_CLICK_PARAM`.
 */
export const STUDIO_CLICK_PARAM: Readonly<Record<string, RegExp>> = Object.freeze({
  sref: /^[A-Za-z0-9]{20}$/,
});

/**
 * Studio credits the most recent click (CONVERSIONS.md), so its click reference
 * is last touch: `campaignLastTouch: STUDIO_LAST_TOUCH` beside
 * `campaignExtraParams: STUDIO_CLICK_PARAM`. The utm tags stay first touch.
 */
export const STUDIO_LAST_TOUCH: readonly string[] = Object.freeze(['sref']);
const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const isRecordLike = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v);

/** A JSON consent record; a numeric version (BoardJudgement's) reads as its string. */
function parseJsonRecord(raw: string): ConsentRecord | null {
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecordLike(v) || !isConsentChoice(v['choice'])) return null;
  const version = v['version'];
  const user = v['user'];
  return {
    choice: v['choice'],
    version: typeof version === 'string' || typeof version === 'number' ? String(version) : null,
    at: typeof v['at'] === 'string' ? v['at'] : '',
    user: typeof user === 'string' && user !== '' ? user : null,
  };
}

export function createAnalytics(options: AnalyticsOptions): Analytics {
  const app = options.app;
  const prefix = options.storagePrefix ?? app;
  const consentStorageKey = `${prefix}-cookie-consent`;
  const consentRecordStorageKey = `${prefix}-consent-record`;
  const consentEvent = `${prefix}-consent-change`;
  const openSettingsEvent = `${prefix}-open-cookie-settings`;
  const replay = options.sessionReplay ?? false;
  const webVitals = options.webVitals ?? false;
  const manualPageviews = options.manualPageviews ?? true;
  const dropPageText = options.dropPageText ?? false;
  const tagAndPosition = options.elementDetail === 'tag-and-position';
  const droppedProperties = new Set(options.dropProperties ?? []);
  const masked = <T,>(value: T): T => (options.maskCredentials ? (maskCredentials(value) as T) : value);
  const excludeRoutes = options.excludeRoutes ?? [];
  const policyVersion = options.policyVersion;
  const carryPrefix = options.campaignCarryPrefix ?? 'ia_';
  const campaignStorageKey = `${prefix}-campaign`;
  /** The extra campaign parameters, with stateless copies of their patterns. */
  const extras = new Map<string, RegExp>();
  for (const [name, pattern] of Object.entries(options.campaignExtraParams ?? {})) {
    if (!name || name.startsWith('utm_') || isCampaignTag(name) || !(pattern instanceof RegExp)) continue;
    extras.set(name, new RegExp(pattern.source, pattern.flags.replace(/[gy]/g, '')));
  }
  /** The parameters kept last touch: extra parameters and utm_ tags only. */
  const lastTouch = new Set(
    (options.campaignLastTouch ?? []).filter(
      (k) => typeof k === 'string' && (extras.has(k) || (k.startsWith('utm_') && isCampaignTag(k.slice(4)))),
    ),
  );
  const extraNames = [...extras.keys()].map(escapeRegExp);
  const carriedNames = [...CAMPAIGN_TAGS, ...extraNames];
  const dropped = [
    ...(carryPrefix ? [`${escapeRegExp(carryPrefix)}(?:${carriedNames.join('|')})`] : []),
    ...extraNames,
  ];
  const scrubber = createScrubber({
    keepQueryParams: options.keepQueryParams,
    dropQueryParams: dropped.length ? new RegExp(`^(?:${dropped.join('|')})$`) : undefined,
    redactPaths: options.redactPaths,
    dropPageText,
  });

  let client: PostHog | null = null;
  /** The load under way, shared by everyone who waits for it. */
  let loading: Promise<void> | null = null;
  /** Whether this page moved PostHog to local storage (its own opt-in flag can be gone after reset()). */
  let persisting = false;
  /** An event is waiting to leave before a navigation: send what was held by beacon too. */
  let leaving = false;
  let loadScheduled = false;
  /** applyConsent has run at least once: loading may start. */
  let applied = false;
  /** The choice being applied; null while the visitor has not decided. */
  let current: ConsentChoice | null = null;
  let queue: QueuedEvent[] = [];
  /** The user to identify once PostHog loads (Accept tier only). */
  let identity: { id: string; properties: Record<string, unknown> | undefined } | null = null;
  /** Signed out before PostHog loaded: forget any account an earlier visit left in the browser. */
  let forgetOnLoad = false;

  const apiKey = () => read(options.apiKey);
  const isConfigured = () => apiKey() !== '';

  /** True for a URL or path (default: the current page's address) on an excluded route. */
  function matchesExcluded(urlOrPath?: string): boolean {
    if (excludeRoutes.length === 0) return false;
    const target = urlOrPath ?? globalThis.location?.href;
    if (!target) return false;
    return onExcludedRoute(target, excludeRoutes);
  }

  /** This site's origin, for same-origin referrers. */
  const siteOrigin = (): string | null => {
    try {
      const loc = globalThis.location;
      return loc?.origin && loc.origin !== 'null' ? loc.origin : loc?.href ? originOf(loc.href) : null;
    } catch {
      return null;
    }
  };

  /** Opened from an excluded route of this site (excludeFromReferrer): fixed for the page's life. */
  const openedFromExcluded = (() => {
    if (!options.excludeFromReferrer || excludeRoutes.length === 0) return false;
    try {
      const referrer = globalThis.document?.referrer;
      const origin = siteOrigin();
      return !!referrer && origin !== null && originOf(referrer) === origin && matchesExcluded(referrer);
    } catch {
      return false;
    }
  })();
  /** Seen on an excluded route with excludeSticky: excluded until a full reload. */
  let excludedForPage = false;

  /** Nothing loads or sends on this page now: an excluded route, sticky or by referrer. */
  function excludedNow(): boolean {
    if (excludedForPage || openedFromExcluded) return true;
    const here = matchesExcluded();
    if (here && options.excludeSticky) excludedForPage = true;
    return here;
  }

  const isExcludedRoute = (urlOrPath?: string): boolean =>
    urlOrPath === undefined ? excludedNow() : matchesExcluded(urlOrPath);

  if (options.excludeSticky && excludeRoutes.length > 0) {
    excludedNow();
    try {
      globalThis.addEventListener?.('popstate', () => void excludedNow());
      globalThis.addEventListener?.('hashchange', () => void excludedNow());
    } catch {
      // No window events (a server render): routeChanged() and captures still check.
    }
  }

  /** The visit's first-touch campaign tags, once seen. */
  let campaign: Record<string, string> | null = null;
  /** The record when the browser refuses storage: it still applies for this page. */
  let unsaved: ConsentRecord | null = null;
  /** Who is signed in (setViewer). 'unknown' keeps 0.2.0's behaviour. */
  let viewer:
    | { state: 'unknown' }
    | { state: 'pending' }
    | { state: 'known'; userId: string | null } = { state: 'unknown' };
  /** A choice made while sign-in was loading belongs to whoever that turns out to be. */
  let claimWhenKnown = false;

  /**
   * The stored record. The choice key holds plain 'choice', or 'choice@version'
   * when the app sets policyVersion (or a JSON record, as BoardJudgement stored
   * it); the record key adds when and by whom, and counts only while it matches.
   */
  function readRecord(): ConsentRecord | null {
    if (unsaved) return unsaved;
    let raw: string | null | undefined;
    let meta: string | null | undefined;
    try {
      raw = globalThis.localStorage?.getItem(consentStorageKey);
      meta = globalThis.localStorage?.getItem(consentRecordStorageKey);
    } catch {
      return null;
    }
    if (!raw) return readLegacyKeys();
    const at = raw.indexOf('@');
    const choice = at === -1 ? raw : raw.slice(0, at);
    const version = at === -1 ? null : raw.slice(at + 1);
    const extra = meta ? parseJsonRecord(meta) : null;
    const matches = !!extra && extra.choice === choice && extra.version === version;
    // The package's own format: 'choice@version', or a bare choice with its matching
    // record (as written with no policyVersion). Anything else may be the app's own.
    const own = isConsentChoice(choice) && (at !== -1 || matches);
    if (!own && options.legacyConsent) {
      const legacy = readLegacy(raw, consentStorageKey);
      if (legacy !== undefined) return legacy;
    }
    if (raw.startsWith('{')) return parseJsonRecord(raw);
    if (!isConsentChoice(choice)) return null;
    return { choice, version, at: matches ? extra.at : '', user: matches ? extra.user : null };
  }

  /**
   * What the app's legacyConsent makes of a stored value: a record (migrated now),
   * null (ignored), or undefined (left to the package's own reading).
   */
  function readLegacy(raw: string, key: string): ConsentRecord | null | undefined {
    let result: unknown;
    try {
      result = options.legacyConsent?.(raw, key);
    } catch {
      return null; // The app's reader must never break the banner: ask again.
    }
    if (result === undefined) return undefined;
    const record = asConsentRecord(result);
    if (record) writeRecord(record);
    return record;
  }

  /** The first record legacyConsent reads from legacyConsentKeys, while the consent key is empty. */
  function readLegacyKeys(): ConsentRecord | null {
    if (!options.legacyConsent) return null;
    for (const key of options.legacyConsentKeys ?? []) {
      if (key === consentStorageKey || key === consentRecordStorageKey) continue;
      let raw: string | null | undefined;
      try {
        raw = globalThis.localStorage?.getItem(key);
      } catch {
        return null;
      }
      if (!raw) continue;
      const record = readLegacy(raw, key);
      if (record) return record;
    }
    return null;
  }

  const isCurrent = (record: ConsentRecord) =>
    policyVersion === undefined || record.version === policyVersion;

  function writeRecord(record: ConsentRecord): void {
    unsaved = null;
    try {
      const storage = globalThis.localStorage;
      if (!storage) {
        unsaved = record;
        return;
      }
      const value = record.version === null ? record.choice : `${record.choice}@${record.version}`;
      storage.setItem(consentStorageKey, value);
      storage.setItem(consentRecordStorageKey, JSON.stringify(record));
    } catch {
      // Blocked storage: the choice still applies for this page view.
      unsaved = record;
    }
  }

  /** Tells the app (and its endpoint) about a stored record. Never throws. */
  function recorded(record: ConsentRecord): void {
    try {
      options.onConsentRecorded?.(record);
    } catch {
      // The app's hook must never break the banner.
    }
    const endpoint = options.consentEndpoint;
    if (!endpoint || !record.user || typeof globalThis.fetch !== 'function') return;
    try {
      void globalThis
        .fetch(endpoint, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(record),
          credentials: 'same-origin',
          keepalive: true,
        })
        .catch(() => undefined);
    } catch {
      // Best effort: the choice already applies here.
    }
  }

  /** False when the record is someone else's: made under another account, or while sign-in was unknown. */
  const belongsToViewer = (record: ConsentRecord) =>
    viewer.state === 'unknown' || (viewer.state === 'known' && viewer.userId === record.user);

  /** A Global Privacy Control signal, honoured as an objection while no choice is in force. */
  const gpc = (): boolean => {
    if (options.respectGpc === false) return false;
    try {
      const nav = globalThis.navigator as { globalPrivacyControl?: unknown } | undefined;
      return nav?.globalPrivacyControl === true;
    } catch {
      return false;
    }
  };

  /** The visitor's own choice in force, or null (undecided, or asked again). */
  function ownChoice(): ConsentChoice | null {
    const record = readRecord();
    if (!record) return null;
    // An objection holds under every version and account: it permits nothing.
    if (record.choice === 'objected') return 'objected';
    // Asked again (new policy, or another person); meanwhile anonymous. While sign-in
    // is pending nothing is identified either.
    return isCurrent(record) && belongsToViewer(record) ? record.choice : null;
  }

  function readStoredConsent(): ConsentChoice | null {
    return ownChoice() ?? (gpc() ? 'objected' : null);
  }

  function needsConsent(): boolean {
    const record = readRecord();
    let needed: boolean;
    if (!record || !isCurrent(record)) needed = true;
    else if (record.choice === 'objected' || viewer.state === 'pending') needed = false;
    else needed = !belongsToViewer(record);
    // The browser already said "don't track": not asked, unless the app reopens the banner.
    return needed && !(gpc() && ownChoice() === null);
  }

  function forgetRecord(): void {
    unsaved = null;
    try {
      globalThis.localStorage?.removeItem(consentStorageKey);
      globalThis.localStorage?.removeItem(consentRecordStorageKey);
    } catch {
      // Blocked storage holds nothing to forget.
    }
  }

  function consentOptions(): ConsentOption[] {
    const choices: ConsentChoice[] = replay
      ? ['accepted', 'accepted-without-replay', 'rejected', 'objected']
      : ['accepted', 'rejected', 'objected'];
    return choices.map((choice) => ({
      choice,
      ...DEFAULT_TEXT[choice],
      ...options.consentText?.[choice],
    }));
  }

  function saveConsent(choice: ConsentChoice): void {
    const record: ConsentRecord = {
      choice,
      version: policyVersion ?? null,
      at: new Date().toISOString(),
      user: viewer.state === 'known' ? viewer.userId : null,
    };
    claimWhenKnown = viewer.state === 'pending';
    writeRecord(record);
    recorded(record);
    applyConsent(choice);
    globalThis.dispatchEvent?.(new CustomEvent(consentEvent, { detail: { consent: choice } }));
  }

  /** PostHog always starts in the anonymous tier; acceptance is applied afterwards. */
  function posthogConfig(): Partial<PostHogConfig> {
    return {
      // Guarded when the app sets euOnly or allowedHosts.
      api_host: guardHost(read(options.apiHost), options),
      // Opted out by default + 'on_reject' = cookieless until the visitor accepts.
      cookieless_mode: 'on_reject',
      opt_out_capturing_by_default: true,
      opt_out_capturing_persistence_type: 'localStorage',
      // In memory until the visitor accepts (cookieless mode stores nothing either);
      // switched to localStorage on Accept, see sync().
      persistence: isAccepted(current) ? 'localStorage' : 'memory',
      // Cookieless events never create a person; accepted ones only once identified.
      person_profiles: 'identified_only',
      // A hash router's changes are invisible to PostHog's history tracking, so
      // such apps send page views by hand.
      capture_pageview: manualPageviews ? false : 'history_change',
      capture_pageleave: true,
      // Clicks, form submits and link follows. Typed text is never captured.
      autocapture: true,
      mask_all_text: dropPageText || tagAndPosition,
      mask_all_element_attributes: tagAndPosition,
      // Session replay never starts on its own: only after Accept, see sync().
      // Every piece of text and every image, video, canvas and embed is masked
      // or blocked, and inputs are never recorded.
      disable_session_recording: true,
      session_recording: {
        maskAllInputs: true,
        maskTextSelector: '*',
        blockSelector: options.replayBlockSelector?.trim()
          ? `${DEFAULT_REPLAY_BLOCK_SELECTOR}, ${options.replayBlockSelector.trim()}`
          : DEFAULT_REPLAY_BLOCK_SELECTOR,
        ...(options.replayMaskText
          ? {
              maskTextFn:
                typeof options.replayMaskText === 'function' ? options.replayMaskText : maskReplayText,
            }
          : {}),
        // Never network headers or bodies, whatever the project's settings say.
        recordHeaders: false,
        recordBody: false,
        // Uncompressed, so before_send can scrub element attributes and addresses.
        compress_events: false,
      },
      enable_recording_console_log: false,
      // Pinned off so a PostHog project setting cannot switch them on remotely.
      capture_exceptions: false,
      capture_heatmaps: false,
      capture_dead_clicks: false,
      // Web vitals only when the app asks; network timing never.
      capture_performance: webVitals ? { web_vitals: true, network_timing: false } : false,
      disable_surveys: true,
      disable_conversations: true,
      disable_product_tours: true,
      disable_external_dependency_loading: true,
      // No feature flags: that request skips before_send, so it would carry the landing page's
      // whole address (reset tokens and emails included), in every tier. Not
      // advanced_disable_flags, which also stops the remote config session replay needs.
      advanced_disable_feature_flags: true,
      // Each event goes out on its own, so nothing queued is sent after an objection.
      request_batching: false,
      // Last line of defence: an objection or excluded route drops every event,
      // every URL is reduced, and every event is tagged (opting in or out and
      // reset() clear super properties, so the tag is stamped here rather than relied on).
      before_send: (event) => {
        if (!event || current === 'objected') return null;
        // Replay snapshots leave only for a visitor who accepted recording.
        if (event.event === '$snapshot' && (current !== 'accepted' || !replay)) return null;
        const { $snapshot_data: snapshot, ...rest } = (event.properties ?? {}) as Record<
          string,
          unknown
        >;
        const url = rest['$current_url'];
        if (excludedNow() || (typeof url === 'string' && matchesExcluded(url))) return null;
        const origin = siteOrigin() ?? (typeof url === 'string' ? originOf(url) : null);
        if (eventOnExcludedRoute(rest, excludeRoutes, origin)) return null;
        const allowed = masked(withoutProperties(rest, droppedProperties));
        event.properties = { ...scrubber.scrubProperties(reduceElements(allowed)), app };
        if (snapshot !== undefined) {
          event.properties['$snapshot_data'] = scrubSnapshotData(snapshot, scrubber.scrubUrl, {
            figures: options.replayScrubFigures ?? false,
          });
        }
        if (event.$set) event.$set = scrubber.scrubProperties(masked(event.$set)) as typeof event.$set;
        if (event.$set_once)
          event.$set_once = scrubber.scrubProperties(masked(event.$set_once)) as typeof event.$set_once;
        if (!options.beforeSend) return event;
        try {
          return options.beforeSend(event) ?? null;
        } catch {
          return null; // A failing app rule drops the event rather than sending it unchecked.
        }
      },
    };
  }

  /** With elementDetail 'tag-and-position': elements as tag and position, no text or outside link. */
  function reduceElements(properties: Record<string, unknown>): Record<string, unknown> {
    if (!tagAndPosition) return properties;
    const { $el_text: _text, $external_click_url: _link, ...out } = properties;
    if ('$elements' in out) out['$elements'] = elementsTagAndPosition(out['$elements']);
    if ('$elements_chain' in out) {
      out['$elements_chain'] = elementsChainTagAndPosition(out['$elements_chain']);
    }
    return out;
  }

  /**
   * Loads PostHog once the page has finished loading and the browser is idle, so
   * the library (about 100 KB gzip) never competes with the page's own scripts.
   * Events captured meanwhile are queued.
   */
  function scheduleLoad(): void {
    if (loadScheduled || client || loading) return;
    loadScheduled = true;
    const start = () => {
      loadScheduled = false;
      // Objected, or on an excluded route, before this ran: do not even download the library.
      if (current !== 'objected' && !excludedNow()) void load();
    };
    const delay = options.loadDelayMs;
    const delayed = typeof delay === 'number' && delay > 0;
    const idle = () => {
      if (typeof requestIdleCallback === 'function') {
        requestIdleCallback(start, {
          timeout: delayed ? DELAYED_LOAD_IDLE_TIMEOUT_MS : LOAD_IDLE_TIMEOUT_MS,
        });
      } else setTimeout(start, 0);
    };
    const whenIdle = () => (delayed ? setTimeout(idle, delay) : idle());
    if (typeof document === 'undefined' || document.readyState === 'complete') whenIdle();
    else addEventListener('load', whenIdle, { once: true });
  }

  function load(): Promise<void> {
    if (client || !apiKey()) return Promise.resolve();
    loading ??= loadNow().finally(() => {
      loading = null;
    });
    return loading;
  }

  async function loadNow(): Promise<void> {
    const key = apiKey();
    try {
      const { default: posthog } = await import('posthog-js');
      if (webVitals) {
        // Bundled, as external script loading is off; registers itself with PostHog.
        await import('posthog-js/dist/web-vitals').catch(() => undefined);
      }
      // Objected (or moved to an excluded route) while this loaded: do not even
      // initialise, as init contacts PostHog.
      if (current === 'objected' || excludedNow()) return;
      // Without acceptance, start from a clean browser so no earlier id is picked up.
      if (!isAccepted(current)) clearStoredState();

      posthog.init(key, posthogConfig());
      client = posthog;
      sync(posthog);
      if (identity && isAccepted(current)) posthog.identify(identity.id, identity.properties);
      const pending = queue;
      queue = [];
      for (const [event, properties] of pending) {
        if (leaving) posthog.capture(event, properties, BEACON);
        else posthog.capture(event, properties);
      }
    } catch {
      // Analytics must never break the page.
      queue = [];
    }
  }

  /** Persist from now on, then reset the cookieless state and mint a fresh device id. */
  function optIn(posthog: PostHog): void {
    persisting = true;
    posthog.set_config({ persistence: 'localStorage' });
    posthog.opt_in_capturing({ captureEventName: false });
  }

  /** Moves a loaded PostHog into the tier for the current choice. */
  function sync(posthog: PostHog): void {
    if (isAccepted(current)) {
      if (!posthog.has_opted_in_capturing()) optIn(posthog);
      if (forgetOnLoad) forget(posthog);
      if (replay && current === 'accepted') void startRecording(posthog);
      else posthog.stopSessionRecording();
    } else {
      identity = null;
      posthog.stopSessionRecording();
      if (persisting || posthog.has_opted_in_capturing() || current === 'objected') {
        // Back to cookieless (opting out resets the identity) and memory-only; then
        // drop the stored opt-out flag too, as the anonymous tier keeps nothing in the browser.
        posthog.opt_out_capturing();
        posthog.set_config({ persistence: 'memory' });
        persisting = false;
        clearStoredState();
      }
    }
    forgetOnLoad = false;
    // Opting in or out resets super properties, so tag the app again.
    posthog.register({ app });
  }

  /** Starts masked session replay for a visitor who accepted. */
  async function startRecording(posthog: PostHog): Promise<void> {
    try {
      // Bundled (external script loading is off) and loaded only on Accept.
      await import('posthog-js/dist/posthog-recorder');
    } catch {
      return;
    }
    // The visitor may have changed their mind while the recorder loaded.
    if (current === 'accepted') posthog.startSessionRecording();
  }

  /** Removes the opt-in, distinct id and session state PostHog keeps in the browser. */
  function clearStoredState(): void {
    for (const name of ['localStorage', 'sessionStorage'] as const) {
      try {
        const storage = globalThis[name];
        const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i));
        for (const key of keys) if (key && POSTHOG_STORAGE_KEY.test(key)) storage.removeItem(key);
      } catch {
        // Blocked storage holds nothing to clear.
      }
    }
  }

  function applyConsent(choice: ConsentChoice | null): void {
    current = choice;
    applied = true;
    if (choice === 'objected') {
      queue = [];
      identity = null;
      campaign = null;
      syncStoredCampaign();
      clearStoredState();
      if (client) sync(client);
      return;
    }
    syncStoredCampaign();
    rememberCampaign();
    if (client) sync(client);
    else {
      // The library may load seconds later, or never if the visitor leaves first, so what an
      // earlier Accept stored goes now. While sign-in loads it stays: the Accept may be theirs.
      if (!isAccepted(choice) && viewer.state !== 'pending') clearStoredState();
      scheduleLoad();
    }
    // The signed-in viewer is identified as soon as their own Accept applies.
    if (isAccepted(choice) && viewer.state === 'known' && viewer.userId) {
      if (identity?.id !== viewer.userId) identify(viewer.userId);
    }
  }

  function captureEvent(event: string, properties?: Record<string, unknown>): void {
    if (current === 'objected' || !isConfigured() || excludedNow()) return;
    if (client) client.capture(event, properties);
    else {
      if (queue.length < MAX_QUEUED_EVENTS) queue.push([event, properties]);
      // The load may have been skipped on an excluded route.
      if (applied) scheduleLoad();
    }
  }

  function identify(internalUserId: string, properties?: Record<string, unknown>): boolean {
    const id = internalUserId.trim();
    if (!isAccepted(current) || !id || looksLikeEmail(id) || !isConfigured()) return false;
    // Never identify one account under another person's Accept.
    if (viewer.state === 'pending') return false;
    if (viewer.state === 'known' && viewer.userId !== id) return false;
    const owner = readRecord()?.user;
    if (owner && owner !== id) return false;
    identity = { id, properties };
    forgetOnLoad = false;
    client?.identify(id, properties);
    return true;
  }

  /** Forgets the account PostHog holds, if any. An unidentified device keeps its id. */
  function forget(posthog: PostHog): void {
    if (posthog.get_property('$user_state') !== 'identified') return;
    posthog.reset();
    // PostHog's reset() also drops the stored opt-in, which would leave an accepted visitor
    // uncounted and a later Reject with nothing to undo. The choice outlives the sign-out.
    if (!posthog.has_opted_in_capturing()) optIn(posthog);
    posthog.register({ app });
  }

  function reset(): void {
    identity = null;
    if (!client) {
      // An earlier visit may have left an account behind (a session that ended on its own):
      // it is forgotten as soon as PostHog loads, before anything is sent.
      forgetOnLoad = true;
      return;
    }
    if (isAccepted(current)) forget(client);
  }

  function setViewer(next: Viewer): boolean {
    let userId: string | null = null;
    if (typeof next === 'string') {
      userId = next.trim() || null;
      if (userId && looksLikeEmail(userId)) return false;
    }
    const before = viewer.state === 'known' ? viewer.userId : undefined;
    viewer =
      next === undefined
        ? { state: 'unknown' }
        : next !== null && typeof next === 'object'
          ? { state: 'pending' }
          : { state: 'known', userId };
    if (viewer.state === 'known') {
      const record = readRecord();
      if (record && record.choice !== 'objected' && record.user !== userId) {
        if (claimWhenKnown && record.user === null && userId) {
          const claimed: ConsentRecord = { ...record, user: userId };
          writeRecord(claimed);
          recorded(claimed);
        } else {
          forgetRecord();
        }
      }
      claimWhenKnown = false;
      // One account's identity never carries over to another.
      if (before !== userId) identity = null;
      // The tier moves first, so nobody is identified under someone else's Accept.
      if (applied) applyConsent(readStoredConsent());
      if (userId && identity?.id !== userId) identify(userId);
      else if (!userId) reset();
    }
    globalThis.dispatchEvent?.(
      new CustomEvent(consentEvent, { detail: { consent: readStoredConsent() } }),
    );
    return true;
  }

  async function captureBeforeLeaving(
    event: string,
    properties?: Record<string, unknown>,
    { timeoutMs = DEFAULT_LEAVE_TIMEOUT_MS }: CaptureBeforeLeavingOptions = {},
  ): Promise<boolean> {
    if (!applied || current === 'objected' || !isConfigured() || excludedNow()) return false;
    const send = async (): Promise<boolean> => {
      leaving = true;
      await load();
      // The visitor may have objected, or the page moved, while PostHog loaded.
      if (!client || current === 'objected' || excludedNow()) return false;
      client.capture(event, properties, BEACON);
      return true;
    };
    let timer: ReturnType<typeof setTimeout> | undefined;
    const capped = new Promise<boolean>((resolve) => {
      timer = setTimeout(() => resolve(false), Math.max(0, timeoutMs));
    });
    try {
      return await Promise.race([send().catch(() => false), capped]);
    } finally {
      clearTimeout(timer);
    }
  }

  /** A campaign parameter as it arrives: a utm_ tag or an extra parameter. */
  const isOwnName = (k: string) => (k.startsWith('utm_') && isCampaignTag(k.slice(4))) || extras.has(k);
  /** utm_source travels as ia_source, sref as ia_sref. */
  const toCarryName = (k: string) => carryPrefix + (k.startsWith('utm_') ? k.slice(4) : k);
  /** The campaign parameter a carry parameter stands for, or null. */
  function fromCarryName(k: string): string | null {
    if (!carryPrefix || !k.startsWith(carryPrefix)) return null;
    const rest = k.slice(carryPrefix.length);
    if (isCampaignTag(rest)) return `utm_${rest}`;
    return extras.has(rest) ? rest : null;
  }
  /**
   * The value kept for a parameter, or null: a utm_ value without emails or phone
   * numbers; an extra parameter's value only when its pattern matches it whole.
   */
  function keptValue(name: string, raw: string): string | null {
    const pattern = extras.get(name);
    if (pattern) return raw.length <= MAX_CAMPAIGN_VALUE && pattern.test(raw) ? raw : null;
    return scrubUtmValue(raw).slice(0, MAX_CAMPAIGN_VALUE).trim() || null;
  }

  /** The tags of a URL's query (or its hash route's): its own, and those carried in carry parameters. */
  function tagsOf(url: string): { own: Record<string, string>; carried: Record<string, string> } | null {
    let query = '';
    try {
      const u = new URL(url, 'https://campaign.invalid');
      query = u.search;
      const hashQuery = u.hash.indexOf('?');
      if (hashQuery !== -1) query += `&${u.hash.slice(hashQuery + 1)}`;
    } catch {
      return null;
    }
    const own: Record<string, string> = {};
    const carried: Record<string, string> = {};
    for (const [key, raw] of new URLSearchParams(query)) {
      const ownName = isOwnName(key) ? key : null;
      const name = ownName ?? fromCarryName(key);
      if (!name) continue;
      const value = keptValue(name, raw);
      if (!value) continue;
      if (ownName) own[name] ??= value;
      else carried[name] ??= value;
    }
    return { own, carried };
  }

  /** The tags a URL starts a campaign with: its own, else carried ones. */
  function campaignFrom(url: string): Record<string, string> | null {
    const tags = tagsOf(url);
    if (!tags) return null;
    if (Object.keys(tags.own).length) return tags.own;
    return Object.keys(tags.carried).length ? tags.carried : null;
  }

  /**
   * A page's own well-formed value of a last-touch parameter replaces the
   * remembered one. Carried values never do: they are copies of an older page.
   */
  function refreshLastTouch(url: string): void {
    if (!campaign || !lastTouch.size) return;
    const own = tagsOf(url)?.own ?? {};
    let next: Record<string, string> | null = null;
    for (const name of lastTouch) {
      const value = own[name];
      if (value && campaign[name] !== value) (next ??= { ...campaign })[name] = value;
    }
    if (!next) return;
    campaign = next;
    syncStoredCampaign();
  }

  function readStoredCampaign(): Record<string, string> | null {
    try {
      const raw = globalThis.sessionStorage?.getItem(campaignStorageKey);
      const v: unknown = raw ? JSON.parse(raw) : null;
      if (!isRecordLike(v)) return null;
      const out: Record<string, string> = {};
      for (const [k, x] of Object.entries(v)) {
        const value = typeof x === 'string' && isOwnName(k) ? keptValue(k, x) : null;
        if (value) out[k] = value;
      }
      return Object.keys(out).length ? out : null;
    } catch {
      return null;
    }
  }

  /** Session storage matches the tier: the campaign kept after Accept, removed otherwise. */
  function syncStoredCampaign(): void {
    try {
      const storage = globalThis.sessionStorage;
      if (!storage) return;
      if (!isAccepted(current)) {
        storage.removeItem(campaignStorageKey);
        return;
      }
      campaign ??= readStoredCampaign();
      if (campaign) storage.setItem(campaignStorageKey, JSON.stringify(campaign));
    } catch {
      // Blocked storage: the campaign still holds for this page.
    }
  }

  function rememberCampaign(url?: string): void {
    if (current === 'objected') return;
    const target = url ?? globalThis.location?.href;
    if (!target || isExcludedRoute(target)) return;
    if (isAccepted(current)) campaign ??= readStoredCampaign();
    if (campaign) {
      refreshLastTouch(target);
      return;
    }
    campaign = campaignFrom(target);
    if (campaign) syncStoredCampaign();
  }

  function visitCampaign(): Campaign {
    if (current === 'objected') return {};
    if (isAccepted(current)) campaign ??= readStoredCampaign();
    return { ...campaign };
  }

  function carryCampaign(href: string): string {
    const tags = Object.entries(visitCampaign());
    if (!tags.length || !carryPrefix) return href;
    const relative = href.startsWith('/') && !href.startsWith('//');
    const base = 'https://carry.invalid';
    let url: URL;
    try {
      url = new URL(href, relative ? base : undefined);
    } catch {
      return href;
    }
    if (relative ? url.origin !== base : url.origin !== globalThis.location?.origin) return href;
    if (isExcludedRoute(url.pathname + url.hash)) return href;
    const keys = [...url.searchParams.keys()];
    // A link with its own tags starts a campaign of its own: left alone.
    if (keys.some(isOwnName)) return href;
    const carried = keys.filter((k) => fromCarryName(k) !== null);
    if (carried.length) {
      // Carried tags written earlier (carryCampaignOnLinks rewrites a link once) may hold an
      // older click than the visit's latest: with last-touch parameters, they are rewritten.
      const now = new Map(tags.map(([k, v]) => [toCarryName(k), v]));
      const same = new Set(carried).size === now.size && carried.every((k) => url.searchParams.get(k) === now.get(k));
      if (!lastTouch.size || same) return href;
      for (const k of carried) url.searchParams.delete(k);
    }
    for (const [k, v] of tags) url.searchParams.set(toCarryName(k), v);
    return relative ? url.pathname + url.search + url.hash : url.toString();
  }

  function carryCampaignOnLinks(): () => void {
    const doc = globalThis.document;
    if (!doc?.addEventListener) return () => {};
    const carry = (e: Event) => {
      const target = e.target as { closest?: (s: string) => Element | null } | null;
      const a = typeof target?.closest === 'function' ? target.closest('a[href]') : null;
      const href = a?.getAttribute('href');
      if (!a || !href) return;
      const next = carryCampaign(href);
      if (next !== href) a.setAttribute('href', next);
    };
    doc.addEventListener('click', carry, true);
    doc.addEventListener('auxclick', carry, true);
    return () => {
      doc.removeEventListener('click', carry, true);
      doc.removeEventListener('auxclick', carry, true);
    };
  }

  function routeChanged(): void {
    // Checked first, so excludeSticky sees every route even once PostHog is loaded.
    const excluded = excludedNow();
    rememberCampaign();
    if (applied && !client && current !== 'objected' && !excluded) scheduleLoad();
  }

  return {
    consentStorageKey,
    consentRecordStorageKey,
    consentEvent,
    openSettingsEvent,
    isConfigured,
    readStoredConsent,
    needsConsent,
    consentOptions,
    consentRecord: readRecord,
    saveConsent,
    applyConsent,
    tier: () => tierOf(current),
    captureEvent,
    captureBeforeLeaving,
    capturePageview: () => {
      rememberCampaign();
      captureEvent('$pageview');
    },
    identify,
    reset,
    setViewer,
    routeChanged,
    campaignStorageKey,
    rememberCampaign,
    visitCampaign,
    carryCampaign,
    carryCampaignOnLinks,
    isExcludedRoute,
    posthogConfig,
    scrubUrl: scrubber.scrubUrl,
  };
}
