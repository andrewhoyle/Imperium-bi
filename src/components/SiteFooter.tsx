import Link from "next/link";
import { MotionToggle } from "@/src/components/MotionToggle";
import { site } from "@/src/content/site";
import { Container } from "@/src/components/ui";
import { CookieSettingsButton } from "@/src/components/CookieConsent";

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-bg-soft">
      <Container className="flex flex-col gap-2 py-6 text-xs text-faint sm:flex-row sm:items-center sm:justify-between">
        <span>
          © 2026 {site.legalName} · Company No. {site.companyNo}
        </span>
        <span className="flex flex-wrap items-center gap-x-1">
          <MotionToggle className="static mr-3 min-h-8" />
          <Link href="/privacy" className="inline-block py-1 hover:text-brand-fg">
            Privacy Notice
          </Link>{" "}
          ·{" "}
          <Link href="/terms" className="inline-block py-1 hover:text-brand-fg">
            Terms of Use
          </Link>{" "}
          ·{" "}
          <Link href="/contact" className="inline-block py-1 hover:text-brand-fg">
            Contact
          </Link>
          <CookieSettingsButton before=" · " className="cursor-pointer py-1 hover:text-brand-fg" /> ·{" "}
          {site.address}
        </span>
      </Container>
    </footer>
  );
}
