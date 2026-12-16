import type { IDashboardSpecies } from "@/api/species";
import type { DashboardFilters } from "./types";

/** Ranks of the taxonomic classification, from phylum to species. */
export const TAXON_RANK_FIELDS = [
  "phylum",
  "class_name",
  "order",
  "family",
  "genus",
  "scientific_name",
] as const satisfies readonly (keyof IDashboardSpecies)[];

/** i18n key suffix for each depth (0 = all fungi). */
export const TAXON_RANK_KEYS = [
  "root",
  "phylum",
  "class",
  "order",
  "family",
  "genus",
  "species",
] as const;

export const GENUS_DEPTH = 5;
export const SPECIES_DEPTH = 6;

/** Placeholder for a missing rank, never shown as-is: rendered through i18n. */
export const UNKNOWN_TAXON = "__unknown__";

export const ROOT_KEY = "root";

export const INITIAL_EXPANDED = [
  ROOT_KEY,
  "root/Basidiomycota",
  "root/Basidiomycota/Agaricomycetes",
];

/**
 * URL parameters of the taxonomy tree. Kept apart from the Busca list parameters
 * (search, bem, distributions, conservation), which the /explorar redirect looks for.
 * - no: the selected group, ranks joined by ".", e.g. Basidiomycota.Agaricomycetes
 * - ramos: open branches, only the deepest open group of each, joined by ","
 */
export const TREE_PARAMS = { node: "no", branches: "ramos" } as const;
export const TAXON_PATH_SEPARATOR = ".";
export const YEARS_SEPARATOR = "-";

/**
 * URL parameter of each dashboard filter (replace, never push). None of them clashes with
 * the Busca list parameters (search, bem, distributions, conservation).
 */
export const FILTER_PARAMS = {
  taxon: TREE_PARAMS.node,
  years: "anos",
  author: "autor",
  country: "pais",
  bem: "categoria",
  habitat: "ambiente",
  state: "uf",
} as const;
export const BRANCH_SEPARATOR = ",";

/** sessionStorage prefix for the scroll position of one history entry (location.key). */
export const SCROLL_STORAGE_PREFIX = "bem:explorar:scroll:";

export const EMPTY_FILTERS: DashboardFilters = {
  taxon: null,
  years: null,
  author: null,
  country: null,
  bem: null,
  habitat: null,
  state: null,
};

/** Value of species.type_country that identifies Brazil (stored in English). */
export const BRAZIL_COUNTRY = "Brazil";
