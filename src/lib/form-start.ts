/**
 * Server-signed form start time. The page asks the server for a token when the form loads
 * (GET /api/contact/start); the post sends it back, and the server works out how long the form
 * was open from its own clock. A browser can't claim it waited: the time is signed.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

/** Faster than this is a script, not a person typing. */
export const MIN_FILL_MS = 1500;
/** Older than this and the visitor is asked to send again (the page fetches a fresh token). */
export const MAX_FORM_AGE_MS = 12 * 60 * 60 * 1000;

/**
 * The signing key: FORM_START_SECRET, or failing that one derived from RESEND_API_KEY (the form can't
 * send without it anyway), so the form keeps working before the owner adds the dedicated secret.
 */
export function startSecret(env: Record<string, string | undefined> = process.env): string | null {
  if (env.FORM_START_SECRET) return env.FORM_START_SECRET;
  if (env.RESEND_API_KEY) return createHmac("sha256", env.RESEND_API_KEY).update("imperium-form-start").digest("hex");
  return null;
}

const mac = (t: string, secret: string) => createHmac("sha256", secret).update(`form-start.${t}`).digest("base64url");

export function signStart(now: number, secret: string): string {
  const t = String(Math.floor(now));
  return `${t}.${mac(t, secret)}`;
}

export type StartCheck = { ok: true; elapsed: number } | { ok: false; reason: "missing" | "bad" | "fast" | "expired" };

export function checkStart(token: unknown, now: number, secret: string): StartCheck {
  if (typeof token !== "string" || !token) return { ok: false, reason: "missing" };
  const m = /^(\d{10,16})\.([A-Za-z0-9_-]{43})$/.exec(token);
  if (!m) return { ok: false, reason: "bad" };
  const want = Buffer.from(mac(m[1], secret));
  const got = Buffer.from(m[2]);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return { ok: false, reason: "bad" };
  const elapsed = now - Number(m[1]);
  if (elapsed < MIN_FILL_MS) return { ok: false, reason: "fast" };
  if (elapsed > MAX_FORM_AGE_MS) return { ok: false, reason: "expired" };
  return { ok: true, elapsed };
}
