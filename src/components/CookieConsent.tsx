"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  CONSENT_STORAGE_KEY,
  OPEN_COOKIE_SETTINGS_EVENT,
  consentOptions,
  ownConsent,
  isAnalyticsConfigured,
  needsConsent,
  saveConsent,
  type ConsentChoice,
} from "@/src/lib/analytics";
import { buttonClass } from "@/src/components/ui";

const CURRENT_CHOICE: Record<ConsentChoice, string> = {
  accepted:
    "You accepted: we count your visits, remember this device and may record your session, fully masked.",
  "accepted-without-replay":
    "You accepted without recording: we count your visits and remember this device, but never record your session.",
  rejected: "You rejected: we count your visits anonymously, without cookies.",
  objected: "You chose not to be counted: no analytics run on your visits.",
};

/**
 * Asks visitors who have not decided (AnalyticsProvider applies the stored
 * choice). Undecided and rejected visitors are counted anonymously without
 * cookies; accepting adds device storage; "Don't count my visits" stops all
 * counting. A browser sending Global Privacy Control is treated as "Don't count
 * my visits" and not asked, though Cookie settings still opens the banner. With
 * no PostHog key configured the banner never shows.
 *
 * On a first visit it's a short box, so it doesn't hide the page on a phone: one
 * sentence, Reject and Accept, and "More" for the full text and every choice.
 * Opened from "Cookie settings" it shows everything at once.
 */
export function CookieConsent() {
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<ConsentChoice | null>(null);
  const [showAll, setShowAll] = useState(false);
  const boxRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  /** Focus moves to the banner only when the visitor asked for it, not on first load. */
  const reopened = useRef(false);
  /** Where focus was when the banner was reopened, so it can go back there. */
  const returnFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isAnalyticsConfigured()) return;
    setChoice(ownConsent());
    if (needsConsent()) setOpen(true);

    const onOpen = () => {
      reopened.current = true;
      returnFocus.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setChoice(ownConsent());
      setShowAll(true);
      setOpen(true);
    };
    // A choice made in another tab (AnalyticsProvider applies it).
    const onStorage = (e: StorageEvent) => {
      if (e.key === CONSENT_STORAGE_KEY) setChoice(ownConsent());
    };
    window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, onOpen);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, onOpen);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    if (open && showAll && reopened.current) headingRef.current?.focus();
  }, [open, showAll]);

  // While the box is up the page gets room for it at the bottom, so everything can be
  // scrolled clear of it and a focused field doesn't end up behind it.
  useEffect(() => {
    const box = boxRef.current;
    if (!open || !box) return;
    const root = document.documentElement;
    const { body } = document;
    const before = [root.style.scrollPaddingBottom, body.style.paddingBottom] as const;
    const makeRoom = () => {
      root.style.scrollPaddingBottom = body.style.paddingBottom = `${box.offsetHeight + 16}px`;
    };
    makeRoom();
    const observer = new ResizeObserver(makeRoom);
    observer.observe(box);
    return () => {
      observer.disconnect();
      [root.style.scrollPaddingBottom, body.style.paddingBottom] = before;
    };
  }, [open, showAll]);

  if (!open) return null;

  const options = consentOptions();
  const objection = options.find((o) => o.choice === "objected");
  const shortOptions = options.filter((o) => o.choice === "rejected" || o.choice === "accepted");

  const choose = (next: ConsentChoice) => {
    saveConsent(next);
    setChoice(next);
    setOpen(false);
    setShowAll(false);
    // The banner unmounts; without this, keyboard focus would fall back to the page start.
    returnFocus.current?.focus();
    returnFocus.current = null;
  };

  if (!showAll) {
    return (
      <section
        ref={boxRef}
        role="region"
        aria-label="Cookie settings"
        className="fixed inset-x-2 bottom-2 z-50 mx-auto max-w-3xl rounded-xl border border-line bg-bg-soft px-4 py-3 shadow-2xl sm:flex sm:items-center sm:gap-5"
      >
        <p className="text-xs leading-4 text-muted">
          We count visits anonymously, without cookies. Accept to also remember your device and
          record masked sessions.
        </p>
        <div className="mt-2 flex shrink-0 items-center gap-2 sm:mt-0">
          {shortOptions.map((o) => (
            <button
              key={o.choice}
              type="button"
              title={o.description}
              className="min-h-11 flex-1 cursor-pointer rounded-lg border border-line px-5 text-sm font-semibold text-ink hover:border-brand"
              onClick={() => choose(o.choice)}
            >
              {o.label}
            </button>
          ))}
          <button
            type="button"
            className="min-h-11 cursor-pointer px-3 text-sm text-muted underline hover:text-ink"
            onClick={() => {
              reopened.current = true;
              setShowAll(true);
            }}
          >
            More
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      ref={boxRef}
      role="region"
      aria-labelledby="cookie-banner-title"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto max-h-[85dvh] max-w-2xl overflow-y-auto rounded-2xl border border-line bg-bg-soft p-5 shadow-2xl sm:p-6"
    >
      <h2
        id="cookie-banner-title"
        ref={headingRef}
        tabIndex={-1}
        className="text-base font-semibold text-ink focus:outline-none"
      >
        Cookie settings
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        We count visits anonymously, without cookies, to improve the site. If you accept, we also
        remember your device so we can understand how individual people use it, and may record your
        session with all text, images and inputs masked (or accept without recording). Either way we record the pages you view and
        what you click, never what you type, using PostHog (hosted in the EU). You can stop all
        counting below, or at any time under Cookie settings in the footer. See our{" "}
        <Link href="/privacy" className="text-brand-fg hover:underline">
          privacy notice
        </Link>
        .
      </p>
      {choice && <p className="mt-2 text-sm text-muted">{CURRENT_CHOICE[choice]}</p>}
      <div className="mt-4 flex flex-wrap gap-3">
        {options
          .filter((o) => o.choice !== "objected")
          .map((o) => (
            <button
              key={o.choice}
              type="button"
              title={o.description}
              className={`${buttonClass("outline")} flex-1`}
              onClick={() => choose(o.choice)}
            >
              {o.label}
            </button>
          ))}
      </div>
      {objection && (
        <button
          type="button"
          title={objection.description}
          className="mt-3 cursor-pointer text-sm text-muted underline hover:text-ink"
          onClick={() => choose("objected")}
        >
          {objection.label}
        </button>
      )}
    </section>
  );
}

/** Footer link that reopens the cookie banner. Hidden when analytics is not configured. */
export function CookieSettingsButton({
  className,
  before,
}: {
  className?: string;
  /** Text shown before the link, such as a separator; hidden with it. */
  before?: string;
}) {
  if (!isAnalyticsConfigured()) return null;
  return (
    <>
      {before}
      <button
        type="button"
        className={className}
        onClick={() => window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS_EVENT))}
      >
        Cookie settings
      </button>
    </>
  );
}
