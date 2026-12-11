import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/src/lib/seo";
import Image from "next/image";
import { JsonLd } from "@/src/components/JsonLd";
import { Container, Section, SectionHeading, ButtonLink, buttonClass } from "@/src/components/ui";
import { Tabs } from "@/src/components/Tabs";
import { ServiceGrid } from "@/src/components/ServiceGrid";
import { financeServices, process, boardJudgement } from "@/src/content/site";
import { ArrowRight, ArrowUpRight, Check } from "lucide-react";
import { bookingHref } from "@/src/lib/booking";

export const metadata: Metadata = pageMetadata({
  title: "Finance & FP&A",
  description:
    "Interim financial control, month-end close automation, FP&A, board reporting and controls, with the numbers owned end to end by a CIMA-qualified FC.",
  path: "/finance",
});

export default function FinancePage() {
  return (
    <>
      <Section>
        <Container>
          <SectionHeading
            as="h1"
            eyebrow="Finance & FP&A"
            title="Own the numbers, end to end."
            lead="Twenty-five years owning the numbers — investment-banking product control, SME financial control and FP&A. I stabilise finance functions under pressure, automate the close, and leave behind reporting your team can trust."
          />
          <div className="mt-10">
            <ServiceGrid services={financeServices} />
          </div>
        </Container>
      </Section>

      <Section className="!pt-10 sm:!pt-12">
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "SoftwareApplication",
            name: boardJudgement.name,
            url: boardJudgement.url,
            description: boardJudgement.lead,
            applicationCategory: "FinanceApplication",
            operatingSystem: "Web",
            offers: { "@type": "Offer", price: "50", priceCurrency: "GBP" },
          }}
        />
        <Container>
          <Tabs
            label="Finance"
            tabs={[
              {
                id: "boardjudgement",
                label: "BoardJudgement",
                content: (
                  <>
          <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-2">
            <SectionHeading
              dark
              eyebrow={boardJudgement.eyebrow}
              title={boardJudgement.title}
              lead={boardJudgement.lead}
            />
            <div>
              <ul className="grid gap-3">
                {boardJudgement.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-3 text-sm text-muted">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-fg" /> {pt}
                  </li>
                ))}
              </ul>
              <a
                href={boardJudgement.url}
                target="_blank"
                rel="noopener noreferrer"
                className={
                  buttonClass("outline") + " mt-8 border-ink/20 text-ink hover:bg-ink/10"
                }
              >
                See {boardJudgement.name} <ArrowUpRight className="h-4 w-4" />
              </a>
            </div>
          </div>
          <Image
            src="/products/boardjudgement.webp"
            alt="BoardJudgement reconciling sources into a board pack"
            width={1200}
            height={750}
            sizes="(min-width: 1152px) 1088px, calc(100vw - 40px)"
            className="mt-12 w-full rounded-xl border border-ink/10 shadow-2xl"
          />
        </>
                ),
              },
              {
                id: "how-we-deliver",
                label: "How we deliver",
                content: (
                  <>
          <SectionHeading eyebrow="How we deliver" title="Four steps, no six-month audit." center />
          <div className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {process.map((p) => (
              <div key={p.n} className="flex flex-col gap-3 bg-bg-soft p-6">
                <span className="font-display text-2xl font-extrabold text-brand-fg opacity-50">
                  {p.n}
                </span>
                <span className="font-display font-semibold text-ink">{p.title}</span>
                <span className="text-sm leading-relaxed text-muted">{p.blurb}</span>
              </div>
            ))}
          </div>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-5">
            <ButtonLink href={bookingHref("finance")} variant="primary">
              Discuss an engagement <ArrowRight className="h-4 w-4" />
            </ButtonLink>
            <Link href="/leakage" className="py-2 text-sm font-semibold text-muted hover:text-brand-fg">
              Estimate your leakage first
            </Link>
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
