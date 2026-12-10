"use client";

import { Pause, Play } from "lucide-react";
import { useSyncExternalStore } from "react";
import { MOTION_KEY } from "@/src/lib/theme";
import { cn } from "@/src/lib/cn";

/*
 * One switch for everything that moves on the site (WCAG 2.2.2: anything that moves for more
 * than 5 seconds needs a pause control). It sets data-motion on <html>, globals.css pauses every
 * animation under it, and the choice is remembered on later pages and visits.
 */
function subscribe(cb: () => void) {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
  return () => mo.disconnect();
}
const isPaused = () => document.documentElement.dataset.motion === "paused";

export function MotionToggle({ className }: { className?: string }) {
  const paused = useSyncExternalStore(subscribe, isPaused, () => false);
  return (
    <button
      type="button"
      aria-pressed={paused}
      onClick={() => {
        const next = !paused;
        if (next) document.documentElement.dataset.motion = "paused";
        else delete document.documentElement.dataset.motion;
        try {
          localStorage.setItem(MOTION_KEY, next ? "paused" : "on");
        } catch {
          // Private browsing: the choice lasts for this page only.
        }
      }}
      className={cn(
        "motion-toggle absolute bottom-3 right-3 z-30 inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface/80 px-3 py-1.5 text-xs font-medium text-muted backdrop-blur hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-fg",
        className,
      )}
    >
      {paused ? (
        <Play className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <Pause className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      {paused ? "Play animation" : "Pause animation"}
    </button>
  );
}
