import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { pageMetadata } from "@/src/lib/seo";
import { Container, Section, ButtonLink } from "@/src/components/ui";
import { LeakageEstimator } from "@/src/components/LeakageEstimator";
import { JsonLd } from "@/src/components/JsonLd";

export const metadata: Metadata = pageMetadata({
  title: "Leakage estimator",
  description:
    "Estimate the profit, cash and time your business may be losing to late billing, overpayments and slow month ends. Free, and your figures stay in your browser.",
  path: "/leakage",
});

const next = [
  { name: "Imperium", role: "Estimate", body: "Size the leaks here, then check the figures against your records in a leakage review.", href: "/contact?topic=Leakage%20review", link: "Book a leakage review" },
  { name: "BoardJudgement", role: "Prove", body: "Finance reporting for the board. Finds duplicate payments and overdue debtors in your ledger and tracks each leak until it is proven.", href: "https://boardjudgement.com/demo/leakage", link: "See the leakage sample" },
  { name: "AI Strategise", role: "Fix", body: "AI roadmap, rollout and automation, to fix the process behind a leak and prove the saving.", href: "https://aistrategise.com", link: "Visit AI Strategise" },
];

export default function LeakagePage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: "Leakage estimator",
          url: "https://imperium-bi.co.uk/leakage",
          description: "Estimate the profit, cash and time a business may be losing, in a cautious, likely and best case.",
          applicationCategory: "FinanceApplication",
          operatingSystem: "Web",
          offers: { "@type": "Offer", price: "0", priceCurrency: "GBP" },
          provider: { "@type": "Organization", name: "Imperium Business Intelligence Ltd", url: "https://imperium-bi.co.uk" },
        }}
      />
      <LeakageEstimator />
      <Section alt className="py-12 sm:py-16">
        <Container>
          <h2 className="font-display text-2xl font-bold text-white">From estimate to result</h2>
          <div className="mt-6 grid gap-5 md:grid-cols-3">
            {next.map((n) => (
              <div key={n.name} className="rounded-2xl border border-line bg-bg p-6">
                <p className="text-sm font-semibold text-brand">{n.role}</p>
                <h3 className="mt-1 font-display text-lg font-bold text-white">{n.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{n.body}</p>
                {n.href.startsWith("/") ? (
                  <Link href={n.href} className="mt-3 inline-flex min-h-8 items-center gap-1 text-sm font-semibold text-brand hover:text-white">
                    {n.link} <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : (
                  <a href={n.href} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-8 items-center gap-1 text-sm font-semibold text-brand hover:text-white">
                    {n.link} <ArrowRight className="h-4 w-4" />
                  </a>
                )}
              </div>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-5">
            <ButtonLink href="/contact?topic=Leakage%20review">
              Book a leakage review <ArrowRight className="h-4 w-4" />
            </ButtonLink>
            <Link href="/ecosystem" className="py-2 text-sm font-semibold text-muted hover:text-brand">
              See the ecosystem
            </Link>
          </div>
        </Container>
      </Section>
    </>
  );
}
