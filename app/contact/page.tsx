import type { Metadata } from "next";
import { pageMetadata } from "@/src/lib/seo";
import { Container, Section } from "@/src/components/ui";
import { ContactForm } from "@/src/components/ContactForm";
import { site } from "@/src/content/site";

export const metadata: Metadata = pageMetadata({
  title: "Contact us or book a discovery call",
  description:
    "Book a free discovery call or send a message about fractional finance, interim cover, BI or AI. We reply to every enquiry within one business day.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <Section>
      <Container className="grid gap-10 lg:grid-cols-2 lg:gap-16">
        <div>
          <p className="font-display text-[0.58rem] uppercase tracking-[0.4em] text-brand-fg">Contact</p>
          <h1 className="mt-3 font-display text-4xl font-semibold text-ink">
            Let&apos;s talk about your <span className="text-brand-fg">numbers.</span>
          </h1>
          <p className="mt-3 text-muted">
            Tell us what you&apos;re trying to solve, or book a call. We&apos;ll be in touch within one business day.
          </p>

          <p className="mt-8 text-sm text-faint">
            Or email{" "}
            <a href={`mailto:${site.email}`} className="text-muted hover:text-brand-fg">
              {site.email}
            </a>{" "}
            · call{" "}
            <a href={`tel:${site.phone}`} className="text-muted hover:text-brand-fg">
              {site.phoneDisplay}
            </a>
          </p>
        </div>

        <div>
          <ContactForm />
        </div>
      </Container>
    </Section>
  );
}
