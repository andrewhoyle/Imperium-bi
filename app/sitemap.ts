import type { MetadataRoute } from "next";

const base = "https://imperium-bi.co.uk";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [
    "",
    "/finance",
    "/data-bi",
    "/ai",
    "/fractional",
    "/ecosystem",
    "/leakage",
    "/why-us",
    "/about",
    "/contact",
    "/privacy",
    "/terms",
  ];
  return routes.map((r) => ({
    url: `${base}${r}`,
    changeFrequency: r === "/privacy" || r === "/terms" ? "yearly" : "monthly",
    priority: r === "" ? 1 : 0.7,
  }));
}
