import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { pageMetadata } from "@/src/lib/seo";
import { Container, Section, ButtonLink } from "@/src/components/ui";
import { LeakageEstimator } from "@/src/components/LeakageEstimator";

export const metadata: Metadata = pageMetadata({
  title: "Leakage estimator",
  description:
    "Estimate the profit, cash and time your business may be losing to late billing, overpayments and slow month ends. Free, and your figures stay in your browser.",
  path: "/leakage",
});

const next = [
  { name: "Imperium", role: "Estimate", body: "Size the leaks here, then check the figures against your records on a discovery call." },
  { name: "BoardJudgement", role: "Find", body: "AI platform for board reporting. The place to report agreed leaks to the board." },
  { name: "AI Strategise", role: "Fix", body: "AI roadmap, rollout and automation, to fix the process behind a leak." },
];

export default function LeakagePage() {
  return (
    <>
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
              </div>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-5">
            <ButtonLink href="/contact">
              Book a call <ArrowRight className="h-4 w-4" />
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
