"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { cn } from "@/src/lib/cn";

import { THEME_KEY, type Theme } from "@/src/lib/theme";

function read(): Theme {
  return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
}

const listeners = new Set<() => void>();
function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function apply(next: Theme) {
  const root = document.documentElement;
  // Swap every colour at once rather than letting each transition run.
  root.classList.add("theme-switching");
  if (next === "light") root.setAttribute("data-theme", "light");
  else root.removeAttribute("data-theme");
  const meta = document.querySelector('meta[name="theme-color"]');
  meta?.setAttribute("content", next === "dark" ? "#080b11" : "#ffffff");
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    /* private mode: the choice lasts for this page only */
  }
  requestAnimationFrame(() =>
    requestAnimationFrame(() => root.classList.remove("theme-switching")),
  );
  listeners.forEach((l) => l());
}

/** The light/dark switch in the header. Every colour follows it at once. */
export function ThemeToggle({ className }: { className?: string }) {
  // The server renders the dark state (the house style); the real one is read after hydration.
  const theme = useSyncExternalStore(subscribe, read, () => "dark" as Theme);
  const dark = theme === "dark";
  return (
    <button
      type="button"
      onClick={() => apply(dark ? "light" : "dark")}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Light mode" : "Dark mode"}
      className={cn(
        "relative inline-flex h-10 w-10 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-line text-ink transition-colors hover:border-brand/60 hover:text-brand-fg focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/50",
        className,
      )}
    >
      <Sun
        aria-hidden="true"
        className={cn(
          "absolute h-[18px] w-[18px] transition-all duration-300",
          dark ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-50 opacity-0",
        )}
      />
      <Moon
        aria-hidden="true"
        className={cn(
          "absolute h-[18px] w-[18px] transition-all duration-300",
          dark ? "rotate-90 scale-50 opacity-0" : "rotate-0 scale-100 opacity-100",
        )}
      />
    </button>
  );
}
