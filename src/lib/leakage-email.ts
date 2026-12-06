/**
 * The emailed estimate. Built on the server from numbers and leak ids only, so nothing a visitor types
 * except their name reaches the message.
 */
import { formatK, leaks, PACKS, type LeakId, type Pack } from "./leakage";

export type EmailedEstimate = {
  benefit: (number | null)[];
  P: (number | null)[];
  C: (number | null)[];
  T: (number | null)[];
  top: LeakId[];
  packs: Pack[];
};

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= 1e12;
const triple = (v: unknown): (number | null)[] | null =>
  Array.isArray(v) && v.length === 3 && v.every((x) => x === null || num(x)) ? (v as (number | null)[]) : null;

/** The estimate in a request body, or null when it isn't a well-formed one. */
export function readEmailedEstimate(v: unknown): EmailedEstimate | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const [benefit, P, C, T] = [triple(o.benefit), triple(o.P), triple(o.C), triple(o.T)];
  if (!benefit || !P || !C || !T || benefit[1] === null) return null;
  const ids = new Set(leaks.map((l) => l.id as string));
  const top = Array.isArray(o.top) ? (o.top.filter((x) => typeof x === "string" && ids.has(x)).slice(0, 3) as LeakId[]) : [];
  const packs: Pack[] = ["core", ...PACKS.map((x) => x.id).filter((x) => Array.isArray(o.packs) && o.packs.includes(x))];
  return { benefit, P, C, T, top, packs };
}

const range = (v: (number | null)[], f: (n: number) => string) =>
  v[1] === null ? "not available" : `${f(v[1])} likely${v[0] !== null && v[2] !== null ? ` (${f(v[0])} to ${f(v[2])})` : ""}`;
const days = (n: number) => `${Math.round(n).toLocaleString("en-GB")} days`;

/** The lines of the estimate, in house style: GBP once, thousands with a k. */
export function estimateLines(e: EmailedEstimate): string[] {
  const names = e.top.map((id) => leaks.find((l) => l.id === id)!.name);
  return [
    "All amounts in GBP, k = thousands.",
    `Annual benefit: ${range(e.benefit, formatK)}`,
    `Profit leak a year: ${range(e.P, formatK)}`,
    `Cash to release, once: ${range(e.C, formatK)}`,
    `Time freed a year: ${range(e.T, days)}`,
    names.length ? `Biggest leaks: ${names.join(", ")}` : "",
    e.packs.length > 1 ? `Included: ${PACKS.filter((x) => e.packs.includes(x.id)).map((x) => x.label).join(", ")}.` : "",
  ].filter(Boolean);
}
