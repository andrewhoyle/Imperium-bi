/** Shared by the browser library and the server helper. */

/** The shared PostHog project's ingestion host (EU). */
export const SHARED_HOST = 'https://eu.i.posthog.com';

/** PostHog's EU cloud hosts: what `euOnly` allows. */
export const EU_HOSTS: readonly string[] = ['https://eu.i.posthog.com', 'https://eu.posthog.com'];

/** The host guard's options, shared by the browser and server helpers. */
export interface HostGuardOptions {
  /** Only send to PostHog's EU cloud (EU_HOSTS): any other configured host is ignored. */
  euOnly?: boolean | undefined;
  /** Only send to these origins (overrides euOnly). Any other configured host is ignored. */
  allowedHosts?: readonly string[] | undefined;
}

const warned = new Set<string>();

/**
 * The host to send to. Without a guard, the configured one (or SHARED_HOST). With
 * euOnly or allowedHosts, a configured host outside the list is ignored with a
 * console warning, and SHARED_HOST (or the list's first entry) is used instead.
 */
export function guardHost(configured: string | undefined, guard: HostGuardOptions): string {
  const origin = (configured ?? '').trim().replace(/\/+$/, '');
  const allowed = guard.allowedHosts?.length
    ? guard.allowedHosts.map((h) => h.trim().replace(/\/+$/, ''))
    : guard.euOnly
      ? EU_HOSTS
      : null;
  if (!allowed) return origin || SHARED_HOST;
  const fallback = allowed.includes(SHARED_HOST) ? SHARED_HOST : (allowed[0] ?? SHARED_HOST);
  if (!origin) return fallback;
  if (allowed.includes(origin)) return origin;
  if (!warned.has(origin)) {
    warned.add(origin);
    globalThis.console?.warn?.(
      `@imperium/analytics: ignoring analytics host ${origin}, which is not one of ${allowed.join(', ')}; sending to ${fallback}`,
    );
  }
  return fallback;
}

/**
 * The visitor's choice.
 * - 'accepted': identified analytics with device storage, plus masked session replay if the app turns it on.
 * - 'accepted-without-replay': the same, never recorded (offered only when the app has replay on).
 * - 'rejected': anonymous, cookieless counting only (also the tier before a choice).
 * - 'objected' ("Don't count my visits"): nothing is sent at all.
 */
export type ConsentChoice = 'accepted' | 'accepted-without-replay' | 'rejected' | 'objected';

/** What each choice means for analytics. */
export type ConsentTier = 'identified' | 'anonymous' | 'none';

export const CONSENT_CHOICES: readonly ConsentChoice[] = [
  'accepted',
  'accepted-without-replay',
  'rejected',
  'objected',
];

export const isConsentChoice = (value: unknown): value is ConsentChoice =>
  typeof value === 'string' && (CONSENT_CHOICES as readonly string[]).includes(value);

/** True for both Accept choices: the only ones that allow identify(), device storage and replay. */
export const isAccepted = (
  choice: ConsentChoice | null | undefined,
): choice is 'accepted' | 'accepted-without-replay' =>
  choice === 'accepted' || choice === 'accepted-without-replay';

/** Undecided (null) and Reject are anonymous; Accept is identified; an objection sends nothing. */
export function tierOf(choice: ConsentChoice | null | undefined): ConsentTier {
  if (isAccepted(choice)) return 'identified';
  return choice === 'objected' ? 'none' : 'anonymous';
}

/** Looks like an email address: never acceptable as a distinct id. */
export const looksLikeEmail = (value: string) => /[^\s@]+@[^\s@]+\.[^\s@]+/.test(value);
