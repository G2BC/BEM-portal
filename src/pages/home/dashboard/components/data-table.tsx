import { cn } from "@/lib/utils";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { TableCell, TableSpec } from "../types";

interface DataTableProps {
  spec: TableSpec;
  tone: "dark" | "light";
}

/** Accessible alternative to a chart; the same rows are exported by the download menu. */
export function DataTable({ spec, tone }: DataTableProps) {
  const { t, i18n } = useTranslation();
  const numberFormatter = useMemo(
    () => new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 }),
    [i18n.language]
  );
  const border = tone === "dark" ? "border-white/10" : "border-[#e5e5e5]";

  const format = (value: TableCell) => {
    if (value == null || value === "") return "—";
    if (Array.isArray(value)) return value.join(", ");
    return typeof value === "number" ? numberFormatter.format(value) : value;
  };

  if (!spec.rows.length) {
    return (
      <p
        className={cn(
          "px-2 py-8 text-center text-[15px]",
          tone === "dark" ? "text-[#a1a1a1]" : "text-[#737373]"
        )}
      >
        {t("home.dashboard.empty_selection")}
      </p>
    );
  }

  return (
    <table className="w-full border-collapse text-sm">
      <caption className="sr-only">{spec.title}</caption>
      <thead>
        <tr>
          {spec.columns.map((column) => (
            <th
              key={column.key}
              scope="col"
              className={cn(
                "border-b px-2 py-1.5 font-semibold",
                border,
                column.numeric ? "text-right" : "text-left"
              )}
            >
              {column.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {spec.rows.map((row, index) => (
          <tr key={index}>
            {spec.columns.map((column) => {
              const italic =
                typeof column.italic === "function" ? column.italic(row) : column.italic;
              const content = format(row[column.key]);
              return (
                <td
                  key={column.key}
                  className={cn(
                    "border-b px-2 py-1.5",
                    border,
                    column.numeric && "text-right tabular-nums"
                  )}
                >
                  {italic && content !== "—" ? <i>{content}</i> : content}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
