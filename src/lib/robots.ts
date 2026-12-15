import type { MetadataRoute } from "next";

/**
 * AI training and answer-engine crawlers kept off the site. Search engines (Googlebot, Bingbot, ...) and
 * link-preview bots (facebookexternalhit, LinkedInBot, Twitterbot, Slackbot, WhatsApp, ...) are not listed:
 * they fall under the `*` rule and keep full access. Google-Extended and Applebot-Extended are opt-out
 * tokens for AI use only; they don't affect Google or Apple search.
 */
export const AI_CRAWLERS = [
  "GPTBot",
  "ChatGPT-User",
  "OAI-SearchBot",
  "ClaudeBot",
  "Claude-Web",
  "Claude-User",
  "Claude-SearchBot",
  "anthropic-ai",
  "CCBot",
  "Google-Extended",
  "Applebot-Extended",
  "PerplexityBot",
  "Perplexity-User",
  "Bytespider",
  "Amazonbot",
  "meta-externalagent",
  "meta-externalfetcher",
  "FacebookBot",
  "cohere-ai",
  "cohere-training-data-crawler",
  "Diffbot",
  "ImagesiftBot",
  "Omgilibot",
  "Omgili",
  "Timpibot",
  "YouBot",
  "AI2Bot",
  "Ai2Bot-Dolma",
  "Kangaroo Bot",
  "Scrapy",
];

export function robotsRules(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: "/api/" },
      { userAgent: AI_CRAWLERS, disallow: "/" },
    ],
    sitemap: "https://imperium-bi.co.uk/sitemap.xml",
  };
}
