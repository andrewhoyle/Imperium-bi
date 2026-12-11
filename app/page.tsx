import { ArrowRight } from "lucide-react";
import { Container, ButtonLink } from "@/src/components/ui";
import { MotionToggle } from "@/src/components/MotionToggle";
import { Tilt } from "@/src/components/Tilt";
import { CloseFlow } from "@/src/components/CloseFlow";
import { site } from "@/src/content/site";
import { bookingHref } from "@/src/lib/booking";

export default function HomePage() {
  return (
    <>
      {/* Hero */}
      <section className="scheme-dark relative overflow-hidden bg-deep">
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <div className="aurora-orb" style={{ width: 460, height: 460, left: "-6%", top: "-24%", background: "#18d9c0" }} />
          <div
            className="aurora-orb"
            style={{ width: 380, height: 380, right: "2%", top: "-16%", background: "#1fa6c4", animationDelay: "-7s" }}
          />
          <div
            className="aurora-orb"
            style={{ width: 340, height: 340, left: "44%", top: "42%", background: "#0e9e8e", animationDelay: "-14s" }}
          />
        </div>
        <div className="hero-grid" aria-hidden="true" />
        <MotionToggle />
        <Container className="relative z-10 grid grid-cols-1 items-center gap-12 py-8 sm:py-10 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] 2xl:gap-20">
          <div>
          <p className="font-display text-lg font-semibold uppercase tracking-[0.16em] text-brand-fg sm:text-2xl">
            {site.hero.eyebrow}
          </p>
          <h1 className="mt-4 max-w-5xl font-display text-4xl font-extrabold leading-[1.03] tracking-tight text-ink sm:text-6xl 2xl:text-7xl">
            {site.hero.titleLead} <span className="text-gradient text-shimmer">{site.hero.titleAccent}</span>.
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted">{site.hero.lead}</p>
          <p className="mt-4 max-w-2xl text-base font-medium text-muted">{site.hero.sub}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <ButtonLink href={bookingHref("home-hero")} variant="primary">
              Book a call <ArrowRight className="h-4 w-4" />
            </ButtonLink>
            <ButtonLink href="/fractional" variant="outline" className="border-ink/20 text-ink hover:bg-ink/10">
              Fractional
            </ButtonLink>
            <ButtonLink href="/leakage" variant="outline" className="border-ink/20 text-ink hover:bg-ink/10">
              Estimate your leakage
            </ButtonLink>
            <ButtonLink href="/why-us" variant="outline" className="border-ink/20 text-ink hover:bg-ink/10">
              Why us
            </ButtonLink>
          </div>
          <div className="mt-6 inline-flex items-center gap-2 rounded border border-brand/30 px-3 py-2 font-display text-[0.6rem] uppercase tracking-[0.15em] text-brand-fg">
            <span className="h-1.5 w-1.5 rounded-full bg-brand" /> {site.hero.availability}
          </div>
          </div>
          <Tilt className="mx-auto hidden w-full max-w-xl xl:ml-auto xl:mr-0 xl:block">
            <CloseFlow className="glow-border" />
          </Tilt>
        </Container>
      </section>
    </>
  );
}
