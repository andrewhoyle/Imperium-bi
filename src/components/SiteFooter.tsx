import Link from "next/link";
import { MotionToggle } from "@/src/components/MotionToggle";
import Image from "next/image";
import { nav, site } from "@/src/content/site";
import { Container } from "@/src/components/ui";
import { CookieSettingsButton } from "@/src/components/CookieConsent";

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-bg-soft">
      <Container className="grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr]">
        <div className="max-w-sm">
          <div className="flex items-center gap-2.5">
            <Image src="/logo.png" alt="" width={40} height={27} className="h-7 w-auto" />
            <span className="font-display text-lg font-extrabold uppercase tracking-[0.14em] text-ink">
              Imperium <span className="text-brand-fg">BI</span>
            </span>
          </div>
          <p className="mt-3 text-sm text-muted">
            Finance leadership, BI and AI — fractional, interim or contract. Owner-led by{" "}
            {site.legalName.replace(" Ltd", "")}, delivered directly by Andrew Hoyle, ACMA CGMA.
          </p>
          <p className="mt-4 text-sm">
            Also see our AI practice:{" "}
            <a
              href="https://aistrategise.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand-fg underline underline-offset-2 hover:text-ink"
            >
              AIStrategise
            </a>
          </p>
        </div>

        <div>
          <div className="font-display text-xs font-semibold uppercase tracking-[0.18em] text-faint">
            Explore
          </div>
          <nav className="mt-2 flex flex-col gap-1">
            {nav.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className="inline-flex min-h-8 items-center text-sm text-muted hover:text-brand-fg"
              >
                {n.label}
              </Link>
            ))}
          </nav>
        </div>

        <div>
          <div className="font-display text-xs font-semibold uppercase tracking-[0.18em] text-faint">
            Contact
          </div>
          <div className="mt-2 flex flex-col gap-1 text-sm text-muted">
            <a
              href={`mailto:${site.email}`}
              className="inline-flex min-h-8 items-center hover:text-brand-fg"
            >
              {site.email}
            </a>
            <a
              href={`tel:${site.phone}`}
              className="inline-flex min-h-8 items-center hover:text-brand-fg"
            >
              {site.phoneDisplay}
            </a>
            <a
              href={site.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-8 items-center hover:text-brand-fg"
            >
              LinkedIn
            </a>
          </div>
        </div>
      </Container>

      <Container className="flex flex-col gap-2 border-t border-line py-6 text-xs text-faint sm:flex-row sm:items-center sm:justify-between">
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
          </Link>
          <CookieSettingsButton before=" · " className="cursor-pointer py-1 hover:text-brand-fg" /> ·{" "}
          {site.address}
        </span>
      </Container>
    </footer>
  );
}
