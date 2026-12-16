import { ChartTooltip } from "@/components/data-viz/chart-tooltip";
import { DashboardPanel } from "@/components/data-viz/dashboard-panel";
import { useChartTooltip } from "@/components/data-viz/use-chart-tooltip";
import {
  CLASSIFICATION_COLORS,
  getClassificationTooltip,
  type Classification,
} from "@/constants/bem_classifications";
import { normalize } from "@/lib/lang";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";
import { CATEGORIES, GHOST_FILL } from "../constants";
import type { DistributionPageState } from "../useDistributionPage";
import { hasOtherFilters, passes } from "../utils";
import { markProps } from "./mark-props";

type CategoryBarsProps = Pick<
  DistributionPageState,
  | "species"
  | "filters"
  | "filtered"
  | "toggle"
  | "speciesText"
  | "formatNumber"
  | "tables"
  | "downloadTable"
> & { className?: string };

export function CategoryBars({
  species,
  filters,
  filtered,
  toggle,
  speciesText,
  formatNumber,
  tables,
  downloadTable,
  className,
}: CategoryBarsProps) {
  const { t, i18n } = useTranslation();
  const tooltip = useChartTooltip();
  const language = normalize(i18n.language);

  const count: Record<string, number> = {};
  const full: Record<string, number> = {};
  for (const code of CATEGORIES) count[code] = full[code] = 0;
  for (const item of species) {
    if (!item.bem || !(item.bem in full)) continue;
    full[item.bem] += 1;
    if (passes(item, filters, ["bem"])) count[item.bem] += 1;
  }
  const max = Math.max(1, ...Object.values(full));
  const ghost = hasOtherFilters(filters, "bem");
  const selecting = filters.bem.size > 0;

  return (
    <DashboardPanel
      tone="light"
      title={t("distribution_page.categories.title")}
      description={t("distribution_page.categories.description")}
      table={tables.categories}
      filtered={filtered}
      onDownloadTable={(spec, format) => downloadTable(spec, format)}
      className={className}
    >
      <div
        role="group"
        aria-label={t("distribution_page.categories.aria")}
        className="grid gap-0.5"
      >
        {CATEGORIES.map((code) => {
          const active = filters.bem.has(code);
          return (
            <button
              key={code}
              type="button"
              aria-pressed={active}
              aria-label={`${code}: ${speciesText(count[code])}${
                ghost
                  ? `, ${t("distribution_page.tip.of_total", { total: formatNumber(full[code]) })}`
                  : ""
              }.`}
              className={cn(
                "grid min-h-8 grid-cols-[56px_1fr_40px] items-center gap-2 rounded-md px-1 text-left hover:bg-[#f6f6f6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                active && "bg-[#f1f1f1] shadow-[inset_3px_0_0_#131313]"
              )}
              {...markProps(
                tooltip,
                () => (
                  <>
                    <b className="text-white">{code}</b>
                    <br />
                    {speciesText(count[code])}
                    {ghost && (
                      <span className="text-white/65">
                        {" "}
                        {t("distribution_page.tip.of_total", { total: formatNumber(full[code]) })}
                      </span>
                    )}
                    <div className="mt-1">
                      {getClassificationTooltip(code, language, { plural: true })}
                    </div>
                  </>
                ),
                () => toggle("bem", code)
              )}
            >
              <span
                className={cn(
                  "text-[13px] font-semibold",
                  selecting && !active && "text-[#a1a1a1]"
                )}
              >
                {code}
              </span>
              <span className="relative h-4">
                {ghost && (
                  <span
                    className="absolute inset-y-0 left-0 rounded-r"
                    style={{ width: `${(full[code] / max) * 100}%`, background: GHOST_FILL }}
                  />
                )}
                <span
                  className={cn(
                    "absolute inset-y-0 left-0 rounded-r shadow-[inset_0_0_0_1px_rgba(19,19,19,0.14)] transition-[width] duration-200 motion-reduce:transition-none",
                    selecting && !active && "opacity-35"
                  )}
                  style={{
                    width: `${Math.max(count[code] ? 0.6 : 0, (count[code] / max) * 100)}%`,
                    background: CLASSIFICATION_COLORS[code as Classification],
                  }}
                />
              </span>
              <span
                className={cn(
                  "text-right text-[13px] font-semibold tabular-nums",
                  selecting && !active && "text-[#a1a1a1]"
                )}
              >
                {formatNumber(count[code])}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-3.5 text-[12.5px] leading-[18px] text-[#737373]">
        {t("home.dashboard.download.meta.note_not_safety")}
      </p>
      <ChartTooltip tip={tooltip.tip} />
    </DashboardPanel>
  );
}
