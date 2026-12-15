import type { Metadata } from "next";
import { pageMetadata } from "@/src/lib/seo";
import { ArrowRight } from "lucide-react";
import { Container, Section, SectionHeading, ButtonLink, Card } from "@/src/components/ui";
import { Tabs } from "@/src/components/Tabs";
import { engagements, fractionalAdvantages, fractionalHow, process } from "@/src/content/site";
import { bookingHref } from "@/src/lib/booking";

export const metadata: Metadata = pageMetadata({
  title: "Fractional finance from a day a month",
  description:
    "Fractional finance leadership from a day a month: I learn how your business works, then re-engineer and automate the finance function around it.",
  path: "/fractional",
});

export default function FractionalPage() {
  return (
    <>
      {/* Intro */}
      <section className="scheme-dark relative overflow-hidden bg-deep">
        <div className="hero-grid" aria-hidden="true" />
        <Container className="relative z-10 py-20 sm:py-28">
          <p className="font-display text-[0.62rem] uppercase tracking-[0.4em] text-brand-fg">Fractional</p>
          <h1 className="mt-4 max-w-5xl font-display text-4xl font-extrabold leading-tight tracking-tight text-ink sm:text-6xl">
            I learn your business — then <span className="text-gradient">automate</span> it.
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted">
            I come in, learn how your business actually works, and re-engineer the finance function around it —
            automating the close, the reporting and the manual grind. A day a week or a day a month, for a fraction of
            the cost of a full-time hire — leaving behind a finance function that runs itself.
          </p>
          <div className="mt-8">
            <ButtonLink href={bookingHref("fractional-hero")} variant="white">
              Book a fractional day <ArrowRight className="h-4 w-4" />
            </ButtonLink>
          </div>
        </Container>
      </section>

      {/* The advantage for your company */}
      <Section className="!pt-10 sm:!pt-12">
        <Container>
          <Tabs
            label="Fractional finance"
            tabs={[
              {
                id: "advantage",
                label: "Why fractional works",
                content: (
                  <>
          <SectionHeading
            eyebrow="The advantage for your company"
            title="Why fractional works."
            lead="You get the seniority, rigour and continuity of an experienced finance leader — without the salary, the overhead or the recruitment risk."
          />
          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {fractionalAdvantages.map((a) => (
              <Card key={a.title}>
                <h3 className="font-display font-semibold text-ink">{a.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{a.blurb}</p>
              </Card>
            ))}
          </div>
        </>
                ),
              },
              {
                id: "how-it-works",
                label: "How it works",
                content: (
                  <>
          <SectionHeading eyebrow="How it works" title="Simple, flexible, no lock-in." center />
          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-3">
            {fractionalHow.map((h) => (
              <div key={h.title} className="rounded-2xl border border-line bg-bg-soft p-6">
                <h3 className="font-display font-semibold text-ink">{h.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{h.blurb}</p>
              </div>
            ))}
          </div>
        </>
                ),
              },
              {
                id: "ways-to-work",
                label: "Ways to work together",
                content: (
                  <>
          <SectionHeading
            eyebrow="Ways to work together"
            title="Not just fractional."
            lead="Prefer full cover or a one-off piece of work? The same senior expertise, however you want to buy it."
          />
          <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-3">
            {engagements.map((e) => (
              <Card key={e.name} className="flex flex-col">
                <span className="font-display text-[0.6rem] uppercase tracking-[0.15em] text-brand-fg">{e.tag}</span>
                <h3 className="mt-2 font-display text-xl font-semibold text-ink">{e.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{e.blurb}</p>
                <ul className="mt-4 flex flex-col gap-2">
                  {e.points.map((p) => (
                    <li key={p} className="flex gap-2 text-sm text-muted">
                      <span className="text-brand-fg">▸</span>
                      {p}
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        </>
                ),
              },
              {
                id: "method",
                label: "How an engagement runs",
                content: (
                  <>
          <SectionHeading eyebrow="The method" title="How an engagement runs." center dark />
          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {process.map((p) => (
              <div key={p.n} className="rounded-2xl border border-ink/10 bg-ink/5 p-5">
                <span className="font-display text-2xl font-extrabold text-brand-fg opacity-60">{p.n}</span>
                <span className="mt-2 block font-display font-semibold text-ink">{p.title}</span>
                <span className="mt-2 block text-sm leading-relaxed text-muted">{p.blurb}</span>
              </div>
            ))}
          </div>
          <div className="mt-10 text-center">
            <ButtonLink href={bookingHref("fractional-cta")} variant="white">
              Talk about a fractional day <ArrowRight className="h-4 w-4" />
            </ButtonLink>
          </div>
        </>
                ),
              },
            ]}
          />
        </Container>
      </Section>
    </>
  );
}
