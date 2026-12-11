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
