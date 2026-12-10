"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { ChevronDown, Menu, X } from "lucide-react";
import { navSections } from "@/src/content/site";
import { buttonClass } from "@/src/components/ui";
import { cn } from "@/src/lib/cn";

function Wordmark() {
  return (
    <span className="font-display text-lg font-extrabold uppercase tracking-[0.14em] text-white sm:text-xl">
      Imperium <span className="text-brand">BI</span>
    </span>
  );
}

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const wrap = useRef<HTMLDivElement>(null);
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  // Close on a new page, a click outside the menu, or Escape.
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/80 backdrop-blur">
      <div ref={wrap} className="relative mx-auto flex w-full items-center justify-between px-5 sm:px-8 lg:px-12 2xl:px-20 py-4">
        <Link href="/" aria-label="Imperium BI home" className="flex items-center gap-2.5">
          <Image src="/logo.png" alt="" width={94} height={64} loading="eager" className="h-14 w-auto sm:h-16" />
          <Wordmark />
        </Link>

        <div className="flex items-center gap-4">
          <button
            type="button"
            aria-expanded={open}
            aria-controls="site-menu"
            onClick={() => setOpen((o) => !o)}
            className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 font-display text-xs uppercase tracking-[0.14em] text-white hover:text-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/50"
          >
            <span className="lg:hidden">{open ? <X className="h-6 w-6" aria-hidden /> : <Menu className="h-6 w-6" aria-hidden />}</span>
            <span className="sr-only lg:not-sr-only">Menu</span>
            <ChevronDown className={cn("hidden h-4 w-4 transition-transform lg:block", open && "rotate-180")} aria-hidden />
          </button>
          <Link href="/contact" className={cn(buttonClass("primary"), "hidden sm:inline-flex")}>
            Book a call
          </Link>
        </div>

        <nav
          id="site-menu"
          aria-label="Site"
          className={cn(
            "absolute inset-x-0 top-full border-b border-line bg-bg lg:left-auto lg:right-12 2xl:right-20 lg:mt-2 lg:w-[44rem] lg:rounded-xl lg:border lg:shadow-2xl",
            open ? "block" : "hidden",
          )}
        >
          <div className="grid gap-6 px-5 py-5 sm:grid-cols-2 sm:px-8 lg:grid-cols-4 lg:p-6">
            {navSections.map((s) => (
              <div key={s.title}>
                <p className="font-display text-[0.65rem] uppercase tracking-[0.18em] text-brand">{s.title}</p>
                <ul className="mt-2 space-y-1">
                  {s.links.map((l) => (
                    <li key={l.href}>
                      <Link
                        href={l.href}
                        onClick={() => setOpen(false)}
                        aria-current={isActive(l.href) ? "page" : undefined}
                        className={cn("block rounded-lg px-2 py-1.5 transition-colors", isActive(l.href) ? "bg-bg-soft text-white" : "text-muted hover:bg-bg-soft hover:text-accent")}
                      >
                        <span className="block text-sm">{l.label}</span>
                        {l.about && <span className="block text-xs text-muted">{l.about}</span>}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="border-t border-line px-5 py-3 sm:hidden">
            <Link href="/contact" onClick={() => setOpen(false)} className={cn(buttonClass("primary"), "w-full")}>
              Book a call
            </Link>
          </div>
        </nav>
      </div>
    </header>
  );
}
