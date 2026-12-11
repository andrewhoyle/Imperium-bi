"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { CONSENT_STORAGE_KEY, analytics } from "@/src/lib/analytics";
import { carryCampaignOnOutboundLinks } from "@/src/lib/attribution";

/**
 * Applies the visitor's stored analytics choice (a choice made in another tab
 * too), tells the library about each App Router navigation, and carries the
 * visit's campaign tags on clicked links: same-site links as ia_* parameters
 * (read back on the next page, nothing stored), links to the scorecard and the
 * booking page as utm_* and sref. Links are rewritten only as they are clicked,
 * so the server's HTML never changes. Renders nothing.
 */
export function AnalyticsProvider() {
  const pathname = usePathname();

  useEffect(() => {
    analytics.applyConsent(analytics.readStoredConsent());
    const onStorage = (e: StorageEvent) => {
      if (e.key === CONSENT_STORAGE_KEY) analytics.applyConsent(analytics.readStoredConsent());
    };
    window.addEventListener("storage", onStorage);
    const stopCarrying = analytics.carryCampaignOnLinks();
    const stopOutbound = carryCampaignOnOutboundLinks();
    return () => {
      window.removeEventListener("storage", onStorage);
      stopCarrying();
      stopOutbound();
    };
  }, []);

  useEffect(() => {
    analytics.routeChanged();
  }, [pathname]);

  return null;
}
