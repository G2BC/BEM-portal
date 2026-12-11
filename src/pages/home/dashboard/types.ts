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

export type TableCell = string | number | null | string[];
export type TableRow = Record<string, TableCell>;

export interface TableColumn {
  key: string;
  label: string;
  numeric?: boolean;
  /** Genus and species names are shown in italics in the on-screen table. */
  italic?: boolean | ((_row: TableRow) => boolean);
}

/** One table: rendered under "Ver tabela" and exported as CSV or JSON. */
export interface TableSpec {
  /** File-name part, in Portuguese like the portal routes (e.g. "autores"). */
  slug: string;
  title: string;
  columns: TableColumn[];
  rows: TableRow[];
}

export type DownloadFormat = "csv" | "json";
export type DownloadScope = "all" | "filtered";
