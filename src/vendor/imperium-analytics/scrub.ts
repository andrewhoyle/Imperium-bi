/**
 * Scrubbing shared by the browser and server helpers: what may leave in an event.
 *
 * - URLs (absolute, relative, hash routes, wherever they sit in a string) keep
 *   only the query and fragment parameters the app allows, plus `utm_` tags.
 * - Path tokens (`/c/<token>`, `/accept-invitation/<id>`) become placeholders
 *   through the app's `redactPaths` patterns, in URLs, pathnames, referrers and
 *   any other string.
 * - Email addresses become `[email]` anywhere, plain or URL-encoded, in
 *   properties, `$set` and `$set_once`.
 * - `utm_` tags are kept, but their values lose email addresses and phone numbers.
 * - Optionally, captured page text (`$el_text`, element `text`, copied text) and
 *   `$external_click_url`.
 */

/** A template such as '/c/:token', or a pattern and its replacement. */
export type PathRedaction = string | { pattern: RegExp; replacement: string };

export interface ScrubOptions {
  /** Query parameters kept in URLs (utm_ tags are always kept). */
  keepQueryParams?: RegExp | undefined;
  /** Query parameters always dropped, even when keepQueryParams matches them (e.g. campaign carry params). */
  dropQueryParams?: RegExp | undefined;
  /** Path tokens replaced by placeholders, e.g. ['/c/:token', '/accept-invitation/:id']. */
  redactPaths?: readonly PathRedaction[] | undefined;
  /** Drops captured page text: `$el_text`, element `text`, copied or selected text. */
  dropPageText?: boolean | undefined;
}

export interface Scrubber {
  scrubUrl(url: string): string;
  scrubString(value: string): string;
  /** Scrubs every string, object key and array item, however deeply nested. */
  scrubValue(value: unknown): unknown;
  /** scrubValue plus utm_ value cleaning and page-text removal, for event properties and $set. */
  scrubProperties(properties: Record<string, unknown>): Record<string, unknown>;
}

/** Plain or URL-encoded (`%40`) email addresses. */
export const EMAIL = /[A-Z0-9._%+-]+(?:@|%40)[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}/gi;
export const EMAIL_PLACEHOLDER = '[email]';
/**
 * Phone numbers in utm_ values (0.7.5), in two passes:
 *
 * 1. PHONE_STRICT, always redacted, even inside a token (`ref-07700900123`):
 *    a number shaped like a dialled phone number, a leading `0` and 10 or 11
 *    digits in all (UK and most national formats), or a leading `+` or `00` and
 *    10 to 15 digits (E.164). Separators (space . - ( )) between digits allowed.
 * 2. PHONE, any other run of 8+ digits and separators, redacted unless it is part
 *    of a token: glued to a letter or digit, or to a `_` or `-` that is itself
 *    glued to a letter or digit, on either side (`jf-c-123456789`,
 *    `campaign_20261212`, `abc12345678`, `promo-2026-12-12`), or a calendar date
 *    on its own (`2026-12-12`, `20261212`).
 *
 * Campaign ids (`jf-c-<id>`, `<word>_<digits>`) never start with 0 or +, so they
 * are kept; a token holding a number without a leading 0 or + (`ref-7700900123`)
 * is kept too, the accepted trade-off.
 */
const PHONE_STRICT =
  /(?<![\d+])(?:\(?0(?:[\s().-]{0,2}\d){9,10}|(?:\+|00)\s?\(?\d(?:[\s().-]{0,2}\d){9,14})(?!\d)/g;
const PHONE =
  /(?<![A-Za-z0-9])(?<![A-Za-z0-9][_-])\+?\(?\d[\d\s().-]{6,}\d(?![A-Za-z0-9])(?![_-][A-Za-z0-9])/g;
/** A calendar date on its own: kept, as campaigns are often named by date. */
const DATE = /^(?:19|20)\d\d([-./]?)(?:0[1-9]|1[0-2])\1(?:0[1-9]|[12]\d|3[01])$/;
export const PHONE_PLACEHOLDER = '[phone]';
/** Phone numbers replaced by PHONE_PLACEHOLDER, as the rule above says. */
export const redactPhones = (value: string): string =>
  value
    .replace(PHONE_STRICT, PHONE_PLACEHOLDER)
    .replace(PHONE, (m) => (DATE.test(m) ? m : PHONE_PLACEHOLDER));
/**
 * A URL anywhere inside a string (e.g. $elements_chain): absolute, a hash route,
 * or a relative path with a query that follows a quote or `=` (an attribute value).
 */
const EMBEDDED_URL = /https?:\/\/[^\s"'<>]+|#\/[^\s"'<>]*|(?<=["'=])\/[^\s"'<>?#]*[?#][^\s"'<>]*/g;
/** Deeper than this, an object is replaced rather than passed through unscrubbed. */
const MAX_SCRUB_DEPTH = 8;
export const TRUNCATED = '[truncated]';
const UTM = /^utm_[a-z]+$/;

/** A utm_ value without email addresses or phone numbers. */
export const scrubUtmValue = (value: string): string =>
  redactPhones(value.replace(EMAIL, EMAIL_PLACEHOLDER));
/** A utm_ property as PostHog stores it: `utm_source`, `$initial_utm_source`. */
const UTM_PROPERTY = /^(?:\$initial_)?utm_[a-z]+$/;
/** One path segment's value: stops at the next separator or the end of a quoted value. */
const SEGMENT = String.raw`[^/?#\s"'<>\\]+`;
/** Element text inside $elements_chain: `text="…"`. */
const CHAIN_TEXT = /(^|[;:"])text="(?:[^"\\]|\\.)*"/g;
/** Page-text event properties dropped when dropPageText is on (an outside link's address included). */
const TEXT_PROPERTIES = new Set(['$el_text', '$selected_content', '$copied_text', '$external_click_url']);
/** Page-text keys of each `$elements` item. */
const ELEMENT_TEXT_KEYS = new Set(['$el_text', 'text']);

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

interface Redaction {
  pattern: RegExp;
  replace: string | (() => string);
}

/** '/c/:token' -> /\/c\/[^/…]+(?=…)/g, replaced by '/c/:token' itself. */
function compileRedaction(r: PathRedaction): Redaction {
  if (typeof r !== 'string') {
    const flags = r.pattern.flags.includes('g') ? r.pattern.flags : `${r.pattern.flags}g`;
    return { pattern: new RegExp(r.pattern.source, flags), replace: r.replacement };
  }
  if (!r.startsWith('/') || !/\/:[A-Za-z_]\w*/.test(r)) {
    throw new Error(`redactPaths: '${r}' must be a path with a :placeholder, e.g. '/c/:token'`);
  }
  const source = r
    .split('/')
    .map((part) => (part.startsWith(':') ? SEGMENT : escapeRegExp(part)))
    .join('/');
  // The last segment must end there, so '/c/:token' never eats '/c/abc' out of '/c/abcdef/…' halfway.
  return { pattern: new RegExp(`${source}(?=[/?#\\s"'<>\\\\]|$)`, 'g'), replace: () => r };
}

export function createScrubber(options: ScrubOptions = {}): Scrubber {
  const keep = options.keepQueryParams;
  const drop = options.dropQueryParams;
  const redactions = (options.redactPaths ?? []).map(compileRedaction);
  const dropPageText = options.dropPageText ?? false;

  const keepParam = (name: string) =>
    !(drop?.test(name) ?? false) && (UTM.test(name) || (keep?.test(name) ?? false));
  const redactEmails = (value: string) => value.replace(EMAIL, EMAIL_PLACEHOLDER);
  const redactUtmValue = scrubUtmValue;
  const redactPathTokens = (value: string) =>
    redactions.reduce(
      (v, { pattern, replace }) =>
        typeof replace === 'string' ? v.replace(pattern, replace) : v.replace(pattern, replace),
      value,
    );

  /** Keeps only the allowed `name=value` pairs; utm_ values lose emails and phone numbers. */
  function keepAllowedParams(query: string): string {
    return query
      .split('&')
      .filter((pair) => {
        const name = pair.split('=')[0] ?? '';
        try {
          return keepParam(decodeURIComponent(name.replace(/\+/g, ' ')));
        } catch {
          return false;
        }
      })
      .map((pair) => {
        const at = pair.indexOf('=');
        if (at === -1) return pair;
        let value: string;
        try {
          value = decodeURIComponent(pair.slice(at + 1).replace(/\+/g, ' '));
        } catch {
          return pair.slice(0, at + 1);
        }
        const clean = redactUtmValue(value);
        return clean === value ? pair : `${pair.slice(0, at + 1)}${encodeURIComponent(clean)}`;
      })
      .join('&');
  }

  /** Keeps only the allowed parameters of the query in `part` (a path or hash route). */
  function keepAllowedQuery(part: string): string {
    const at = part.indexOf('?');
    if (at === -1) return part;
    const kept = keepAllowedParams(part.slice(at + 1));
    return part.slice(0, at) + (kept ? `?${kept}` : '');
  }

  /**
   * A fragment is a hash route (`#/path?query`), a parameter list (`#access_token=…`,
   * as OAuth and magic links use), or a plain anchor (`#pricing`).
   */
  function scrubFragment(fragment: string): string {
    if (fragment.startsWith('/') || fragment.startsWith('!/')) return keepAllowedQuery(fragment);
    if (fragment.includes('=')) return keepAllowedParams(fragment);
    return fragment;
  }

  function scrubUrl(url: string): string {
    const hashAt = url.indexOf('#');
    const scrubbed =
      hashAt === -1
        ? keepAllowedQuery(url)
        : `${keepAllowedQuery(url.slice(0, hashAt))}#${scrubFragment(url.slice(hashAt + 1))}`;
    return redactEmails(redactPathTokens(scrubbed.endsWith('#') ? scrubbed.slice(0, -1) : scrubbed));
  }

  function scrubString(value: string): string {
    if (value.startsWith('/')) return scrubUrl(value);
    return redactEmails(redactPathTokens(value.replace(EMBEDDED_URL, (match) => scrubUrl(match))));
  }

  function scrubValue(value: unknown, depth = 0): unknown {
    if (typeof value === 'string') return scrubString(value);
    if (value === null || typeof value !== 'object') return value;
    // Never pass a deep object through unread: it could hold anything.
    if (depth >= MAX_SCRUB_DEPTH) return TRUNCATED;
    if (Array.isArray(value)) return value.map((item) => scrubValue(item, depth + 1));
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      out[scrubString(key)] = scrubValue(item, depth + 1);
    }
    return out;
  }

  function withoutKeys(item: unknown, keys: Set<string>): unknown {
    if (item === null || typeof item !== 'object' || Array.isArray(item)) return item;
    return Object.fromEntries(Object.entries(item).filter(([k]) => !keys.has(k)));
  }

  function scrubProperties(properties: Record<string, unknown>): Record<string, unknown> {
    let input = properties;
    if (dropPageText) {
      input = {};
      for (const [key, value] of Object.entries(properties)) {
        if (TEXT_PROPERTIES.has(key)) continue;
        if (key === '$elements' && Array.isArray(value)) {
          input[key] = value.map((el) => withoutKeys(el, ELEMENT_TEXT_KEYS));
        } else if (key === '$elements_chain' && typeof value === 'string') {
          input[key] = value.replace(CHAIN_TEXT, '$1');
        } else input[key] = value;
      }
    }
    const out = scrubValue(input) as Record<string, unknown>;
    for (const [key, value] of Object.entries(out)) {
      if (UTM_PROPERTY.test(key) && typeof value === 'string') out[key] = redactUtmValue(value);
    }
    return out;
  }

  return { scrubUrl, scrubString, scrubValue: (v) => scrubValue(v), scrubProperties };
}
