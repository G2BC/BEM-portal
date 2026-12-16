type PrerenderContext = {
  url: string;
};

type HeadElement = {
  type: "meta" | "link" | "script";
  props: Record<string, string>;
  children?: string;
};

const ROUTES = [
  "/",
  "/pt",
  "/pt/explorar",
  "/pt/busca",
  "/pt/sobre",
  "/pt/publicacoes",
  "/pt/distribuicao",
  "/pt/contato",
  "/pt/colaboradores",
  "/en",
  "/en/explorar",
  "/en/busca",
  "/en/sobre",
  "/en/publicacoes",
  "/en/distribuicao",
  "/en/contato",
  "/en/colaboradores",
];

const TITLES: Record<string, string> = {
  "/": "BEM - Banco de dados sobre cogumelos comestíveis do Brasil",
  "/pt": "BEM - Banco de dados sobre cogumelos comestíveis do Brasil",
  "/pt/explorar": "Explorar os dados - BEM",
  "/pt/busca": "Buscar espécies - BEM",
  "/pt/sobre": "Sobre o projeto - BEM",
  "/pt/publicacoes": "Publicações - BEM",
  "/pt/distribuicao": "Mapa de Distribuição - BEM",
  "/pt/contato": "Contato - BEM",
  "/pt/colaboradores": "Colaboradores - BEM",
  "/en": "BEM - Brazilian edible mushrooms database",
  "/en/explorar": "Explore the data - BEM",
  "/en/busca": "Search species - BEM",
  "/en/sobre": "About the project - BEM",
  "/en/publicacoes": "Publications - BEM",
  "/en/distribuicao": "Distribution Map - BEM",
  "/en/contato": "Contact - BEM",
  "/en/colaboradores": "Contributors - BEM",
};

const DESCRIPTIONS: Record<string, string> = {
  "/": "Plataforma de divulgação científica sobre cogumelos comestíveis do Brasil com informações taxonômicas, distribuição e publicações",
  "/pt":
    "Plataforma de divulgação científica sobre cogumelos comestíveis do Brasil com informações taxonômicas, distribuição e publicações",
  "/pt/explorar":
    "Painel com a classificação, os anos de descrição, as categorias BEM, os estados e os ambientes das espécies, com filtros cruzados e downloads",
  "/pt/busca":
    "Catálogo para buscar espécies de cogumelos comestíveis do Brasil por classificação e filtros",
  "/pt/sobre": "Conheça objetivos, equipe e contexto científico do projeto BEM",
  "/pt/publicacoes": "Acesse publicações e referências científicas relacionadas ao projeto",
  "/pt/distribuicao":
    "Mapa dos estados e dos registros de ocorrência das espécies, com filtros por categoria BEM e década de descrição",
  "/pt/contato": "Envie dúvidas e contribua com novas informações científicas",
  "/pt/colaboradores": "Conheça as pessoas e instituições que constroem o BEM",
  "/en":
    "Scientific outreach platform about Brazilian edible mushrooms with taxonomy, distribution and publications",
  "/en/explorar":
    "Dashboard of the classification, description years, BEM categories, states and habitats of the species, with linked filters and downloads",
  "/en/busca":
    "Catalog to search Brazilian edible mushroom species with filters and classification",
  "/en/sobre": "Learn about the goals, team and scientific context behind BEM",
  "/en/publicacoes": "Browse publications and scientific references related to the project",
  "/en/distribuicao":
    "Map of the states and occurrence records of the species, with filters by BEM category and description decade",
  "/en/contato": "Send questions and contribute new scientific information",
  "/en/colaboradores": "Meet the people and institutions building BEM",
};

const BASE_URL = (import.meta.env.VITE_SITE_URL?.trim() || "https://bem.uneb.br").replace(
  /\/+$/,
  ""
);

const BREADCRUMB_LABELS = {
  pt: {
    home: "Início",
    explorar: "Explorar os dados",
    busca: "Buscar espécies",
    sobre: "Sobre o projeto",
    publicacoes: "Publicações",
    distribuicao: "Mapa de Distribuição",
    contato: "Contato",
    colaboradores: "Colaboradores",
  },
  en: {
    home: "Home",
    explorar: "Explore the data",
    busca: "Search species",
    sobre: "About the project",
    publicacoes: "Publications",
    distribuicao: "Distribution Map",
    contato: "Contact",
    colaboradores: "Contributors",
  },
} as const;

function normalizeRoute(url: string) {
  if (!url) return "/";
  const pathOnly = url.split("?")[0].split("#")[0];
  if (!pathOnly || pathOnly === "/") return "/";
  return pathOnly.replace(/\/+$/, "");
}

function getLanguagePaths(route: string) {
  if (route === "/") {
    return { ptPath: "/pt", enPath: "/en", xDefaultPath: "/" };
  }

  if (route.startsWith("/pt")) {
    const suffix = route.slice(3);
    return {
      ptPath: route,
      enPath: `/en${suffix}`,
      xDefaultPath: route,
    };
  }

  if (route.startsWith("/en")) {
    const suffix = route.slice(3);
    return {
      ptPath: `/pt${suffix}`,
      enPath: route,
      xDefaultPath: `/pt${suffix}`,
    };
  }

  return { ptPath: "/pt", enPath: "/en", xDefaultPath: "/" };
}

function absoluteUrl(pathname: string) {
  return pathname === "/" ? BASE_URL : `${BASE_URL}${pathname}`;
}

function getRouteLanguage(route: string) {
  return route.startsWith("/en") ? "en" : "pt";
}

function buildWebPageSchema(canonical: string, title: string, description: string, lang: string) {
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: title,
    description,
    inLanguage: lang,
    url: canonical,
    isPartOf: {
      "@type": "WebSite",
      name: "BEM",
      url: BASE_URL,
    },
  };
}

function buildBreadcrumbSchema(route: string) {
  const locale = getRouteLanguage(route);
  const labels = BREADCRUMB_LABELS[locale];
  const localePrefix = locale === "en" ? "/en" : "/pt";

  const itemListElement: Array<{
    "@type": "ListItem";
    position: number;
    name: string;
    item: string;
  }> = [
    {
      "@type": "ListItem",
      position: 1,
      name: labels.home,
      item: absoluteUrl(route === "/" ? "/" : localePrefix),
    },
  ];

  if (route === "/" || route === "/pt" || route === "/en") {
    return {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement,
    };
  }

  const segments = route.split("/").filter(Boolean);
  const contentSegments =
    segments[0] === "pt" || segments[0] === "en" ? segments.slice(1) : segments;
  let currentPath = localePrefix;

  for (const segment of contentSegments) {
    currentPath = `${currentPath}/${segment}`;
    const name =
      labels[segment as keyof typeof labels] ??
      segment.replace(/-/g, " ").replace(/^\w/, (char) => char.toUpperCase());

    itemListElement.push({
      "@type": "ListItem",
      position: itemListElement.length + 1,
      name,
      item: absoluteUrl(currentPath),
    });
  }

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement,
  };
}

export async function prerender({ url }: PrerenderContext) {
  const route = normalizeRoute(url);
  const title = TITLES[route] ?? TITLES["/"];
  const description = DESCRIPTIONS[route] ?? DESCRIPTIONS["/"];
  const lang = route.startsWith("/en") ? "en" : "pt-BR";
  const ogLocale = lang === "en" ? "en_US" : "pt_BR";
  const ogLocaleAlternate = lang === "en" ? "pt_BR" : "en_US";
  const canonical = absoluteUrl(route);
  const { ptPath, enPath, xDefaultPath } = getLanguagePaths(route);

  const webPageSchema = buildWebPageSchema(canonical, title, description, lang);
  const breadcrumbSchema = buildBreadcrumbSchema(route);

  const elements = new Set<HeadElement>([
    { type: "meta", props: { name: "title", content: title } },
    { type: "meta", props: { name: "description", content: description } },
    { type: "link", props: { rel: "canonical", href: canonical } },
    { type: "link", props: { rel: "alternate", hreflang: "pt-BR", href: absoluteUrl(ptPath) } },
    { type: "link", props: { rel: "alternate", hreflang: "en", href: absoluteUrl(enPath) } },
    {
      type: "link",
      props: { rel: "alternate", hreflang: "x-default", href: absoluteUrl(xDefaultPath) },
    },
    { type: "meta", props: { property: "og:url", content: canonical } },
    { type: "meta", props: { property: "og:site_name", content: "BEM" } },
    { type: "meta", props: { property: "og:title", content: title } },
    { type: "meta", props: { property: "og:description", content: description } },
    { type: "meta", props: { property: "og:locale", content: ogLocale } },
    { type: "meta", props: { property: "og:locale:alternate", content: ogLocaleAlternate } },
    { type: "meta", props: { name: "twitter:url", content: canonical } },
    { type: "meta", props: { name: "twitter:title", content: title } },
    { type: "meta", props: { name: "twitter:description", content: description } },
    {
      type: "script",
      props: { type: "application/ld+json" },
      children: JSON.stringify(webPageSchema),
    },
    {
      type: "script",
      props: { type: "application/ld+json" },
      children: JSON.stringify(breadcrumbSchema),
    },
  ]);

  return {
    // Não injeta conteúdo no #root para evitar mudança visual na hidratação.
    html: "",
    links: new Set(ROUTES),
    data: { route },
    head: {
      lang,
      title,
      elements,
    },
  };
}
