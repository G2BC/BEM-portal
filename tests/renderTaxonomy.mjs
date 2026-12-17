import { readFileSync } from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createInstance } from "i18next";
import { I18nextProvider } from "react-i18next";
import { MemoryRouter, Routes, Route } from "react-router";
import { TaxonomyCard } from "@/pages/species/components/taxonomyCard";
import { useSpeciesPage } from "@/pages/species/useSpeciesPage";
import { speciesKeys } from "@/api/query-keys";

function CardFromQuery() {
  const { dados } = useSpeciesPage();
  return h(TaxonomyCard, { species: dados });
}

export async function render(species, lang = "pt") {
  const i18n = createInstance();
  const resources = JSON.parse(readFileSync(`src/locales/${lang}.json`, "utf8"));
  await i18n.init({ lng: lang, resources: { [lang]: resources } });
  const client = new QueryClient();
  client.setQueryData(speciesKeys.detail("sample"), { id: 1, ...species });
  const route = h(Route, { path: "/:lang/:species", element: h(CardFromQuery) });
  const router = h(MemoryRouter, { initialEntries: [`/${lang}/sample`] }, h(Routes, null, route));
  return renderToStaticMarkup(
    h(I18nextProvider, { i18n }, h(QueryClientProvider, { client }, router))
  );
}
