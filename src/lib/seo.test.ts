import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import sitemap from "../../app/sitemap";

const root = new URL("../../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");
const base = "https://imperium-bi.co.uk";

/** Every page folder under app/, with the title and description its metadata gives. */
const pages = readdirSync(new URL("app/", root), { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(new URL(`app/${d.name}/page.tsx`, root)))
  .map((d) => {
    const source = read(`app/${d.name}/page.tsx`);
    const meta = /pageMetadata\(\{\s*title: "([^"]+)",\s*description:\s*"([^"]+)",\s*path: "([^"]+)"/.exec(source);
    assert.ok(meta, `app/${d.name}/page.tsx sets its title, description and path with pageMetadata`);
    return { dir: `/${d.name}`, title: `${meta[1]} | Imperium BI`, description: meta[2], path: meta[3] };
  });

test("the Search Console file is served as Google gave it", () => {
  assert.equal(
    read("public/google89bdf6557228e07d.html"),
    "google-site-verification: google89bdf6557228e07d.html",
  );
});

test("titles and descriptions are unique and fit search results", () => {
  const layout = read("app/layout.tsx");
  const home = {
    dir: "/",
    path: "/",
    title: /const titleDefault = "([^"]+)"/.exec(layout)![1],
    description: /const description =\s*"([^"]+)"/.exec(layout)![1],
  };
  const all = [home, ...pages];
  for (const p of all) {
    assert.equal(p.path, p.dir, `${p.dir}: its canonical is its own address`);
    assert.ok(p.title.length <= 60, `${p.path}: title is ${p.title.length} characters`);
    assert.ok(p.description.length <= 155, `${p.path}: description is ${p.description.length} characters`);
  }
  assert.equal(new Set(all.map((p) => p.title)).size, all.length);
  assert.equal(new Set(all.map((p) => p.description)).size, all.length);
});

test("the sitemap lists every page and nothing else", () => {
  const listed = sitemap().map((e) => e.url.replace(base, "") || "/");
  assert.deepEqual([...listed].sort(), ["/", ...pages.map((p) => p.path)].sort());
});
