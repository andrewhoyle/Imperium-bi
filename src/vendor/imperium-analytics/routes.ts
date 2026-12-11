/**
 * Excluded-route matching (excludeRoutes): which paths a URL routes by, whether
 * one matches a rule, and whether an event's properties point at an excluded
 * route. Browser-safe, no imports.
 */

/** A path prefix ('/admin' matches '/admin' and '/admin/…') or a pattern tested against each path. */
export type RouteRule = string | RegExp;

/** The paths a URL routes by: its pathname, plus its hash route if it has one. */
export function routePaths(urlOrPath: string): string[] {
  let path = urlOrPath;
  let hash = '';
  try {
    if (/^[a-z][a-z\d+.-]*:/i.test(urlOrPath)) {
      const u = new URL(urlOrPath);
      path = u.pathname;
      hash = u.hash;
    } else {
      const at = urlOrPath.indexOf('#');
      if (at !== -1) {
        path = urlOrPath.slice(0, at);
        hash = urlOrPath.slice(at);
      }
    }
  } catch {
    return [urlOrPath];
  }
  const paths = [path.split('?')[0] || '/'];
  const route = /^#!?(\/[^?]*)/.exec(hash);
  if (route?.[1]) paths.push(route[1]);
  return paths;
}

export function matchesRoute(path: string, rule: RouteRule): boolean {
  if (typeof rule !== 'string') {
    // A stateless copy, so a /g or /y pattern can't alternate between calls.
    const pattern = rule.global || rule.sticky ? new RegExp(rule.source, rule.flags.replace(/[gy]/g, '')) : rule;
    return pattern.test(path);
  }
  const base = rule.length > 1 && rule.endsWith('/') ? rule.slice(0, -1) : rule;
  return path === base || path.startsWith(base === '/' ? '/' : `${base}/`);
}

/** True when a URL or path routes through any of the rules. */
export function onExcludedRoute(urlOrPath: string, rules: readonly RouteRule[]): boolean {
  if (rules.length === 0) return false;
  return routePaths(urlOrPath).some((path) => rules.some((rule) => matchesRoute(path, rule)));
}

/**
 * The origin of a URL, or null for a path, a non-URL such as PostHog's
 * '$direct', or anything that doesn't parse.
 */
export function originOf(url: string): string | null {
  if (!/^[a-z][a-z\d+.-]*:\/\//i.test(url)) return null;
  try {
    const origin = new URL(url).origin;
    return origin === 'null' ? null : origin;
  } catch {
    return null;
  }
}

/** Properties that hold a path or URL of this site, matched as they are. */
export const ROUTE_PROPERTIES = ['$pathname', '$prev_pageview_pathname', '$prev_pageview_url'] as const;
/** Properties that hold where the visitor came from, matched only when on this site's origin. */
export const REFERRER_PROPERTIES = ['$referrer', '$initial_referrer', '$session_entry_referrer'] as const;

/**
 * True when an event's properties point at an excluded route: its pathname, the
 * previous page view, or a same-origin referrer. `origin` is the site's own
 * (location.origin, or the event's $current_url when there is no location); a
 * referrer on another site, or with no origin to compare, never matches.
 */
export function eventOnExcludedRoute(
  properties: Readonly<Record<string, unknown>>,
  rules: readonly RouteRule[],
  origin: string | null,
): boolean {
  if (rules.length === 0) return false;
  for (const name of ROUTE_PROPERTIES) {
    const value = properties[name];
    if (typeof value !== 'string' || value === '') continue;
    // A full URL on another site is not one of this site's routes.
    const at = originOf(value);
    if (at !== null && origin !== null && at !== origin) continue;
    if (onExcludedRoute(value, rules)) return true;
  }
  if (origin === null) return false;
  for (const name of REFERRER_PROPERTIES) {
    const value = properties[name];
    if (typeof value === 'string' && originOf(value) === origin && onExcludedRoute(value, rules)) return true;
  }
  return false;
}
