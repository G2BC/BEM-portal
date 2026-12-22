import { cn } from "@/lib/utils";
import { useId, useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { DownloadFormat, TableSpec } from "./types";
import { DataTable } from "./data-table";
import { DownloadMenu } from "./download-menu";

interface DashboardPanelProps {
  title: string;
  description?: string;
  /**
   * "dark" for charts encoded with BEM colours: on #131313 every BEM colour keeps at
   * least 3:1 contrast. "light" for charts drawn in ink. Primary marks only focus,
   * selection and emphasis.
   */
  tone?: "dark" | "light";
  /** Rendered under the description (breadcrumbs, mode switches). */
  extraHead?: ReactNode;
  /**
   * Accessible alternative to the chart, also offered as a download. A function is only
   * called when the table is shown or downloaded, for tables that are costly to build.
   */
  table?: TableSpec | (() => TableSpec);
  /** Rows shown in the table view at most; the download always has every row. */
  tableRowLimit?: number;
  /** Whether filters are active, which names the downloaded file "filtrado". */
  filtered?: boolean;
  onDownloadTable?: (_spec: TableSpec, _format: DownloadFormat) => void;
  children: ReactNode;
  className?: string;
  /** Heading level of the title; 3 under a page section, 2 when panels are the sections. */
  headingLevel?: 2 | 3;
}

export function DashboardPanel({
  title,
  description,
  tone = "dark",
  extraHead,
  table,
  tableRowLimit,
  filtered = false,
  onDownloadTable,
  children,
  className,
  headingLevel = 3,
}: DashboardPanelProps) {
  const { t } = useTranslation();
  const [showTable, setShowTable] = useState(false);
  const titleId = useId();
  const dark = tone === "dark";
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const resolveTable = () => (typeof table === "function" ? table() : table);
  const shownTable = useMemo(
    () => (showTable && table ? (typeof table === "function" ? table() : table) : null),
    [showTable, table]
  );

  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        "min-w-0 rounded-lg p-5",
        dark ? "bg-[#131313] text-white" : "border border-[#e5e5e5] bg-white text-[#131313]",
        className
      )}
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1 basis-64">
          <Heading id={titleId} className="text-xl font-bold leading-tight">
            {title}
          </Heading>
          {description && (
            <p
              className={cn(
                "mt-1.5 max-w-[75ch] text-sm leading-5",
                dark ? "text-[#a1a1a1]" : "text-[#737373]"
              )}
            >
              {description}
            </p>
          )}
        </div>
        {table && (
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              aria-pressed={showTable}
              onClick={() => setShowTable((value) => !value)}
              className={cn(
                "h-8 shrink-0 rounded-md border px-3 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                dark
                  ? showTable
                    ? "border-white bg-white text-[#131313]"
                    : "border-white/25 bg-transparent text-white hover:bg-[#242424]"
                  : showTable
                    ? "border-[#131313] bg-[#131313] text-white"
                    : "border-[#d4d4d4] bg-white text-[#131313] hover:bg-[#f5f5f5]"
              )}
            >
              {showTable
                ? t("home.dashboard.panel.show_chart")
                : t("home.dashboard.panel.show_table")}
            </button>
            {onDownloadTable && (
              <DownloadMenu
                tone={tone}
                label={t("home.dashboard.download.table")}
                scopes={[
                  {
                    scope: filtered ? "filtered" : "all",
                    label: filtered
                      ? t("home.dashboard.download.scope_current_filtered")
                      : t("home.dashboard.download.scope_current_all"),
                  },
                ]}
                onDownload={(format) => {
                  const spec = resolveTable();
                  if (spec) onDownloadTable(spec, format);
                }}
              />
            )}
          </div>
        )}
      </div>
      {extraHead}
      {shownTable ? (
        <div className="max-h-[420px] overflow-auto">
          <DataTable spec={shownTable} tone={tone} maxRows={tableRowLimit} />
        </div>
      ) : (
        children
      )}
    </section>
  );
}
