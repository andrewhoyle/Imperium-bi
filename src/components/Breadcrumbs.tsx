"use client";

import { usePathname } from "next/navigation";
import { JsonLd } from "@/src/components/JsonLd";
import { navSections, site } from "@/src/content/site";

/**
 * BreadcrumbList structured data for every inner page, named as the menu names it.
 * Rendered from the layout; a path the menu doesn't list (the 404 page) gets none.
 */
export function Breadcrumbs() {
  const path = usePathname();
  const page = navSections.flatMap((s) => s.links).find((l) => l.href === path);
  if (!page || path === "/") return null;
  const base = `https://${site.domain}`;
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: base },
          { "@type": "ListItem", position: 2, name: page.label, item: `${base}${path}` },
        ],
      }}
    />
  );
}
