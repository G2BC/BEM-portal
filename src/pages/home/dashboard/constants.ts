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

export const EMPTY_FILTERS: DashboardFilters = {
  taxon: null,
  years: null,
  author: null,
  country: null,
  bem: null,
  habitat: null,
  state: null,
};

/** Interaction and emphasis only (portal primary). */
export const PRIMARY = "#e64420";
export const INK = "#131313";
export const MUTED_DARK = "#a1a1a1";

/** Canonical portal address, used in the citation of downloaded files. */
export const SITE_URL = "https://bem.uneb.br";

export const MUTED = "#737373";

/** Tile-grid position [column, row] of each state, roughly following the map of Brazil. */
export const STATE_TILES: Record<string, [number, number]> = {
  RR: [1, 0],
  AP: [3, 0],
  AM: [1, 1],
  PA: [2, 1],
  MA: [3, 1],
  CE: [4, 1],
  RN: [5, 1],
  AC: [0, 2],
  RO: [1, 2],
  TO: [2, 2],
  PI: [3, 2],
  PE: [4, 2],
  PB: [5, 2],
  MT: [1, 3],
  GO: [2, 3],
  BA: [3, 3],
  SE: [4, 3],
  AL: [5, 3],
  MS: [1, 4],
  DF: [2, 4],
  MG: [3, 4],
  ES: [4, 4],
  PR: [1, 5],
  SP: [2, 5],
  RJ: [3, 5],
  SC: [1, 6],
  RS: [1, 7],
};

/** Value of species.type_country that identifies Brazil (stored in English). */
export const BRAZIL_COUNTRY = "Brazil";
