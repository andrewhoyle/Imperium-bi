import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { pageMetadata } from "@/src/lib/seo";
import { Container, Section, SectionHeading, ButtonLink } from "@/src/components/ui";
import { ecosystem } from "@/src/content/site";
import { cn } from "@/src/lib/cn";
import { bookingHref } from "@/src/lib/booking";

export const metadata: Metadata = pageMetadata({
  title: "Imperium ecosystem: finance, data & AI apps",
  description:
    "Finance, data and AI services and platforms from Imperium: planning, funding, finance, reporting, app builds, AI governance and protection in one place.",
  path: "/ecosystem",
});

/** Grid cell for each group on large screens; the hub sits in the centre cell. */
const placement: Record<string, string> = {
  plan: "lg:col-start-1 lg:row-start-1",
  fund: "lg:col-start-2 lg:row-start-1",
  run: "lg:col-start-3 lg:row-start-1",
  report: "lg:col-start-1 lg:row-start-2",
  enable: "lg:col-start-3 lg:row-start-2",
  build: "lg:col-start-1 lg:row-start-3",
  govern: "lg:col-start-2 lg:row-start-3",
  protect: "lg:col-start-3 lg:row-start-3",
};

/** Spokes from the centre cell to each surrounding cell, in % of the grid. */
const spokes: [number, number][] = [
  [16.7, 16.7],
  [50, 16.7],
  [83.3, 16.7],
  [16.7, 50],
  [83.3, 50],
  [16.7, 83.3],
  [50, 83.3],
  [83.3, 83.3],
];

export default function EcosystemPage() {
  return (
    <>
      <section className="scheme-dark relative overflow-hidden bg-deep">
        <div className="hero-grid" aria-hidden="true" />
        <Container className="relative z-10 py-20 sm:py-24">
          <p className="font-display text-[0.62rem] uppercase tracking-[0.4em] text-brand-fg">Ecosystem</p>
          <h1 className="mt-4 max-w-5xl font-display text-4xl font-extrabold leading-tight tracking-tight text-ink sm:text-6xl">
            The Imperium <span className="text-gradient">ecosystem</span>
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted">
            Finance, data and AI services and platforms from Imperium Business Intelligence Ltd, grouped by what your
            business needs: plan, fund, run, report, build, enable, govern and protect.
          </p>
        </Container>
      </section>

      <Section>
        <Container>
          <div className="relative">
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
            >
              {spokes.map(([x, y]) => (
                <line
                  key={`${x}-${y}`}
                  x1="50"
                  y1="50"
                  x2={x}
                  y2={y}
                  stroke="#18d9c0"
                  strokeOpacity="0.45"
                  strokeWidth="1.5"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            </svg>

            <div className="relative grid grid-cols-1 gap-5 sm:grid-cols-2 lg:auto-rows-fr lg:grid-cols-3 lg:gap-8">
              <div className="order-first flex items-center justify-center sm:col-span-2 lg:order-none lg:col-span-1 lg:col-start-2 lg:row-start-2">
                <div className="flex w-full max-w-xs flex-col items-center justify-center rounded-full border border-brand/40 bg-deep px-8 py-10 text-center shadow-[0_0_60px_-10px_rgba(24,217,192,0.45)]">
                  <span className="font-display text-3xl font-extrabold uppercase tracking-[0.12em] text-ink">
                    Imperium
                  </span>
                  <span className="mt-1 text-[0.65rem] uppercase tracking-[0.3em] text-brand-fg">
                    Business Intelligence
                  </span>
                  <span className="mt-3 text-sm text-muted">
                    Governed AI finance function <span className="text-brand-fg">*</span>
                  </span>
                </div>
              </div>

              {ecosystem.map((g) => (
                <div
                  key={g.key}
                  className={cn(
                    "rounded-2xl border border-line bg-bg-soft p-6",
                    placement[g.key],
                  )}
                  style={{ borderTop: `3px solid ${g.accent}` }}
                >
                  <h2
                    className="font-display text-sm font-bold uppercase tracking-[0.16em]"
                    style={{ color: g.accent }}
                  >
                    {g.title}
                  </h2>
                  <ul className="mt-4 flex flex-col gap-3">
                    {g.items.map((i) => (
                      <li key={i.name}>
                        <span className="font-semibold text-ink">
                          {i.href ? (
                            <Link href={i.href} className="underline decoration-brand/60 underline-offset-4 hover:text-brand-fg">
                              {i.name}
                            </Link>
                          ) : (
                            i.name
                          )}
                          {i.soon && <span className="ml-1 text-brand-fg">*</span>}
                        </span>
                        <span className="block text-sm leading-relaxed text-muted">{i.blurb}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <p className="mt-8 text-sm text-faint">
            <span className="text-brand-fg">*</span> Coming soon
          </p>
        </Container>
      </Section>

      <Section dark className="!bg-deep">
        <Container>
          <SectionHeading
            eyebrow="Start anywhere"
            title="Book a discovery call."
            lead="Tell me where the pressure is and I will show you which services fit."
            center
            dark
          />
          <div className="mt-10 text-center">
            <ButtonLink href={bookingHref("ecosystem")} variant="white">
              Book a call <ArrowRight className="h-4 w-4" />
            </ButtonLink>
          </div>
        </Container>
      </Section>
    </>
  );
}
