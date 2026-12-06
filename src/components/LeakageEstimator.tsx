"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { cn } from "@/src/lib/cn";
import {
  activeLeaks, base, benefit, defaultShares, exampleInputs, formatInput, formatK, inputDefs, leaks,
  parseFigure, size, steps, totals,
  type Case, type InputDef, type InputId, type Inputs, type Kind, type LeakDef, type LeakId, type ShareId, type Shares,
} from "@/src/lib/leakage";

const CASES = ["Cautious", "Likely", "Best"] as const;
const GROUPS = { P: "Profit", C: "Cash", T: "Time" } as const;
const days = (v: number) => `${v.toLocaleString("en-GB", { maximumFractionDigits: 1 })} days`;
const amount = (l: LeakDef, v: number) => (l.group === "T" ? days(v) : formatK(v));
const ring = "focus:outline-none focus-visible:ring-2 focus-visible:ring-brand";
const btn = cn("min-h-9 rounded-lg border border-slate-600 px-3 text-xs font-semibold text-white hover:border-brand", ring);

/** A text box that keeps the last valid figure and says when what's typed isn't one. */
function Figure({ id, label, kind, value, onChange }: { id: string; label: string; kind: Kind; value: number | null | undefined; onChange: (v: number | null) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const bad = draft !== null && parseFigure(draft, kind) === undefined;
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs leading-tight text-muted">{label}</label>
        <input
          id={id}
          inputMode="text"
          autoComplete="off"
          value={draft ?? formatInput(value, kind)}
          aria-invalid={bad}
          aria-describedby={bad ? `${id}-e` : undefined}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            setDraft(e.target.value);
            const v = parseFigure(e.target.value, kind);
            if (v !== undefined) onChange(v);
          }}
          onBlur={() => setDraft(null)}
          className={cn("h-8 w-24 shrink-0 rounded-md border bg-bg px-2 text-right text-base tabular-nums text-white sm:text-sm", ring, bad ? "border-amber-400" : "border-slate-600")}
        />
      </div>
      {bad && <p id={`${id}-e`} role="alert" className="text-right text-xs text-amber-300">Check this figure</p>}
    </div>
  );
}

type Row = { key: string; label: string; value: number | null; leak?: LeakId; total?: boolean };

/** Horizontal waterfall: each bar starts where the last one ended. */
function Waterfall({ rows, onOpen }: { rows: Row[]; onOpen: (id: LeakId) => void }) {
  const spans = rows.map((r, i) => {
    const v = r.value ?? 0;
    const from = r.total ? 0 : rows.slice(0, i).reduce((a, x) => a + (x.value ?? 0), 0);
    return { lo: Math.min(from, from + v), hi: Math.max(from, from + v) };
  });
  const max = Math.max(1e-9, ...spans.map((s) => s.hi));
  return (
    <ol className="mt-2">
      {rows.map((r, i) => {
        const inner = (
          <>
            <span className={cn("flex items-center gap-1 text-left text-xs sm:text-sm", r.total ? "font-bold text-white" : "text-muted")}>
              {r.label}
              {r.leak && <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-brand" />}
            </span>
            <span aria-hidden="true" className="relative block h-4">
              {r.value !== null && (
                <span
                  className={cn("absolute inset-y-0 min-w-[2px] rounded-[3px]", r.total ? "bg-white" : r.value < 0 ? "bg-[#d08a3c]" : "bg-[#12988a]")}
                  style={{ left: `${(spans[i].lo / max) * 100}%`, width: `${((spans[i].hi - spans[i].lo) / max) * 100}%` }}
                />
              )}
            </span>
            <span className={cn("text-right text-xs tabular-nums sm:text-sm", r.value === null ? "text-slate-400" : "font-semibold text-white")}>
              {r.value === null ? "Not available" : formatK(r.value)}
            </span>
          </>
        );
        const grid = "grid w-full grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_5.2rem] items-center gap-2 rounded-md px-1 py-1 sm:grid-cols-[11.5rem_minmax(0,1fr)_6.5rem]";
        return (
          <li key={r.key} className={r.total ? "mt-1 border-t border-slate-600 pt-1" : undefined}>
            {r.leak ? (
              <button type="button" className={cn(grid, "hover:bg-white/5", ring)} data-leak={r.leak} onClick={() => onOpen(r.leak!)}>
                {inner}
              </button>
            ) : (
              <div className={grid}>{inner}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function LeakageEstimator() {
  const [inputs, setInputs] = useState<Inputs>({});
  const [shares, setShares] = useState<Shares>(defaultShares);
  const [tab, setTab] = useState<"general" | "construction">("general");
  const [construction, setConstruction] = useState(false);
  const [example, setExample] = useState(false);
  const [sel, setCase] = useState<Case>(1);
  const [open, setOpen] = useState<LeakId | null>(null);
  const [version, setVersion] = useState(0); // remounts the boxes when figures are replaced
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  // After drilling in or out, take keyboard and screen to the heading of what opened.
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "nearest" });
  }, [open]);

  const all = ([0, 1, 2] as Case[]).map((c) => totals(inputs, shares, c, construction));
  const t = all[sel];
  const list = activeLeaks(construction);
  const started = Object.values(inputs).some((v) => v != null);
  const leak = open ? leaks.find((l) => l.id === open)! : null;

  const set = (id: InputId, v: number | null) => setInputs((d) => ({ ...d, [id]: v }));
  const replace = (d: Inputs, ex: boolean) => {
    setInputs(d);
    setShares(defaultShares);
    setExample(ex);
    setOpen(null);
    setVersion((n) => n + 1);
  };
  const toggle = () => {
    setConstruction(!construction);
    setTab(construction ? "general" : "construction");
    setOpen((o) => (o && leaks.find((l) => l.id === o)!.construction ? null : o));
  };
  const go = (id: LeakId | null) => {
    moved.current = true;
    setOpen(id);
  };
  const range = (k: "benefit" | "P" | "C" | "T", f: (v: number) => string) =>
    all[0][k] === null ? "" : `${f(all[0][k]!).replace(" days", "")} to ${f(all[2][k]!)}`;
  const whole = (v: number) => `${Math.round(v).toLocaleString("en-GB")} days`;

  const tiles = [
    { name: "Annual benefit", k: "benefit", f: formatK, main: true },
    { name: "Profit leak a year", k: "P", f: formatK },
    { name: "Cash to release, once", k: "C", f: formatK },
    { name: "Time freed a year", k: "T", f: whole },
  ] as const;

  const lowest = leak ? steps(leak.id, inputs, shares, sel) : null;
  const rows: Row[] = leak
    ? [...(lowest ?? []).map((s) => ({ key: s.label, label: s.label, value: s.value })), { key: "total", label: "Annual benefit", value: benefit(leak.id, inputs, shares, sel), total: true }]
    : [...list.map((l) => ({ key: l.id, label: l.name, value: benefit(l.id, inputs, shares, sel), leak: l.id })), { key: "total", label: "Annual benefit", value: t.benefit, total: true }];

  const boxes = (defs: InputDef[]) =>
    defs.map((d) => <Figure key={`${d.id}-${version}`} id={`f-${d.id}`} label={d.label} kind={d.kind} value={inputs[d.id]} onChange={(v) => set(d.id, v)} />);
  const missingInputs = leak
    ? [...leak.needs, ...(leak.group === "C" ? (["fund"] as const) : leak.group === "T" ? (["day", "cash"] as const) : [])]
        .filter((k) => inputs[k] == null)
        .map((k) => inputDefs.find((d) => d.id === k)!.label)
    : [];

  return (
    // ph-no-capture: the visitor's figures never reach analytics or a session recording.
    <section className="ph-no-capture bg-deep" data-ph-block>
      <div className="mx-auto w-full max-w-6xl px-5 py-3 sm:px-8">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-white">
          Leakage <span className="text-gradient">estimator</span>
        </h1>
        <p className="mt-1 text-sm text-slate-300">
          Where profit, cash and time may be leaking. <strong className="text-white">All amounts in GBP, k = thousands.</strong> Your figures stay in your browser and are not sent or saved.
        </p>

        <div className="mt-3 grid gap-4 lg:grid-cols-[19.5rem_minmax(0,1fr)]">
          <div className="rounded-2xl border border-slate-700 bg-bg-soft p-4">
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btn} onClick={() => replace(exampleInputs, true)}>Show an example</button>
              <button type="button" className={btn} onClick={() => replace({}, false)}>Clear</button>
              <button type="button" className={cn(btn, construction && "border-brand bg-brand text-dark")} aria-pressed={construction} onClick={toggle}>Construction</button>
            </div>
            <p className="mt-2 text-xs text-slate-300">
              {example ? "Example loaded: started from invented figures." : "Your estimates. Type 60m, 60,000k or 60,000,000."}
            </p>
            {construction && (
              <div className="mt-2 flex gap-2" role="group" aria-label="Figures to show">
                {(["general", "construction"] as const).map((x) => (
                  <button key={x} type="button" aria-pressed={tab === x} className={cn(btn, tab === x && "border-white bg-white text-dark")} onClick={() => setTab(x)}>
                    {x === "general" ? "General figures" : "Construction figures"}
                  </button>
                ))}
              </div>
            )}
            <div className="mt-2 flex flex-col gap-1">{boxes(inputDefs.filter((d) => Boolean(d.construction) === (construction && tab === "construction")))}</div>
          </div>

          <div className="min-w-0">
            <dl className="grid grid-cols-2 gap-2 xl:grid-cols-4" data-tiles>
              {tiles.map((x) => (
                <div key={x.k} className={cn("rounded-xl border p-3", "main" in x ? "border-brand bg-[#0d4f49]" : "border-slate-700 bg-bg-soft")}>
                  <dt className="text-xs text-slate-200">{x.name}</dt>
                  <dd className="mt-0.5 font-display text-xl font-bold text-white">{t[x.k] === null ? "Not available" : x.f(t[x.k]!)}</dd>
                  <dd className="text-xs text-slate-300">{range(x.k, x.f) || "Add figures to see it"}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-3 rounded-2xl border border-slate-700 bg-bg-soft px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 ref={heading} tabIndex={-1} className="mr-auto scroll-mt-32 font-display text-base font-bold text-white focus:outline-none">
                  {leak ? leak.name : "Annual benefit"}
                </h2>
                {leak && (
                  <button type="button" className={cn(btn, "inline-flex items-center gap-1")} onClick={() => go(null)}>
                    <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" /> All leaks
                  </button>
                )}
                {CASES.map((c, i) => (
                  <button key={c} type="button" aria-pressed={sel === i} className={cn(btn, sel === i && "border-brand bg-brand text-dark")} onClick={() => setCase(i as Case)}>
                    {c}
                  </button>
                ))}
              </div>

              {leak && !lowest ? (
                <p className="mt-3 text-sm text-muted">Not available yet. Add: {missingInputs.join(", ")}.</p>
              ) : (
                <Waterfall rows={rows} onOpen={go} />
              )}

              {leak ? (
                <div className="mt-3 grid gap-3 border-t border-slate-700 pt-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-300">Assumptions, {CASES[sel].toLowerCase()} case. Change them to suit you.</p>
                    <div className="mt-2 flex flex-col gap-1">
                      {leak.shares.map((s) => (
                        <Figure
                          key={`${s.id}-${sel}-${version}`}
                          id={`s-${s.id}`}
                          label={`${s.label}, %`}
                          kind="pct"
                          value={shares[s.id][sel]}
                          onChange={(v) => {
                            if (v === null) return;
                            setShares((old) => {
                              const next = [...old[s.id as ShareId]] as [number, number, number];
                              next[sel] = v;
                              return { ...old, [s.id]: next };
                            });
                          }}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="text-sm text-muted">
                    <p>
                      <strong className="text-white">{GROUPS[leak.group]}: </strong>
                      {base(leak.id, inputs) === null ? "not available" : `${amount(leak, size(leak.id, inputs, shares, sel)!)} of ${amount(leak, base(leak.id, inputs)!)}`}
                      {leak.group === "C" ? ". The cash is released once; its funding cost counts each year." : leak.group === "T" ? " a year." : "."}
                    </p>
                    <p className="mt-2"><strong className="text-white">Do: </strong>{leak.action}</p>
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-xs text-slate-300">
                  {started && t.missing.length > 0 && <>Not in the benefit yet: {t.missing.join(", ")}. </>}
                  Every leak opens to its lowest level. Cash is shown separately: only its funding cost counts. An estimate, so check it before relying on it.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
