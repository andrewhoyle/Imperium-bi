/**
 * The contact form, booking request and emailed leakage estimate (POST /api/contact).
 *
 * The visitor's own copy (auto-reply, estimate) goes from the verified domain to whatever address was
 * typed, with the typed name inside, so the route must not work as a mail relay. Before anything is sent:
 * a bot check (Vercel BotID), a server-signed start time, a per-IP limit and a per-recipient daily cap.
 * Both limits live in Upstash; when it is down or unset nothing is sent (fail closed).
 *
 * Kept out of the route file (Next route files export handlers only) and given its services as `deps`,
 * so the tests run it without Resend, Upstash or Vercel.
 */
import { createHash } from "node:crypto";
import { campaignLine, readCampaign } from "./campaign";
import { estimateLines, readEmailedEstimate } from "./leakage-email";
import { checkStart, startSecret } from "./form-start";
import { esc } from "./server";

type SendArgs = { from: string; to: string | string[]; replyTo?: string; subject: string; html?: string; text?: string };

export type ContactDeps = {
  /** Upstash command; null when Upstash is unset or unreachable. */
  redis: (command: (string | number)[]) => Promise<unknown | null>;
  send: (args: SendArgs) => Promise<Response | { ok: false; skipped: string }>;
  notify: (text: string) => Promise<void>;
  /** The bot verdict for this request (BotID's checkBotId in production). */
  checkBot: () => Promise<{ isBot: boolean }>;
  now: () => number;
  env: Record<string, string | undefined>;
};

/** Requests per IP in 10 minutes. */
export const IP_LIMIT = 5;
/** Emails to one visitor address per day (auto-replies and estimates together). */
export const RECIPIENT_DAILY_LIMIT = 2;

const oneLine = (v: unknown, n: number) =>
  typeof v === "string" ? v.replace(/[\r\n]+/g, " ").trim().slice(0, n) : "";
const clip = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : "");
const json = (body: unknown, status = 200) => Response.json(body, { status });
const fail = (error: string, status: number) => json({ ok: false, error }, status);

const UNAVAILABLE = "Our form can't send right now. Please email andrew.hoyle@imperium-bi.co.uk directly.";

/** The per-recipient counter key: the day and a hash of the address, never the address itself. */
export function recipientKey(email: string, now: number): string {
  const day = new Date(now).toISOString().slice(0, 10);
  const hash = createHash("sha256").update(email.trim().toLowerCase()).digest("hex").slice(0, 32);
  return `rcpt:${day}:${hash}`;
}

/** Counts one more email to this address today. Null when Upstash can't be reached. */
async function countRecipient(deps: ContactDeps, email: string): Promise<number | null> {
  const key = recipientKey(email, deps.now());
  const n = await deps.redis(["INCR", key]);
  if (typeof n !== "number") return null;
  if (n === 1) await deps.redis(["EXPIRE", key, 2 * 24 * 60 * 60]);
  return n;
}

export async function handleContact(req: Request, deps: ContactDeps): Promise<Response> {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const name = oneLine(body.name, 150);
  const email = oneLine(body.email, 320);
  const topic = oneLine(body.topic, 150);
  const date = oneLine(body.date, 40);
  const time = oneLine(body.time, 40);
  const message = clip(body.message, 5000);
  // Optional: the visit's campaign tags. Unreadable ones are dropped, never an error.
  const campaign = readCampaign(body.campaign);
  const campaignText = campaignLine(campaign);

  // Honeypot: a bot that fills the hidden field is told it worked.
  if (body.website) return json({ ok: true });

  const emailOk = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
  if (!name || !emailOk) return fail("Please provide your name and a valid email address.", 400);
  const isBooking = body.type === "booking";
  const isLeakage = body.type === "leakage";
  const estimate = isLeakage ? readEmailedEstimate(body.estimate) : null;
  if (isLeakage && !estimate) return fail("That estimate could not be read. Please try again.", 400);
  if (!isBooking && !isLeakage && !message) return fail("Please include a short message.", 400);

  // Bot check first: nothing below runs, and nothing is sent, for a request BotID calls a bot.
  const verdict = await deps.checkBot().catch(() => ({ isBot: true }));
  if (verdict.isBot) return fail("Your request was blocked. Please email us directly.", 403);

  // Server-signed start time: how long the form was open, by our clock.
  const secret = startSecret(deps.env);
  if (!secret) return fail("Email is not configured yet. Please email us directly.", 500);
  const start = checkStart(body.start, deps.now(), secret);
  if (!start.ok) {
    if (start.reason === "fast") return json({ ok: true });
    return fail("This form has expired. Please send it again.", 400);
  }

  // Per-IP limit. No Upstash, no limit we can enforce: refuse rather than send unchecked.
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  const rlKey = "rl:" + ip;
  const count = await deps.redis(["INCR", rlKey]);
  if (typeof count !== "number") return fail(UNAVAILABLE, 503);
  if (count === 1) await deps.redis(["EXPIRE", rlKey, 600]);
  if (count > IP_LIMIT) return fail("Too many messages. Please try again shortly or email us directly.", 429);

  if (!deps.env.RESEND_API_KEY) return fail("Email is not configured yet. Please email us directly.", 500);

  const TO = deps.env.CONTACT_TO || "andrew.hoyle@imperium-bi.co.uk";
  const FROM = deps.env.CONTACT_FROM || "Imperium Website <onboarding@resend.dev>";
  const VISITOR_FROM = deps.env.AUTOREPLY_FROM || deps.env.CONTACT_FROM;
  const canMailVisitor = !!VISITOR_FROM && !/onboarding@resend\.dev/.test(VISITOR_FROM);

  if (estimate) {
    // The visitor's own copy goes from a verified sender only; Resend's test sender can't reach them.
    if (!canMailVisitor) return fail("Emailing estimates isn't switched on yet. Please book a review instead.", 503);
    const sentToday = await countRecipient(deps, email);
    if (sentToday === null) return fail(UNAVAILABLE, 503);
    if (sentToday > RECIPIENT_DAILY_LIMIT) {
      return fail("We've already emailed that address today. Please try again tomorrow.", 429);
    }
    const lines = estimateLines(estimate);
    const text = [
      `Hi ${name},`,
      "",
      "Here is the leakage estimate you made on imperium-bi.co.uk/leakage. It is an estimate, so check it before relying on it.",
      "",
      ...lines,
      "",
      "To check it against your records, book a leakage review: https://imperium-bi.co.uk/contact?topic=Leakage%20review",
      "",
      "Best regards,",
      "Andrew Hoyle",
      "Imperium Business Intelligence Ltd",
    ].join("\n");
    const html =
      `<div style="font-family:Arial,sans-serif;font-size:14px;color:#222;line-height:1.6"><p>Hi ${esc(name)},</p>` +
      "<p>Here is the leakage estimate you made on imperium-bi.co.uk/leakage. It is an estimate, so check it before relying on it.</p>" +
      `<ul>${lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` +
      '<p>To check it against your records, <a href="https://imperium-bi.co.uk/contact?topic=Leakage%20review">book a leakage review</a>.</p>' +
      "<p>Best regards,<br><strong>Andrew Hoyle</strong><br>Imperium Business Intelligence Ltd</p></div>";
    const sent = await deps.send({ from: VISITOR_FROM!, to: email, replyTo: TO, subject: "Your leakage estimate", html, text });
    if (!(sent instanceof Response) || !sent.ok) {
      console.error("Resend (leakage) error", sent instanceof Response ? await sent.text().catch(() => "") : "no-key");
      return fail("Could not send it. Please try again shortly.", 502);
    }
    const stamp = new Date(deps.now()).toISOString();
    await Promise.allSettled([
      deps.send({
        from: FROM,
        to: TO,
        replyTo: email,
        subject: `Leakage estimate: ${name}`,
        text: [
          `${name} (${email}) emailed themselves an estimate.`,
          "",
          ...lines,
          ...(campaignText ? ["", `Campaign: ${campaignText}`] : []),
        ].join("\n"),
        html:
          `<p>${esc(name)} (${esc(email)}) emailed themselves an estimate.</p><ul>${lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` +
          (campaignText ? `<p>Campaign: ${esc(campaignText)}</p>` : ""),
      }),
      deps.notify(`📉 Leakage estimate emailed to ${name} (${email})\n${lines[1]}`),
      (async () => {
        const len = await deps.redis(["RPUSH", "leads", JSON.stringify({ t: stamp, type: "leakage", name, email, estimate: lines, ...(campaign ? { campaign } : {}) })]);
        if (typeof len === "number" && len > 1000) await deps.redis(["LTRIM", "leads", -1000, -1]);
      })(),
    ]);
    return json({ ok: true });
  }

  const rows: [string, string][] = (
    [
      ["Name", name],
      ["Email", email],
      isBooking ? ["Topic", topic] : null,
      isBooking ? ["Preferred date", date] : null,
      isBooking ? ["Preferred time", time] : null,
      ["Message", message],
      campaignText ? ["Campaign", campaignText] : null,
    ].filter(Boolean) as [string, string][]
  ).map(([k, v]) => [k, v || "—"]);

  const subject = isBooking ? `Booking request — ${name}` : `Website enquiry — ${name}`;
  const text = rows.map(([k, v]) => `${k}: ${v}`).join("\n");
  const html =
    `<h2 style="font-family:Arial,sans-serif;color:#0C1018">${isBooking ? "New booking request" : "New website enquiry"}</h2>` +
    '<table style="font-family:Arial,sans-serif;font-size:14px;border-collapse:collapse">' +
    rows
      .map(
        ([k, v]) =>
          `<tr><td style="padding:4px 16px 4px 0;color:#666;vertical-align:top"><strong>${esc(k)}</strong></td>` +
          `<td style="padding:4px 0;white-space:pre-wrap">${esc(v)}</td></tr>`,
      )
      .join("") +
    "</table>";

  const resp = await deps.send({ from: FROM, to: TO, replyTo: email, subject, html, text });
  if (!(resp instanceof Response) || !resp.ok) {
    const detail = resp instanceof Response ? await resp.text().catch(() => "") : "no-key";
    console.error("Resend (notify) error", detail);
    return fail("Could not send your message. Please email us directly.", 502);
  }

  // Best-effort extras
  const stamp = new Date(deps.now()).toISOString();
  const alertText =
    `${isBooking ? "📅 Booking request" : "✉️ New enquiry"} from ${name} (${email})` +
    (isBooking && topic ? `\nTopic: ${topic}` : "") +
    (isBooking && (date || time) ? `\nWhen: ${date || "—"} ${time || ""}`.trim() : "") +
    (!isBooking && message ? `\n${message.slice(0, 300)}` : "");
  const jobs: Promise<unknown>[] = [deps.notify(alertText)];
  jobs.push(
    (async () => {
      const record = JSON.stringify({
        t: stamp,
        type: isBooking ? "booking" : "enquiry",
        name,
        email,
        topic,
        date,
        time,
        message,
        ...(campaign ? { campaign } : {}),
      });
      const len = await deps.redis(["RPUSH", "leads", record]);
      if (typeof len === "number" && len > 1000) await deps.redis(["LTRIM", "leads", -1000, -1]);
    })(),
  );

  // The auto-reply goes to the typed address: only within that address's daily cap.
  if (canMailVisitor) {
    const sentToday = await countRecipient(deps, email);
    if (sentToday !== null && sentToday <= RECIPIENT_DAILY_LIMIT) {
      const arText =
        `Hi ${name},\n\nThanks for reaching out to Imperium Business Intelligence. ` +
        `We've received your ${isBooking ? "booking request" : "message"} and will be in touch within one business day.\n\n` +
        `Best regards,\nAndrew Hoyle\nImperium Business Intelligence Ltd\nandrew.hoyle@imperium-bi.co.uk`;
      const arHtml =
        `<div style="font-family:Arial,sans-serif;font-size:14px;color:#222;line-height:1.6"><p>Hi ${esc(name)},</p>` +
        `<p>Thanks for reaching out to Imperium Business Intelligence. We've received your ${isBooking ? "booking request" : "message"} and will be in touch within one business day.</p>` +
        `<p style="margin-top:20px">Best regards,<br><strong>Andrew Hoyle</strong><br>Imperium Business Intelligence Ltd<br>` +
        `<a href="mailto:andrew.hoyle@imperium-bi.co.uk">andrew.hoyle@imperium-bi.co.uk</a></p></div>`;
      jobs.push(
        deps
          .send({
            from: VISITOR_FROM!,
            to: email,
            replyTo: TO,
            subject: isBooking ? "We've got your booking request" : "Thanks for getting in touch",
            html: arHtml,
            text: arText,
          })
          .catch((e) => console.error("auto-reply error", e)),
      );
    }
  }

  await Promise.allSettled(jobs);
  return json({ ok: true });
}
