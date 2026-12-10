import { Check, FileBarChart, Link2, PenLine, Workflow } from "lucide-react";
import { cn } from "@/src/lib/cn";

/**
 * The hero illustration: a month-end close that runs itself, as the site describes the work.
 * Each task is picked up, checked, and either posted or left for a person to sign off, and
 * every step joins the audit trail. It is an illustration (labelled as one) with no figures,
 * so it claims nothing the site doesn't already say. Pure CSS (globals.css, "ActionFlow"):
 * it pauses with the Pause button and stands still for reduced motion. The hero is always a
 * navy band, so the colours are the dark ones.
 */
const rows: { task: string; outcome: string; tone: "ok" | "wait"; icon: typeof Check }[] = [
  { task: "Bank reconciliations", outcome: "Matched · exceptions listed", tone: "ok", icon: Check },
  { task: "Accruals and prepayments", outcome: "Journals posted", tone: "ok", icon: Check },
  {
    task: "Board pack and commentary",
    outcome: "Drafted · waiting for you",
    tone: "wait",
    icon: PenLine,
  },
];

const toneClass = {
  ok: "bg-brand/15 text-brand-fg ring-brand/30",
  wait: "bg-sky-500/10 text-sky-300 ring-sky-500/25",
};

export function CloseFlow({ className }: { className?: string }) {
  return (
    <figure
      className={cn(
        "relative w-full max-w-xl rounded-3xl border border-line bg-surface/80 p-5 shadow-[0_30px_80px_-40px_rgba(24,217,192,0.45)] backdrop-blur-md sm:p-6",
        className,
      )}
    >
      <div
        className="pointer-events-none absolute inset-x-6 top-0 h-px overflow-hidden"
        aria-hidden="true"
      >
        <div className="flow-scan h-px w-full bg-gradient-to-r from-transparent via-brand to-transparent" />
      </div>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand/15 text-brand-fg">
            <Workflow className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-semibold text-ink">Month-end, running itself</p>
            <p className="text-xs text-faint">Automated close, checked at every step</p>
          </div>
        </div>
        <span className="flex items-center gap-1.5 text-xs font-medium text-brand-fg">
          <span className="relative flex h-2 w-2" aria-hidden="true">
            <span className="pulse-dot absolute inline-flex h-full w-full rounded-full bg-brand" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-brand" />
          </span>
          Running
        </span>
      </div>

      <ul className="mt-5 space-y-2.5" aria-hidden="true">
        {rows.map((r, i) => {
          const Icon = r.icon;
          const delay = { animationDelay: `${i * 0.9}s` };
          return (
            <li
              key={r.task}
              className="flow-row flex flex-col gap-2 rounded-2xl border border-line bg-bg px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              style={delay}
            >
              <span className="flex items-center gap-2 text-sm font-medium text-ink">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-faint/60" />
                {r.task}
              </span>
              <span className="relative inline-flex h-7 w-full items-center sm:w-auto sm:min-w-[15rem] sm:justify-end">
                <span
                  className="flow-checking absolute inline-flex items-center gap-1.5 rounded-full bg-bg-soft px-2.5 py-1 text-xs font-medium text-faint ring-1 ring-line sm:right-0"
                  style={delay}
                >
                  <FileBarChart className="h-3.5 w-3.5" /> Checking…
                </span>
                <span
                  className={cn(
                    "flow-result absolute inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 sm:right-0",
                    toneClass[r.tone],
                  )}
                  style={delay}
                >
                  <Icon className="h-3.5 w-3.5" /> {r.outcome}
                </span>
              </span>
            </li>
          );
        })}
      </ul>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4">
        <span className="text-xs font-medium text-muted">Every step in the audit trail</span>
        <span className="flex items-center gap-1" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((n) => (
            <span key={n} className="flex items-center gap-1">
              {n > 0 && <Link2 className="h-3 w-3 text-faint/70" />}
              <span
                className="chain-link h-4 w-6 rounded-md border border-brand/40 bg-brand/15"
                style={{ animationDelay: `${n * 0.35}s` }}
              />
            </span>
          ))}
        </span>
      </div>
      <figcaption className="sr-only">
        An illustration of a month-end close that runs itself: bank reconciliations are matched with
        exceptions listed, accruals and prepayments are posted, the board pack is drafted and waits
        for a person to sign it off, and every step joins the audit trail.
      </figcaption>
      <p className="mt-3 text-[11px] text-faint">Illustration</p>
    </figure>
  );
}
