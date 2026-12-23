import { cn } from "@/lib/utils";
import { useMemo, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { INK, MUTED_DARK, PRIMARY } from "@/components/data-viz/constants";
import { ChartTooltip } from "@/components/data-viz/chart-tooltip";
import { useChartTooltip } from "@/components/data-viz/use-chart-tooltip";

export interface BarRow {
  /** null for an aggregate row ("other countries"), which is not a filter. */
  key: string | null;
  label: ReactNode;
  /** Plain text of the label, for screen readers. */
  text: string;
  value: number;
  /** Highlighted mark (Brazil among type countries). */
  emphasis?: boolean;
  tip?: ReactNode;
}

interface BarListProps {
  rows: BarRow[];
  selected: string | null;
  onSelect: (_key: string | null) => void;
  label: string;
}

/**
 * Horizontal bars drawn in ink on a light panel. Each row is a toggle button that
 * filters the dashboard; the selected row is outlined in primary and the others dim.
 */
export function BarList({ rows, selected, onSelect, label }: BarListProps) {
  const { t, i18n } = useTranslation();
  const numberFormatter = useMemo(() => new Intl.NumberFormat(i18n.language), [i18n.language]);
  const { tip, showAtPointer, showAtElement, hide } = useChartTooltip();
  const max = Math.max(1, ...rows.map((row) => row.value));

  if (!rows.length) {
    return (
      <p className="px-2 py-8 text-center text-[15px] text-[#737373]">
        {t("home.dashboard.empty_selection")}
      </p>
    );
  }

  return (
    <>
      <ul aria-label={label} className="grid gap-0.5">
        {rows.map((row, index) => {
          const isSelected = row.key != null && row.key === selected;
          const dim = selected != null && !isSelected;
          const color = isSelected || row.emphasis ? PRIMARY : row.key == null ? MUTED_DARK : INK;
          const content = (
            <>
              <span
                className={cn(
                  "truncate text-left text-[13px]",
                  isSelected && "font-bold",
                  dim ? "text-[#737373]" : "text-[#131313]"
                )}
              >
                {row.label}
              </span>
              <span className="flex items-center gap-1.5" aria-hidden="true">
                <span
                  className="h-4 rounded-[3px]"
                  style={{
                    width: `${Math.max(1.5, (row.value / max) * 100)}%`,
                    background: color,
                    opacity: dim ? 0.22 : 1,
                  }}
                />
                <span className="text-xs tabular-nums text-[#737373]">
                  {numberFormatter.format(row.value)}
                </span>
              </span>
            </>
          );
          const accessibleLabel = `${row.text}: ${t("home.dashboard.rank_count.species", {
            count: row.value,
          })}`;
          const layout =
            "grid w-full grid-cols-[minmax(0,42%)_minmax(0,1fr)] items-center gap-2 rounded px-1.5 py-1";
          return (
            <li key={row.key ?? `aggregate-${index}`}>
              {row.key != null ? (
                <button
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={accessibleLabel}
                  onClick={() => onSelect(isSelected ? null : row.key)}
                  onPointerMove={row.tip ? (event) => showAtPointer(event, row.tip) : undefined}
                  onPointerLeave={hide}
                  onFocus={
                    row.tip ? (event) => showAtElement(event.currentTarget, row.tip) : undefined
                  }
                  onBlur={hide}
                  className={cn(
                    layout,
                    "cursor-pointer hover:bg-primary/[0.07] focus-visible:outline-2 focus-visible:outline-primary",
                    isSelected && "outline-2 outline-primary"
                  )}
                >
                  {content}
                </button>
              ) : (
                <div
                  aria-label={accessibleLabel}
                  tabIndex={row.tip ? 0 : undefined}
                  onPointerMove={row.tip ? (event) => showAtPointer(event, row.tip) : undefined}
                  onPointerLeave={hide}
                  onFocus={
                    row.tip ? (event) => showAtElement(event.currentTarget, row.tip) : undefined
                  }
                  onBlur={hide}
                  className={cn(layout, "focus-visible:outline-2 focus-visible:outline-primary")}
                >
                  {content}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <ChartTooltip tip={tip} />
    </>
  );
}
