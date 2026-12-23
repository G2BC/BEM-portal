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
