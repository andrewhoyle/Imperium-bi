import assert from "node:assert/strict";
import { test } from "node:test";

import { AI_CRAWLERS, robotsRules } from "./robots";

const rules = () => {
  const r = robotsRules().rules;
  return Array.isArray(r) ? r : [r];
};

test("AI crawlers are disallowed from the whole site", () => {
  const ai = rules().find((r) => Array.isArray(r.userAgent));
  assert.ok(ai);
  assert.equal(ai.disallow, "/");
  for (const bot of ["GPTBot", "ClaudeBot", "CCBot", "Google-Extended", "PerplexityBot", "Bytespider", "meta-externalagent"]) {
    assert.ok(AI_CRAWLERS.includes(bot), bot);
  }
});

test("search engines and link-preview bots are never in the blocked list", () => {
  const keep = [
    "Googlebot", "Bingbot", "DuckDuckBot", "Applebot", "YandexBot",
    "facebookexternalhit", "Facebot", "LinkedInBot", "Twitterbot", "Slackbot", "Slack-ImgProxy",
    "WhatsApp", "TelegramBot", "Discordbot", "Pinterestbot", "redditbot",
  ];
  const blocked = AI_CRAWLERS.map((b) => b.toLowerCase());
  for (const bot of keep) assert.ok(!blocked.includes(bot.toLowerCase()), bot);
  const all = rules().find((r) => r.userAgent === "*");
  assert.equal(all?.allow, "/");
  assert.equal(all?.disallow, "/api/");
});
