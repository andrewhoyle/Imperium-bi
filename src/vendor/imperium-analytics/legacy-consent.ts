/**
 * Reading consent an app stored before it used this package (legacyConsent).
 * Browser-safe; no imports beyond the shared consent words.
 */
import { isConsentChoice, type ConsentChoice } from './common';

/** The stored evidence of a choice (re-exported from the package root). */
export interface ConsentRecord {
  readonly choice: ConsentChoice;
  /** The policyVersion it was made under; null when the app sets none. Compared as a string. */
  readonly version: string | null;
  /** ISO time of the choice; '' when none was kept. */
  readonly at: string;
  /** The internal user id signed in when it was made (see setViewer); null when nobody was known. */
  readonly user: string | null;
}

/**
 * Reads a value the app stored itself. Returns the record to use (it is then
 * migrated into the package's format), null to ignore the value (the visitor is
 * asked again), or undefined to leave it to the package's own reading.
 */
export type LegacyConsentReader = (raw: string, key: string) => ConsentRecord | null | undefined;

const isRecordLike = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v);

/** A numeric version reads as its string: 2 and '2' are the same version. */
const versionOf = (v: unknown): string | null | undefined =>
  typeof v === 'string' ? v : typeof v === 'number' && Number.isFinite(v) ? String(v) : v == null ? null : undefined;

/**
 * Checks what an app's legacyConsent returned: a record with a known choice
 * and well-formed fields, or null. A numeric version becomes its string.
 */
export function asConsentRecord(value: unknown): ConsentRecord | null {
  if (!isRecordLike(value) || !isConsentChoice(value['choice'])) return null;
  const version = versionOf(value['version']);
  if (version === undefined) return null;
  const at = value['at'];
  const user = value['user'];
  return {
    choice: value['choice'],
    version,
    at: typeof at === 'string' ? at : '',
    user: typeof user === 'string' && user !== '' ? user : null,
  };
}

export interface JsonConsentRecordOptions {
  /** The field holding the choice. Default 'choice'. */
  choiceField?: string | undefined;
  /** The field holding the policy version (a string or a number). Default 'version'. */
  versionField?: string | undefined;
  /** The field holding the ISO time of the choice. Default 'at'. */
  atField?: string | undefined;
  /** The field holding the internal user id. Default 'user'. */
  userField?: string | undefined;
  /**
   * The app's stored choice words mapped to the package's, e.g.
   * `{ yes: 'accepted', no: 'rejected' }`. Words already the package's
   * (accepted, accepted-without-replay, rejected, objected) need no entry.
   */
  map?: Readonly<Record<string, ConsentChoice>> | undefined;
  /**
   * A bare word stored instead of a JSON record (an app's first build often
   * stored just "accepted"): read as that choice under this version, with no
   * time or user. Unset: a bare word is left to the package's own reading.
   */
  bareWordVersion?: string | null | undefined;
}

/**
 * A ready-made legacyConsent for the common shape: a JSON object holding the
 * choice, a version, the time and the user, and optionally a bare word from an
 * earlier build. BoardJudgement:
 * `jsonConsentRecord({ bareWordVersion: '1' })` with `policyVersion: '2'`.
 * Anything else (not JSON, an unknown choice, a malformed field) reads as null:
 * ignored, and the visitor is asked again.
 */
export function jsonConsentRecord(options: JsonConsentRecordOptions = {}): LegacyConsentReader {
  const choiceField = options.choiceField ?? 'choice';
  const versionField = options.versionField ?? 'version';
  const atField = options.atField ?? 'at';
  const userField = options.userField ?? 'user';
  const map = options.map ?? {};
  const choiceOf = (word: unknown): ConsentChoice | null => {
    if (typeof word !== 'string') return null;
    const mapped = Object.prototype.hasOwnProperty.call(map, word) ? map[word] : word;
    return isConsentChoice(mapped) ? mapped : null;
  };
  return (raw) => {
    const text = raw.trim();
    if (!text.startsWith('{')) {
      if (options.bareWordVersion === undefined) return undefined;
      const choice = choiceOf(text);
      return choice ? { choice, version: options.bareWordVersion, at: '', user: null } : null;
    }
    let v: unknown;
    try {
      v = JSON.parse(text);
    } catch {
      return null;
    }
    if (!isRecordLike(v)) return null;
    const choice = choiceOf(v[choiceField]);
    if (!choice) return null;
    return asConsentRecord({ choice, version: v[versionField], at: v[atField], user: v[userField] });
  };
}
