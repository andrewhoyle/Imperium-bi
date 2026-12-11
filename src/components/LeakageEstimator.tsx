"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ChevronRight } from "lucide-react";
import { cn } from "@/src/lib/cn";
import { track, visitCampaign } from "@/src/lib/analytics";
import { withCampaign } from "@/src/lib/attribution";
import {
  activeLeaks, base, benefit, defaultShares, formatInput, formatK, inputDefs, leaks, PACKS, presets,
  parseFigure, shareOrderProblem, size, steps, totals,
  type Case, type InputDef, type InputId, type Inputs, type Kind, type LeakDef, type LeakId, type Pack, type ShareCases, type ShareId, type Shares,
} from "@/src/lib/leakage";
import { decodeEstimate, encodeEstimate } from "@/src/lib/leakage-share";

const CASES = ["Cautious", "Likely", "Best"] as const;
const GROUPS = { P: "Profit", C: "Cash", T: "Time" } as const;
const days = (v: number) => `${v.toLocaleString("en-GB", { maximumFractionDigits: 1 })} days`;
const amount = (l: LeakDef, v: number) => (l.group === "T" ? days(v) : formatK(v));
const ring = "focus:outline-none focus-visible:ring-2 focus-visible:ring-brand";
const btn = cn("min-h-9 rounded-lg border border-faint/60 px-3 text-xs font-semibold text-ink hover:border-brand", ring);
/** The AIStrategise scorecard, which reads an estimate from the fragment and keeps it only if the visitor ticks a box. */
const SCORECARD = "https://app.aistrategise.com/scorecard?src=imperium-leakage";

/** A text box that keeps the last valid figure and says when what's typed isn't one. */
function Figure({ id, label, kind, value, onChange }: { id: string; label: string; kind: Kind; value: number | null | undefined; onChange: (v: number | null) => string | null | void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const parsed = draft === null ? null : parseFigure(draft, kind);
  const message = draft !== null && parsed === undefined ? "Check this figure" : problem;
  const bad = message !== null;
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs leading-tight text-muted">{label}</label>
        <input
          id={id}
          inputMode={kind === "money" ? "text" : "decimal"}
          autoComplete="off"
          value={draft ?? formatInput(value, kind)}
          aria-invalid={bad}
          aria-describedby={bad ? `${id}-e` : undefined}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            setDraft(e.target.value);
            const v = parseFigure(e.target.value, kind);
            setProblem(v === undefined ? null : (onChange(v) ?? null));
          }}
          onBlur={() => {
            setDraft(null);
            setProblem(null);
          }}
          className={cn("h-8 w-24 shrink-0 rounded-md border bg-bg px-2 text-right text-base tabular-nums text-ink sm:text-sm", ring, bad ? "border-warn-fg" : "border-faint/60")}
        />
      </div>
      {bad && <p id={`${id}-e`} className="text-right text-xs text-warn-fg">{message}</p>}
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
            <span className={cn("flex items-center gap-1 text-left text-xs sm:text-sm", r.total ? "font-bold text-ink" : "text-muted")}>
              {r.label}
              {r.leak && <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-brand-fg" />}
            </span>
            <span aria-hidden="true" className="relative block h-4">
              {r.value !== null && (
                <span
                  className={cn("absolute inset-y-0 min-w-[2px] rounded-[3px]", r.total ? "bg-ink" : r.value < 0 ? "bg-[#d08a3c]" : "bg-[#12988a]")}
                  style={{ left: `${(spans[i].lo / max) * 100}%`, width: `${((spans[i].hi - spans[i].lo) / max) * 100}%` }}
                />
              )}
            </span>
            <span className={cn("text-right text-xs tabular-nums sm:text-sm", r.value === null ? "text-faint" : "font-semibold text-ink")}>
              {r.value === null ? "Not available" : formatK(r.value)}
            </span>
          </>
        );
        const grid = "grid w-full grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_5.2rem] items-center gap-2 rounded-md px-1 py-1 sm:grid-cols-[11.5rem_minmax(0,1fr)_6.5rem]";
        return (
          <li key={r.key} className={r.total ? "mt-1 border-t border-faint/60 pt-1" : undefined}>
            {r.leak ? (
              <button type="button" className={cn(grid, "hover:bg-ink/5", ring)} data-leak={r.leak} onClick={() => onOpen(r.leak!)}>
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
  const [tab, setTab] = useState<Pack>("core");
  const [packs, setPacks] = useState<Pack[]>(["core"]);
  const [example, setExample] = useState<string | null>(null);
  const [sel, setCase] = useState<Case>(1);
  const [open, setOpen] = useState<LeakId | null>(null);
  const [version, setVersion] = useState(0); // remounts the boxes when figures are replaced
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const tracked = useRef(false);
  // A link to an estimate (#est=...) opens it; the fragment never reaches a server.
  useEffect(() => {
    const e = decodeEstimate(window.location.hash);
    if (!e) return;
    setInputs(e.inputs);
    setShares(e.shares);
    setPacks(e.packs);
    setTab("core");
    setCase(e.sel);
    setVersion((n) => n + 1);
    track("leakage_link_opened");
  }, []);
  // After drilling in or out, take keyboard and screen to the heading of what opened.
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "nearest" });
  }, [open]);

  const all = ([0, 1, 2] as Case[]).map((c) => totals(inputs, shares, c, packs));
  const t = all[sel];
  const list = activeLeaks(packs);
  const started = Object.values(inputs).some((v) => v != null);
  const leak = open ? leaks.find((l) => l.id === open)! : null;

  const set = (id: InputId, v: number | null) => {
    if (!tracked.current && v != null) {
      tracked.current = true;
      track("leakage_started");
    }
    setInputs((d) => ({ ...d, [id]: v }));
  };
  const replace = (d: Inputs, ex: string | null, p?: Pack[]) => {
    if (ex) track("leakage_example_loaded", { preset: ex });
    setInputs(d);
    setShares(defaultShares);
    setExample(ex);
    if (p) {
      setPacks(p);
      setTab("core");
    }
    setOpen(null);
    setVersion((n) => n + 1);
  };
  const toggle = (p: Pack) => {
    const on = !packs.includes(p);
    track("leakage_pack", { pack: p, on });
    setPacks((old) => (on ? [...old, p] : old.filter((x) => x !== p)));
    setTab(on ? p : "core");
    if (!on) setOpen((o) => (o && leaks.find((l) => l.id === o)!.pack === p ? null : o));
  };
  const go = (id: LeakId | null) => {
    if (id) track("leakage_leak_opened", { leak: id });
    moved.current = true;
    setOpen(id);
  };
  const range = (k: "benefit" | "P" | "C" | "T", f: (v: number) => string) =>
    all[0][k] === null || all[2][k] === null ? "" : `${f(all[0][k]!).replace(" days", "")} to ${f(all[2][k]!)}`;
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
      <div className="mx-auto w-full px-5 sm:px-8 lg:px-12 2xl:px-20 py-3">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">
          Leakage <span className="text-gradient">estimator</span>
        </h1>
        <p className="mt-1 text-sm text-muted">
          Where profit, cash and time may be leaking. <strong className="text-ink">All amounts in GBP, k = thousands.</strong> Your figures stay in your browser unless you choose to email yourself the estimate.
        </p>

        <div className="mt-3 grid gap-4 lg:grid-cols-[19.5rem_minmax(0,1fr)]">
          <div className="rounded-2xl border border-line bg-bg-soft p-4">
            <div className="flex flex-wrap gap-2" data-no-print role="group" aria-label="Start from an example">
              {presets.map((x) => (
                <button key={x.id} type="button" className={btn} aria-pressed={example === x.id} onClick={() => replace(x.inputs, x.id, x.packs)}>
                  {x.label}
                </button>
              ))}
              <button type="button" className={btn} onClick={() => replace({}, null, ["core"])}>Clear</button>
            </div>
            <div className="mt-2 flex flex-wrap gap-2" data-no-print role="group" aria-label="Leaks for your kind of business">
              {PACKS.map((x) => (
                <button key={x.id} type="button" className={cn(btn, packs.includes(x.id) && "border-brand bg-brand text-dark")} aria-pressed={packs.includes(x.id)} onClick={() => toggle(x.id)}>
                  {x.label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">
              {example ? "Example loaded: started from invented figures." : "Your estimates. Type 60m, 60,000k or 60,000,000."}
            </p>
            {packs.length > 1 && (
              <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Figures to show">
                {(["core", ...PACKS.map((x) => x.id).filter((x) => packs.includes(x))] as Pack[]).map((x) => (
                  <button key={x} type="button" aria-pressed={tab === x} className={cn(btn, tab === x && "border-ink bg-ink text-bg")} onClick={() => setTab(x)}>
                    {x === "core" ? "Every business" : PACKS.find((y) => y.id === x)!.label}
                  </button>
                ))}
              </div>
            )}
            <div className="mt-2 flex flex-col gap-1">{boxes(inputDefs.filter((d) => d.pack === (packs.includes(tab) ? tab : "core")))}</div>
          </div>

          <div className="min-w-0">
            <dl className="grid grid-cols-2 gap-2 xl:grid-cols-4" data-tiles aria-live="polite">
              {tiles.map((x) => (
                <div key={x.k} className={cn("rounded-xl border p-3", "main" in x ? "border-brand bg-[#0d4f49]" : "border-line bg-bg-soft")}>
                  <dt className="text-xs text-muted">{x.name}</dt>
                  <dd className="mt-0.5 font-display text-xl font-bold text-ink">{t[x.k] === null ? "Not available" : x.f(t[x.k]!)}</dd>
                  <dd className="text-xs text-muted">{range(x.k, x.f) || "Add figures to see it"}</dd>
                </div>
              ))}
            </dl>

            {t.benefit !== null && <NextSteps all={all} inputs={inputs} shares={shares} packs={packs} sel={sel} />}

            <div className="mt-3 rounded-2xl border border-line bg-bg-soft px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 ref={heading} tabIndex={-1} className="mr-auto scroll-mt-32 font-display text-base font-bold text-ink focus:outline-none">
                  {leak ? leak.name : "Annual benefit"}
                </h2>
                {leak && (
                  <button type="button" className={cn(btn, "inline-flex items-center gap-1")} onClick={() => go(null)}>
                    <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" /> All leaks
                  </button>
                )}
                <div role="group" aria-label="Case" className="flex gap-2">
                  {CASES.map((c, i) => (
                    <button
                      key={c}
                      type="button"
                      aria-pressed={sel === i}
                      className={cn(btn, sel === i && "border-brand bg-brand text-dark")}
                      onClick={() => {
                        setCase(i as Case);
                        track("leakage_case", { case: c.toLowerCase() });
                      }}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              {leak && !lowest ? (
                <p className="mt-3 text-sm text-muted">
                  Not available yet. Add: {[...missingInputs, ...leak.shares.filter((x) => shares[x.id][sel] == null).map((x) => `${x.label}, %`)].join(", ")}.
                </p>
              ) : (
                <Waterfall rows={rows} onOpen={go} />
              )}

              {leak ? (
                <div className="mt-3 grid gap-3 border-t border-line pt-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold text-muted">Assumptions, {CASES[sel].toLowerCase()} case. Change them to suit you.</p>
                    <div className="mt-2 flex flex-col gap-1">
                      {leak.shares.map((s) => (
                        <Figure
                          key={`${s.id}-${sel}-${version}`}
                          id={`s-${s.id}`}
                          label={`${s.label}, %`}
                          kind="pct"
                          value={shares[s.id][sel]}
                          onChange={(v) => {
                            const next = [...shares[s.id as ShareId]] as ShareCases;
                            next[sel] = v;
                            const problem = shareOrderProblem(next);
                            if (problem) return problem;
                            setShares((old) => ({ ...old, [s.id]: next }));
                            return null;
                          }}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="text-sm text-muted">
                    <p>
                      <strong className="text-ink">{GROUPS[leak.group]}: </strong>
                      {base(leak.id, inputs) === null || size(leak.id, inputs, shares, sel) === null
                        ? "not available"
                        : `${amount(leak, size(leak.id, inputs, shares, sel)!)} of ${amount(leak, base(leak.id, inputs)!)}`}
                      {leak.group === "C" ? ". The cash is released once; its funding cost counts each year." : leak.group === "T" ? " a year." : "."}
                    </p>
                    <p className="mt-2"><strong className="text-ink">Do: </strong>{leak.action}</p>
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-xs text-muted">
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

type Totals = ReturnType<typeof totals>;

/**
 * What to do with the estimate: check it on a call, keep it as a link or a PDF, or have it emailed. Only
 * the email sends anything, and only the headline figures and the names of the biggest leaks.
 */
function NextSteps({ all, inputs, shares, packs, sel }: { all: Totals[]; inputs: Inputs; shares: Shares; packs: Pack[]; sel: Case }) {
  const [copied, setCopied] = useState(false);
  const [mail, setMail] = useState<"closed" | "open" | "sending" | "sent" | "error">("closed");
  const [error, setError] = useState("");
  const opened = useRef(Date.now());
  const likely = all[1].benefit;
  const top = activeLeaks(packs)
    .map((l) => ({ id: l.id, v: benefit(l.id, inputs, shares, 1) }))
    .filter((x): x is { id: LeakId; v: number } => x.v !== null && x.v > 0)
    .sort((a, b) => b.v - a.v)
    .slice(0, 3)
    .map((x) => x.id);

  const link = () => {
    const url = `${window.location.origin}${window.location.pathname}#${encodeEstimate({ inputs, shares, packs, sel })}`;
    window.history.replaceState(null, "", url);
    void navigator.clipboard?.writeText(url).then(() => setCopied(true), () => setCopied(false));
    track("leakage_link_copied");
  };

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.checkValidity()) return form.reportValidity();
    const data = new FormData(form);
    setMail("sending");
    const pick = (k: "benefit" | "P" | "C" | "T") => all.map((x) => x[k]);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "leakage",
          name: data.get("name"),
          email: data.get("email"),
          website: data.get("website"),
          elapsed: Date.now() - opened.current,
          campaign: visitCampaign(),
          estimate: { benefit: pick("benefit"), P: pick("P"), C: pick("C"), T: pick("T"), top, packs },
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) throw new Error(json.error || "Could not send it. Please try again.");
      setMail("sent");
      track("leakage_emailed");
    } catch (err) {
      setError((err as Error).message);
      setMail("error");
    }
  }

  const field = cn("h-9 w-full rounded-md border border-faint/60 bg-bg px-2 text-base text-ink sm:text-sm", ring);
  return (
    <div className="mt-3 rounded-2xl border border-brand/60 bg-bg-soft px-4 py-3" data-no-print>
      <div className="flex flex-wrap items-center gap-3">
        <p className="mr-auto text-sm text-muted">
          {likely === null ? "Check these figures against your records." : <>A likely <strong className="text-ink">{formatK(likely)}</strong> a year. Check it against your records with us.</>}
        </p>
        <Link
          href="/contact?topic=Leakage%20review"
          onClick={() => track("leakage_cta", { to: "review" })}
          className={cn("inline-flex min-h-9 items-center gap-1 rounded-lg bg-brand px-3 text-xs font-semibold text-dark hover:opacity-90", ring)}
        >
          Book a leakage review <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
        </Link>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className={btn} onClick={() => setMail(mail === "closed" ? "open" : "closed")} aria-expanded={mail !== "closed"}>
          Email me this estimate
        </button>
        <button type="button" className={btn} onClick={link}>{copied ? "Link copied" : "Copy a link to it"}</button>
        <button type="button" className={btn} onClick={() => { track("leakage_printed"); window.print(); }}>Print or save as PDF</button>
        <a
          href={SCORECARD}
          onClick={(e) => {
            // Built on click so the link carries the figures as they are now, in the fragment only,
            // and the visit's campaign tags (utm_*, sref) beside src.
            e.currentTarget.href = withCampaign(`${SCORECARD}#${encodeEstimate({ inputs, shares, packs, sel })}`);
            track("leakage_cta", { to: "scorecard" });
          }}
          className={cn(btn, "inline-flex items-center gap-1")}
        >
          Take it to the AI scorecard <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
        </a>
      </div>
      <p className="mt-2 text-xs text-muted">
        The free AIStrategise scorecard shows where AI could help. Your figures go with the link but stay in your browser: AIStrategise sees them only if you choose to add them to your scorecard.
      </p>
      {mail === "sent" ? (
        <p className="mt-2 text-sm text-muted" role="status">Sent. Check your inbox; we may reply once about it.</p>
      ) : mail !== "closed" ? (
        <form onSubmit={send} noValidate className="mt-2 grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
          <div>
            <label htmlFor="lk-name" className="text-xs text-muted">Your name</label>
            <input id="lk-name" name="name" required autoComplete="name" className={field} />
          </div>
          <div>
            <label htmlFor="lk-email" className="text-xs text-muted">Email address</label>
            <input id="lk-email" name="email" type="email" required autoComplete="email" className={field} />
          </div>
          <button type="submit" disabled={mail === "sending"} className={cn(btn, "h-9 border-brand")}>{mail === "sending" ? "Sending" : "Send"}</button>
          <p className="text-xs text-muted sm:col-span-3">
            We send the headline figures and the names of your biggest leaks, never the figures you typed. We keep your name, email and those figures to reply, as our privacy notice says.
          </p>
          {mail === "error" && <p className="text-xs text-warn-fg sm:col-span-3" role="alert">{error}</p>}
        </form>
      ) : null}
    </div>
  );
}
