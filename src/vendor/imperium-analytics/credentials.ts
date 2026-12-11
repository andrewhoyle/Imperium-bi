/**
 * Optional masking of credentials (`maskCredentials`), and removal of named
 * properties (`dropProperties`), shared by the browser and server helpers and
 * mirrored by the Python helper (imperium_analytics.server). Patterns from Agent
 * Shield's observability scrubbing; fixtures/vectors.json holds both in step.
 */

/** Property names that hold a credential or a payload: their values are masked whole. */
export const SENSITIVE_KEY =
  /(authorization|cookie|secret|password|passwd|token|api[-_]?key|private[-_]?key|signature|dsn|x-shield|session|credential|payload|prompt)/i;

/** Values that look like a credential, wherever they sit in a string. */
export const SENSITIVE_VALUE =
  /(as_(?:live|test)_[A-Za-z0-9_-]{8,}|sk-ant-[A-Za-z0-9_-]{8,}|sk_(?:live|test)_[A-Za-z0-9]{8,}|re_[A-Za-z0-9]{16,}|Bearer\s+[A-Za-z0-9._-]{12,}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}|postgres(?:ql)?:\/\/[^\s"']+|rediss?:\/\/[^\s"']+|phx_[A-Za-z0-9]{16,})/g;

export const CREDENTIAL_MASK = '[scrubbed]';
const MAX_DEPTH = 12;

/** Masks credential-looking values, and the values of credential-named keys, at any depth. */
export function maskCredentials(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) return CREDENTIAL_MASK;
  if (typeof value === 'string') return value.replace(SENSITIVE_VALUE, CREDENTIAL_MASK);
  if (Array.isArray(value)) return value.map((item) => maskCredentials(item, depth + 1));
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      out[key] = SENSITIVE_KEY.test(key) ? CREDENTIAL_MASK : maskCredentials(item, depth + 1);
    }
    return out;
  }
  return value;
}

/** The properties without the named top-level keys. */
export function withoutProperties(
  properties: Record<string, unknown>,
  names: ReadonlySet<string>,
): Record<string, unknown> {
  if (names.size === 0) return properties;
  return Object.fromEntries(Object.entries(properties).filter(([key]) => !names.has(key)));
}
