"use client";

import * as React from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { cn } from "@/src/lib/cn";

export type TabItem = {
  /** Also the URL hash that opens it, e.g. /approach#discover. */
  id: string;
  label: string;
  /** Optional small text before the label, such as "01". */
  kicker?: string;
  content: React.ReactNode;
};

/*
 * The open tab follows the URL hash, so a tab can be linked to (/pricing#automations), the back
 * button works, and an old link to something inside a tab (/approach#equip-train) opens that tab.
 * Every panel is in the HTML, so search engines and find-in-page see all of it; print shows all.
 */
// Next.js links change the hash with history.pushState, which fires no "hashchange", so the
// history methods are wrapped once to announce it. Tabs' own clicks don't count as navigation.
let selecting = false;
let patched = false;
function patchHistory() {
  if (patched) return;
  patched = true;
  for (const name of ["pushState", "replaceState"] as const) {
    const original = window.history[name].bind(window.history);
    window.history[name] = (...args: Parameters<History["pushState"]>) => {
      original(...args);
      const nav = !selecting;
      queueMicrotask(() => {
        window.dispatchEvent(new Event("tabs:change"));
        if (nav) window.dispatchEvent(new Event("tabs:nav"));
      });
    };
  }
}
function subscribe(cb: () => void) {
  patchHistory();
  window.addEventListener("hashchange", cb);
  window.addEventListener("tabs:change", cb);
  return () => {
    window.removeEventListener("hashchange", cb);
    window.removeEventListener("tabs:change", cb);
  };
}
const readHash = () => decodeURIComponent(window.location.hash.slice(1));
const serverHash = () => "";

function resolve(hash: string, ids: string[], group: string): string {
  if (!hash) return ids[0];
  if (ids.includes(hash)) return hash;
  if (typeof document !== "undefined") {
    const panel = document.getElementById(hash)?.closest<HTMLElement>(`[data-tabs="${group}"]`);
    const id = panel?.dataset.tab;
    if (id && ids.includes(id)) return id;
  }
  return ids[0];
}

export function Tabs({
  tabs,
  label,
  layout = "top",
  className,
  sticky = true,
}: {
  tabs: TabItem[];
  /** What the set of tabs is about, for screen readers. */
  label: string;
  /** "top": a row of tabs above the panel. "side": a list on the left on wide screens. */
  layout?: "top" | "side";
  className?: string;
  sticky?: boolean;
}) {
  const group = React.useId().replace(/:/g, "");
  const ids = tabs.map((t) => t.id);
  const hash = React.useSyncExternalStore(subscribe, readHash, serverHash);
  const active = resolve(hash, ids, group);
  const index = Math.max(0, ids.indexOf(active));
  const listRef = React.useRef<HTMLDivElement>(null);
  const rootRef = React.useRef<HTMLDivElement>(null);

  const idKey = ids.join("|");
  const inGroup = React.useCallback(
    (h: string) =>
      idKey.split("|").includes(h) ||
      !!document.getElementById(h)?.closest(`[data-tabs="${group}"]`),
    [idKey, group],
  );
  const bringIntoView = React.useCallback((smooth: boolean) => {
    const top = rootRef.current?.getBoundingClientRect().top ?? 0;
    if (top < 0 || top > window.innerHeight * 0.6) {
      rootRef.current?.scrollIntoView({ block: "start", behavior: smooth ? "smooth" : "auto" });
    }
  }, []);

  // A link that opens one of these tabs brings the tabs into view (e.g. "Watch the demo").
  React.useEffect(() => {
    const onHash = () => {
      const h = readHash();
      if (h && inGroup(h)) bringIntoView(false);
    };
    onHash();
    window.addEventListener("hashchange", onHash);
    window.addEventListener("tabs:nav", onHash);
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("tabs:nav", onHash);
    };
  }, [inGroup, bringIntoView]);

  // The highlight slides to the open tab, and the open tab stays visible in a row that
  // scrolls sideways on phones. Styles are set directly, so there is no extra render.
  const pillRef = React.useRef<HTMLSpanElement>(null);
  React.useLayoutEffect(() => {
    const list = listRef.current;
    const pill = pillRef.current;
    const place = () => {
      const el = list?.querySelector<HTMLElement>(`[aria-selected="true"]`);
      if (!list || !pill || !el) return;
      pill.style.width = `${el.offsetWidth}px`;
      pill.style.height = `${el.offsetHeight}px`;
      pill.style.transform = `translate3d(${el.offsetLeft}px, ${el.offsetTop}px, 0)`;
      list.dataset.ready = "";
    };
    place();
    const el = list?.querySelector<HTMLElement>(`[aria-selected="true"]`);
    if (list && el) {
      const l = el.offsetLeft - list.scrollLeft;
      if (l < 0 || l + el.offsetWidth > list.clientWidth) {
        list.scrollTo({ left: el.offsetLeft - 16, behavior: "smooth" });
      }
    }
    const ro = new ResizeObserver(place);
    if (list) ro.observe(list);
    return () => ro.disconnect();
  }, [active]);

  const select = (id: string, focus = false) => {
    const url = `${window.location.pathname}${window.location.search}#${encodeURIComponent(id)}`;
    selecting = true;
    window.history.replaceState(window.history.state, "", url);
    selecting = false;
    window.dispatchEvent(new Event("tabs:change"));
    if (focus) document.getElementById(`${group}-tab-${id}`)?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const keys: Record<string, number> = {
      ArrowRight: index + 1,
      ArrowDown: index + 1,
      ArrowLeft: index - 1,
      ArrowUp: index - 1,
      Home: 0,
      End: ids.length - 1,
    };
    if (!(e.key in keys)) return;
    e.preventDefault();
    const next = (keys[e.key] + ids.length) % ids.length;
    select(ids[next], true);
  };

  const side = layout === "side";
  const prev = tabs[index - 1];
  const next = tabs[index + 1];

  return (
    <div
      ref={rootRef}
      className={cn(
        "scroll-mt-20",
        side &&
          "lg:grid lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-12 2xl:grid-cols-[20rem_minmax(0,1fr)]",
        className,
      )}
    >
      <div
        className={cn(
          "z-30 -mx-5 px-5 sm:-mx-8 sm:px-8 lg:mx-0 lg:px-0",
          sticky &&
            "sticky top-16 bg-bg/85 py-3 backdrop-blur-xl lg:bg-transparent lg:backdrop-blur-none",
          side && "lg:self-start lg:py-0",
          side && sticky && "lg:top-24",
        )}
      >
        <div
          ref={listRef}
          role="tablist"
          aria-label={label}
          aria-orientation={side ? "vertical" : "horizontal"}
          onKeyDown={onKeyDown}
          className={cn(
            "tabs-list no-scrollbar relative flex gap-1 overflow-x-auto rounded-2xl border border-line bg-surface/80 p-1 shadow-[0_10px_30px_-24px_rgba(8,11,17,0.35)] backdrop-blur",
            side ? "lg:flex-col lg:overflow-visible" : "w-fit max-w-full",
          )}
        >
          <span ref={pillRef} className="tab-pill" aria-hidden="true" />
          {tabs.map((t) => {
            const on = t.id === active;
            return (
              <button
                key={t.id}
                id={`${group}-tab-${t.id}`}
                type="button"
                role="tab"
                aria-selected={on}
                aria-controls={`${group}-panel-${t.id}`}
                tabIndex={on ? 0 : -1}
                onClick={() => select(t.id)}
                className={cn(
                  "tab-btn relative z-[1] flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/50",
                  side && "lg:whitespace-normal lg:text-left",
                  on ? "text-dark" : "text-muted hover:bg-bg-soft hover:text-ink",
                )}
              >
                {t.kicker && (
                  <span
                    className={cn(
                      "relative text-xs tabular-nums",
                      on ? "text-dark/70" : "text-brand-fg",
                    )}
                  >
                    {t.kicker}
                  </span>
                )}
                <span className="relative">{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className={cn(side ? "mt-6 lg:mt-0" : "mt-8")}>
        {tabs.map((t) => {
          const on = t.id === active;
          return (
            <div
              key={t.id}
              id={`${group}-panel-${t.id}`}
              role="tabpanel"
              aria-labelledby={`${group}-tab-${t.id}`}
              tabIndex={0}
              hidden={!on}
              data-tabs={group}
              data-tab={t.id}
              className={cn("tab-panel focus:outline-none", on && "tab-panel-in")}
            >
              {t.content}
            </div>
          );
        })}
        {(prev || next) && (
          <div className="tabs-pager mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
            {prev ? (
              <button
                type="button"
                onClick={() => {
                  select(prev.id);
                  bringIntoView(true);
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-muted hover:bg-bg-soft hover:text-ink"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {prev.label}
              </button>
            ) : (
              <span />
            )}
            {next && (
              <button
                type="button"
                onClick={() => {
                  select(next.id);
                  bringIntoView(true);
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-ink hover:border-brand/60"
              >
                Next: {next.label} <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
