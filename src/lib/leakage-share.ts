/**
 * An estimate in the address bar's fragment (#est=...), so a link carries it to another browser or a
 * product without the figures ever reaching a server: browsers don't send the fragment.
 */
import { defaultShares, inputDefs, PACKS, type Case, type InputId, type Inputs, type Pack, type ShareCases, type ShareId, type Shares } from "./leakage";

export type Estimate = { inputs: Inputs; shares: Shares; packs: Pack[]; sel: Case };

const INPUT_IDS = new Set<string>(inputDefs.map((d) => d.id));
const SHARE_IDS = new Set<string>(Object.keys(defaultShares));
const ok = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1e12;
const okShare = (v: unknown): v is number | null => v === null || (ok(v) && v <= 100);

const toB64 = (s: string) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64 = (s: string) =>
  new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));

/** The fragment for an estimate: only typed figures and the shares changed from the start. */
export function encodeEstimate(e: Estimate): string {
  const i = Object.fromEntries(Object.entries(e.inputs).filter(([, v]) => v != null));
  const s = Object.fromEntries(
    (Object.entries(e.shares) as [ShareId, ShareCases][]).filter(
      ([k, v]) => JSON.stringify(v) !== JSON.stringify(defaultShares[k]),
    ),
  );
  return `est=${toB64(JSON.stringify({ v: 1, i, s, p: e.packs.filter((x) => x !== "core"), k: e.sel }))}`;
}

/** The estimate in a fragment, or null when there is none or it isn't one this page wrote. */
export function decodeEstimate(hash: string): Estimate | null {
  const m = /(?:^#?|&)est=([A-Za-z0-9_-]{1,4000})(?:&|$)/.exec(hash);
  if (!m) return null;
  try {
    const o = JSON.parse(fromB64(m[1]));
    if (o?.v !== 1) return null;
    const inputs: Inputs = {};
    for (const [k, v] of Object.entries(o.i ?? {})) if (INPUT_IDS.has(k) && ok(v)) inputs[k as InputId] = v;
    const shares: Shares = { ...defaultShares };
    for (const [k, v] of Object.entries(o.s ?? {}))
      if (SHARE_IDS.has(k) && Array.isArray(v) && v.length === 3 && v.every(okShare))
        shares[k as ShareId] = v as ShareCases;
    const sel: Case = o.k === 0 || o.k === 2 ? o.k : 1;
    // Links from before packs carried c: 1 for construction.
    const named = Array.isArray(o.p) ? o.p : o.c === 1 ? ["construction"] : [];
    const packs: Pack[] = ["core", ...PACKS.map((x) => x.id).filter((x) => named.includes(x))];
    return { inputs, shares, packs, sel };
  } catch {
    return null;
  }
}
