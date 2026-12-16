import type { IDashboardSpecies } from "@/api/species";

export type DashboardFilterKey =
  | "taxon"
  | "years"
  | "author"
  | "country"
  | "bem"
  | "habitat"
  | "state";

export interface DashboardFilters {
  /** Names from phylum down to the selected rank (genus or species at most). */
  taxon: string[] | null;
  /** Only set when narrower than the full range of the data. */
  years: [number, number] | null;
  /** Combining author of the current name, as stored. */
  author: string | null;
  country: string | null;
  bem: string | null;
  habitat: string | null;
  state: string | null;
}

export interface TaxonNode {
  key: string;
  name: string;
  /** 0 = all fungi, 1 = phylum ... 5 = genus, 6 = species. */
  depth: number;
  value: number;
  path: string[];
  children: Map<string, TaxonNode>;
  kids: TaxonNode[];
  parent: TaxonNode | null;
  species: IDashboardSpecies | null;
}
