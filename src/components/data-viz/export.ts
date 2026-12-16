import type { DownloadFormat, DownloadScope, TableCell, TableColumn, TableRow } from "./types";

/** Descriptive header carried by every downloaded file. */
export interface ExportMetadata {
  title: string;
  source: string;
  url: string;
  lang: string;
  exported_at: string;
  data_generated_at: string;
  scope: DownloadScope;
  filters: string[];
  total_records: number;
  citation: string[];
  license: string;
  notes: string[];
}

/** Localised labels for the metadata keys, used for the CSV comment lines. */
export type ExportLabels = Record<
  | "title"
  | "source"
  | "exported_at"
  | "data_generated_at"
  | "filters"
  | "total_records"
  | "citation"
  | "license"
  | "notes"
  | "no_filters",
  string
>;

const CSV_SEPARATOR = ";";
const CSV_NEWLINE = "\r\n";
const MULTI_VALUE_SEPARATOR = " | ";

function csvValue(value: TableCell, decimalSeparator: string): string {
  if (value == null) return "";
  if (typeof value === "number") return String(value).replace(".", decimalSeparator);
  let text = Array.isArray(value) ? value.join(MULTI_VALUE_SEPARATOR) : value;
  // A text cell starting with = + - @ would run as a formula in spreadsheet programs.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[";\r\n#]/.test(text) || /^\s|\s$/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function commentLine(text: string): string {
  // Metadata lines start with "#"; line breaks inside a value would break the file.
  return `# ${text.replace(/[\r\n]+/g, " ")}`;
}

/**
 * CSV for spreadsheets in Portuguese: UTF-8 with BOM, ";" separator, CRLF line ends,
 * multiple values joined by " | ", metadata as "#" lines above the header.
 */
export function buildCsv(
  metadata: ExportMetadata,
  labels: ExportLabels,
  columns: TableColumn[],
  rows: TableRow[]
): Blob {
  // Spreadsheets set to Portuguese read "93,8" as a number and "93.8" as text.
  const decimal = metadata.lang === "pt" ? "," : ".";
  const lines = [
    commentLine(`${labels.title}: ${metadata.title}`),
    commentLine(`${labels.source}: ${metadata.source} (${metadata.url})`),
    commentLine(`${labels.exported_at}: ${metadata.exported_at}`),
    commentLine(`${labels.data_generated_at}: ${metadata.data_generated_at}`),
    commentLine(
      `${labels.filters}: ${metadata.filters.length ? metadata.filters.join("; ") : labels.no_filters}`
    ),
    commentLine(`${labels.total_records}: ${metadata.total_records}`),
    ...metadata.citation.map((line) => commentLine(`${labels.citation}: ${line}`)),
    commentLine(`${labels.license}: ${metadata.license}`),
    ...metadata.notes.map((line) => commentLine(`${labels.notes}: ${line}`)),
    columns.map((column) => csvValue(column.label, decimal)).join(CSV_SEPARATOR),
    ...rows.map((row) =>
      columns.map((column) => csvValue(row[column.key], decimal)).join(CSV_SEPARATOR)
    ),
  ];
  return new Blob(["\uFEFF", lines.join(CSV_NEWLINE), CSV_NEWLINE], {
    type: "text/csv;charset=utf-8",
  });
}

/** JSON in the shape of the official snapshot: metadata plus one object per row. */
export function buildJson(
  metadata: ExportMetadata,
  columns: TableColumn[],
  rows: TableRow[]
): Blob {
  const payload = {
    metadata: {
      ...metadata,
      fields: columns.map((column) => ({ key: column.key, label: column.label })),
    },
    data: rows.map((row) =>
      Object.fromEntries(columns.map((column) => [column.key, row[column.key] ?? null]))
    ),
  };
  return new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
}

export function exportFileName(
  slug: string,
  scope: DownloadScope,
  format: DownloadFormat,
  date: Date
): string {
  const day = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
  return `bem-${slug}-${scope === "all" ? "todas" : "filtrado"}-${day}.${format}`;
}

export function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
