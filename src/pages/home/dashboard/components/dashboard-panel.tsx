import { cn } from "@/lib/utils";
import { useId, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

interface DashboardPanelProps {
  title: string;
  description?: string;
  /** Rendered under the description (breadcrumbs, mode switches). */
  extraHead?: ReactNode;
  /** Accessible alternative to the chart. */
  table?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * Dark panel for charts encoded with BEM colours: on #131313 every BEM colour keeps
 * at least 3:1 contrast. Primary is reserved for focus and selection.
 */
export function DashboardPanel({
  title,
  description,
  extraHead,
  table,
  children,
  className,
}: DashboardPanelProps) {
  const { t } = useTranslation();
  const [showTable, setShowTable] = useState(false);
  const titleId = useId();

  return (
    <section
      aria-labelledby={titleId}
      className={cn("min-w-0 rounded-lg bg-[#131313] p-5 text-white", className)}
    >
      <div className="mb-4 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 id={titleId} className="text-xl font-bold leading-tight">
            {title}
          </h3>
          {description && (
            <p className="mt-1.5 max-w-[75ch] text-sm leading-5 text-[#a1a1a1]">{description}</p>
          )}
        </div>
        {table && (
          <button
            type="button"
            aria-pressed={showTable}
            onClick={() => setShowTable((value) => !value)}
            className={cn(
              "h-8 shrink-0 rounded-md border px-3 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
              showTable
                ? "border-white bg-white text-[#131313]"
                : "border-white/25 bg-transparent text-white hover:bg-[#242424]"
            )}
          >
            {showTable
              ? t("home.dashboard.panel.show_chart")
              : t("home.dashboard.panel.show_table")}
          </button>
        )}
      </div>
      {extraHead}
      {showTable && table ? <div className="max-h-[420px] overflow-auto">{table}</div> : children}
    </section>
  );
}
