import assert from "node:assert/strict";
import { resolve } from "node:path";
import { after, test } from "node:test";
import { createServer } from "vite";

const vite = await createServer({
  configFile: false,
  envFile: false,
  resolve: { alias: { "@": resolve("src") } },
  esbuild: { jsx: "automatic" },
  server: { middlewareMode: true, watch: null, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
after(() => vite.close());

const { render } = await vite.ssrLoadModule("/tests/renderTaxonomy.mjs");
const { prerender } = await vite.ssrLoadModule("/src/prerender.ts");

test("preserves current API citations and basionym in a collapsed disclosure", async () => {
  const html = await render({
    scientific_name: null,
    taxonomy: {
      synonyms: "Beta Example [MB#1]\r\nAlpha Example [MB#2]",
      basionym: "Original [MB#3]",
    },
  });
  assert.match(html, /<details(?![^>]* open)/);
  assert.match(html, /Ver sinônimos/);
  assert.match(html, /Alpha Example \[MB#2\].*Beta Example \[MB#1\]/s);
  assert.match(html, /Original \[MB#3\].*Basiônimo/s);
});

test("prefers structured names, preserves authors and Brazilian type marker", async () => {
  const html = await render(
    {
      scientific_name: null,
      taxonomy: {
        synonyms: "Outdated",
        basionym: "Old base",
        nomenclature: {
          synonyms: [
            { scientific_name: "New name", authors: "Author", is_brazilian_type_synonym: true },
          ],
          basionym: { scientific_name: "New base", authors: null },
        },
      },
    },
    "en"
  );
  assert.match(html, /<em>New name<\/em> Author/);
  assert.match(html, /Brazilian Type Synonym/);
  assert.match(html, /New base.*Basionym/s);
  assert.doesNotMatch(html, /Outdated|Old base/);
});

test("omits the card when no taxonomy or country is available", async () => {
  assert.equal(await render({ taxonomy: null }), "");
  assert.equal(await render({ taxonomy: { synonyms: "  ", basionym: null } }), "");
  assert.equal(await render({ taxonomy: { nomenclature: { synonyms: [], basionym: null } } }), "");
});

test("retains a country or lineage without an empty synonyms control", async () => {
  const html = await render({ taxonomy: null, type_country: "Chile" });
  assert.match(html, /Chile/);
  assert.doesNotMatch(html, /<details/);
  assert.match(await render({ taxonomy: { kingdom: "Fungi" } }), /Fungi/);
});

test("ignores missing names and a basionym equal to the current name", async () => {
  const html = await render({
    scientific_name: "Current name",
    taxonomy: {
      nomenclature: {
        synonyms: [null, { scientific_name: null }, { scientific_name: "  " }],
        basionym: { scientific_name: " current NAME " },
      },
    },
  });
  assert.equal(html, "");
});

test("uses the new Portuguese wording in prerendered home metadata", async () => {
  for (const url of ["/", "/pt"]) {
    const { head } = await prerender({ url });
    assert.match(head.title, /cogumelos comestíveis do Brasil/);
    for (const key of ["description", "og:title", "og:description", "twitter:title"]) {
      const meta = [...head.elements].find(({ props }) => (props.property ?? props.name) === key);
      assert.match(meta.props.content, /cogumelos comestíveis do Brasil/);
    }
  }
});
