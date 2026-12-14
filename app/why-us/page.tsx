import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, ShieldCheck } from "lucide-react";
import { pageMetadata } from "@/src/lib/seo";
import { Container, Section, SectionHeading, ButtonLink, Card } from "@/src/components/ui";
import { Tabs } from "@/src/components/Tabs";
import { clients, banking, advantages, howToBook, platforms, aiSite, folioNamesProfile } from "@/src/content/site";
import { bookingHref } from "@/src/lib/booking";

export const metadata: Metadata = pageMetadata({
  title: "Why us: finance leaders who build systems",
  description:
    "Why a qualified finance leader who also builds the systems is different, with the software and 25 years of experience behind it, and how to book.",
  path: "/why-us",
});

export default function WhyUsPage() {
  return (
    <>
      <section className="scheme-dark relative overflow-hidden bg-deep">
        <div className="hero-grid" aria-hidden="true" />
        <Container className="relative z-10 py-14 sm:py-16">
          <p className="font-display text-[0.62rem] uppercase tracking-[0.4em] text-brand-fg">Why us</p>
          <h1 className="mt-4 max-w-4xl font-display text-4xl font-extrabold leading-tight tracking-tight text-ink sm:text-5xl">
            Finance leadership that <span className="text-gradient">builds</span> the fix.
          </h1>
        </Container>
      </section>

      {/* In tabs rather than one long scroll */}
      <Section className="!pt-10 sm:!pt-12">
        <Container>
          <Tabs
            label="Why Imperium"
            tabs={[
              {
                id: "what-we-do",
                label: "What we do",
                content: <>
          <SectionHeading
            eyebrow="What we do"
            title="Own the numbers — then make the data work."
            lead="A qualified finance leader with an advanced IT skillset. I don't just advise — I build: automating and re-engineering the processes behind the numbers, so the reporting ends up running itself."
          />
          <div className="stagger mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
            <Card>
              <h3 className="font-display text-lg font-semibold text-ink">Finance &amp; FP&amp;A</h3>
              <p className="mt-2 text-sm text-muted">
                Interim FC cover that owns month-end, FP&amp;A and board reporting — then automates the close so it runs in days, not weeks.
              </p>
              <Link href="/finance" className="mt-4 inline-flex min-h-8 items-center gap-1 text-sm font-semibold text-brand-fg hover:text-ink">
                Explore finance <ArrowRight className="h-4 w-4" />
              </Link>
            </Card>
            <Card>
              <h3 className="font-display text-lg font-semibold text-ink">Data, BI &amp; AI</h3>
              <p className="mt-2 text-sm text-muted">
                Dashboards, pipelines, analytics, automation and practical AI — the same rigour applied to your data.
              </p>
              <Link href="/data-bi" className="mt-4 inline-flex min-h-8 items-center gap-1 text-sm font-semibold text-brand-fg hover:text-ink">
                Explore data &amp; BI <ArrowRight className="h-4 w-4" />
              </Link>
            </Card>
            <Card>
              <h3 className="font-display text-lg font-semibold text-ink">Fractional &amp; interim</h3>
              <p className="mt-2 text-sm text-muted">
                Senior finance leadership from a day a month — the advantage of an FD without the full-time hire.
              </p>
              <Link href="/fractional" className="mt-4 inline-flex min-h-8 items-center gap-1 text-sm font-semibold text-brand-fg hover:text-ink">
                Why fractional <ArrowRight className="h-4 w-4" />
              </Link>
            </Card>
          </div>
        </>,
              },
              {
                id: "why-imperium",
                label: "Why Imperium",
                content: <>
          <SectionHeading
            eyebrow="Why Imperium"
            title="A rare combination — and the reason it sticks."
            lead="Most finance people can tell you what the numbers say. Most IT people can't read a balance sheet. I do both, so the fix is built in, not just recommended."
          />
          <div className="stagger mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
            {advantages.map((a) => (
              <Card key={a.title}>
                <h3 className="font-display text-lg font-semibold text-ink">{a.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{a.blurb}</p>
              </Card>
            ))}
          </div>
        </>,
              },
              {
                id: "software",
                label: "Software, not slideware",
                content: <>
          <SectionHeading
            eyebrow="Software, not slideware"
            title="Every engagement starts from shipped software."
            lead="The finance, reporting and operations platforms I bring to client work — already in production, so your project starts months ahead."
          />
          <div className="stagger mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {platforms.map((p) => (
              <a key={p.name} href={p.url} target="_blank" rel="noopener noreferrer" className="block">
                <Card className="h-full overflow-hidden !p-0 transition-colors hover:border-brand/40">
                  <Image
                    src={`/products/${p.slug}.webp`}
                    alt={`${p.name} homepage`}
                    width={1200}
                    height={750}
                    sizes="(min-width: 1152px) 350px, (min-width: 1024px) calc(33vw - 35px), (min-width: 640px) calc(50vw - 42px), calc(100vw - 40px)"
                    className="aspect-[16/10] w-full border-b border-line object-cover object-top"
                  />
                  <div className="p-6">
                    <h3 className="flex items-center justify-between gap-2 font-display text-lg font-semibold text-ink">
                      {p.name} <ArrowUpRight className="h-4 w-4 shrink-0 text-brand-fg" />
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted">{p.blurb}</p>
                  </div>
                </Card>
              </a>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <a
              href={`${aiSite.url}/products`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-8 items-center gap-1 text-sm font-semibold text-brand-fg hover:text-ink"
            >
              See the full portfolio on AIStrategise <ArrowUpRight className="h-4 w-4" />
            </a>
            <a
              href={folioNamesProfile}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-8 items-center gap-2 text-sm text-muted hover:text-ink"
            >
              <ShieldCheck className="h-4 w-4 text-brand-fg" /> Independently safety-checked on FolioNames
            </a>
          </div>
        </>,
              },
              {
                id: "how-it-works",
                label: "How it works",
                content: <>
          <SectionHeading
            eyebrow="How it works"
            title="Simple to start — book it your way."
            lead="A single project, a one-off call, or a regular slot — weekly, monthly, a day a month, or whatever cadence suits you. Scale it up or down, or stop, any time."
          />
          <div className="stagger mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
            {howToBook.map((s) => (
              <Card key={s.n}>
                <div className="font-display text-2xl font-bold text-brand-fg">{s.n}</div>
                <h3 className="mt-3 font-display text-lg font-semibold text-ink">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{s.blurb}</p>
              </Card>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <ButtonLink href={bookingHref("why-us-how-to-book")} variant="primary">
              Book a call <ArrowRight className="h-4 w-4" />
            </ButtonLink>
            <p className="text-sm text-muted">One-off, weekly, monthly, a day a month or ongoing.</p>
          </div>
        </>,
              },
              {
                id: "experience",
                label: "Experience",
                content: <>
          <SectionHeading
            eyebrow="Experience"
            title="Trusted where the numbers matter."
            lead="25 years across investment-banking product control, SME financial control and FP&A — including interim work for organisations that can't afford to get their numbers wrong."
          />
          <div className="stagger mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-4">
            {clients.map((c) => (
              <div key={c.name} className="flex flex-col items-center justify-center gap-1 bg-bg-soft px-3 py-8 text-center">
                <span className="font-display text-lg font-bold text-ink">{c.name}</span>
                <span className="font-display text-[0.55rem] uppercase tracking-[0.12em] text-faint">{c.scale}</span>
              </div>
            ))}
          </div>
          <p className="mt-5 text-sm text-faint">
            Earlier product-control roles across {banking.join(", ")}.
          </p>
        </>,
              },
            ]}
          />
        </Container>
      </Section>

      {/* CTA */}
      <Section dark className="!bg-deep !py-14 sm:!py-16">
        <Container className="text-center">
          <h2 className="font-display text-3xl font-semibold text-ink sm:text-4xl">Let&apos;s talk about your numbers.</h2>
          <p className="mx-auto mt-3 max-w-xl text-muted">
            Book a call or send a message — we&apos;ll be in touch within one business day.
          </p>
          <div className="mt-7 flex justify-center">
            <ButtonLink href={bookingHref("why-us-cta")} variant="white">
              Book a call <ArrowRight className="h-4 w-4" />
            </ButtonLink>
          </div>
        </Container>
      </Section>
    </>
  );
}
