import type { Metadata } from "next";
import { pageMetadata } from "@/src/lib/seo";
import { Container, Section } from "@/src/components/ui";
import { Tabs } from "@/src/components/Tabs";
import { site } from "@/src/content/site";

export const metadata: Metadata = pageMetadata({
  title: "Privacy Notice",
  description:
    "How Imperium Business Intelligence Ltd collects, uses and protects enquiry and business-development data, and how to exercise your data protection rights.",
  path: "/privacy",
});

const sections: { h: string; body: React.ReactNode }[] = [
  {
    h: "1. Who we are",
    body: (
      <>
        {site.legalName}, registered in England &amp; Wales, company no. {site.companyNo},
        registered office {site.address}. We are the data controller. Contact:{" "}
        <a className="text-brand-fg hover:underline" href={`mailto:${site.email}`}>
          {site.email}
        </a>
        .
      </>
    ),
  },
  {
    h: "2. When you contact us (inbound)",
    body: "If you submit an enquiry or booking form, we process the details you give us (name, email, message) to respond to and manage your enquiry — legal basis: our legitimate interest in answering you, and steps toward a contract. These are handled via our email and hosting providers and reach our inbox; we do not sell them. If you ask the leakage estimator to email you your estimate, we process your name, email and the headline figures it sends (never the figures you typed) on the same basis, to send it and reply once. If you arrived from a link with campaign tags (see section 7), the form also sends those tags, so we know which campaign brought the enquiry; they say nothing about you. If you take your estimate to the AIStrategise scorecard, the figures travel in the part of the link after the # sign, which browsers never send to a server; AIStrategise receives them only if you tick the box there to add them to your scorecard.",
  },
  {
    h: "3. Business-development outreach (outbound)",
    body: "We process limited business contact details of people in their professional capacity (name, role, business email/phone, employer) sourced from public sources only (Companies House, company websites, public directories) to introduce our services to organisations we believe have a relevant need. Legal basis: legitimate interests (UK GDPR Art. 6(1)(f)); for electronic mail we rely on PECR's corporate-subscriber provisions and always include an easy opt-out. We hold a Legitimate Interests Assessment on file.",
  },
  {
    h: "4. Retention",
    body: "We keep enquiry and business-contact data for as long as it remains relevant to the purpose for which we hold it (responding to you, or ongoing business development), and no longer than is necessary for that purpose; there is no fixed deletion period. You can ask us to erase your data at any time (see your rights below). Opt-out records are kept indefinitely solely to honour your request.",
  },
  {
    h: "5. Sharing",
    body: "We do not sell your data. Reputable processors (email delivery, hosting and PostHog analytics, hosted in the EU) act on our instructions under agreements.",
  },
  {
    h: "6. Your rights",
    body: (
      <>
        Access, rectification, erasure, restriction, objection, portability — and you can object to
        marketing at any time (email above) and we&apos;ll stop. Complaints: the Information
        Commissioner&apos;s Office (
        <a
          className="text-brand-fg hover:underline"
          href="https://ico.org.uk"
          target="_blank"
          rel="noopener noreferrer"
        >
          ico.org.uk
        </a>
        ).
      </>
    ),
  },
  {
    h: "7. Cookies & analytics",
    body: (
      <>
        <p>
          The site sets no marketing cookies and collects no special-category data. We use PostHog
          analytics (hosted in the EU, acting as our processor) in two ways.
        </p>
        <p className="mt-2">
          <strong className="text-ink">Anonymous counting, without cookies.</strong> By default we
          count the pages viewed, clicks (never what you type) and browser and device type, to
          understand and improve the site. We send page addresses without their query string, other
          than campaign tags (the utm_ parameters in links from emails and adverts), or any part
          after the # sign that holds data, and remove email addresses and phone numbers from what
          is sent. Nothing is stored on or read from your
          device for this, no identifier is kept for you and we cannot link visits to a person; your
          IP address and browser details are used only briefly to produce aggregate counts. Legal
          basis: our legitimate interests in understanding and improving the service. You can object
          at any time under &ldquo;Cookie settings&rdquo; in the footer by choosing
          &ldquo;Don&apos;t count my visits at all&rdquo;; we then send nothing and remember only
          that choice, in your browser&apos;s local storage. If your browser sends a Global Privacy
          Control signal and you have not made a choice here, we treat it the same way.
        </p>
        <p className="mt-2">
          <strong className="text-ink">
            Analytics with device storage and masked session replay, only if you accept.
          </strong>{" "}
          If you choose &ldquo;Accept&rdquo;, PostHog also keeps an identifier in your
          browser&apos;s local storage so it can recognise your device across visits and show us how
          individual visitors use the site, and may record your session with all text, images and
          inputs masked, so we see how pages are used but not what is on your screen.
          &ldquo;Accept without recording&rdquo; does the same but never records your session. Legal basis:
          your consent, which you can withdraw at any time under &ldquo;Cookie settings&rdquo;;
          withdrawing stops the recording, removes what PostHog stored and returns you to anonymous
          counting.
        </p>
        <p className="mt-2">
          <strong className="text-ink">Campaign tags.</strong> If you arrive from a link with
          campaign tags (utm_ parameters, or the reference code our own short links add), we note
          them for your visit and add them to links you follow to other pages here, to our booking
          page and to the AIStrategise scorecard, so the campaign that brought you can be credited.
          Unless you accept, they are held only in the open page and travel in the links themselves:
          nothing is stored on your device. If you accept, they are also kept in your browser&apos;s
          session storage until you close the tab. If you choose &ldquo;Don&apos;t count my visits
          at all&rdquo;, they are not used.
        </p>
        <p className="mt-2">
          PostHog analytics data is kept for 12 months and then deleted. IP addresses are discarded,
          not stored with it.
        </p>
        <p className="mt-2">
          We also use Vercel Web Analytics, which sets no cookies and counts visits without
          identifying you. Choosing &ldquo;Don&apos;t count my visits at all&rdquo; stops it too.
        </p>
      </>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <Section>
      <Container>
        <p className="font-display text-[0.58rem] uppercase tracking-[0.4em] text-brand-fg">Legal</p>
        <h1 className="mt-3 font-display text-4xl font-semibold text-ink">Privacy Notice</h1>
        <p className="mt-2 text-sm text-faint">{site.legalName} · Last updated: 11 December 2026</p>
        <div className="mt-10">
          <Tabs
            label="Sections"
            layout="side"
            tabs={sections.map((s) => ({
              id: s.h
                .replace(/^\d+\.\s*/, "")
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-|-$/g, ""),
              label: s.h.replace(/^\d+\.\s*/, ""),
              content: (
                <div className="max-w-3xl leading-relaxed text-muted">
                  <h2 className="font-display text-2xl font-semibold text-ink">{s.h}</h2>
                  <div className="mt-3">{s.body}</div>
                </div>
              ),
            }))}
          />
        </div>
      </Container>
    </Section>
  );
}
