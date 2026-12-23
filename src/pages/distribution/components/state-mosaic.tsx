import { ChartTooltip } from "@/components/data-viz/chart-tooltip";
import { STATE_TILES } from "@/components/data-viz/constants";
import { DashboardPanel } from "@/components/data-viz/dashboard-panel";
import { useChartTooltip } from "@/components/data-viz/use-chart-tooltip";
import { CLASSIFICATION_COLORS, type Classification } from "@/constants/bem_classifications";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";
import { CATEGORIES, ZERO_FILL } from "../constants";
import type { DistributionPageState } from "../useDistributionPage";
import { hasOtherFilters } from "../utils";
import { markProps } from "./mark-props";
import { StateTip } from "./state-tip";

type StateMosaicProps = Pick<
  DistributionPageState,
  | "states"
  | "counts"
  | "filters"
  | "filtered"
  | "toggle"
  | "stateName"
  | "speciesText"
  | "formatNumber"
  | "formatPercent"
  | "tables"
  | "downloadTable"
> & { className?: string };

/** One equal tile per state, roughly where it is on the map: small states stay visible. */
export function StateMosaic({
  states,
  counts,
  filters,
  filtered,
  toggle,
  stateName,
  speciesText,
  formatNumber,
  formatPercent,
  tables,
  downloadTable,
  className,
}: StateMosaicProps) {
  const { t } = useTranslation();
  const tooltip = useChartTooltip();
  const others = hasOtherFilters(filters, "uf");
  const selecting = filters.uf.size > 0;

  return (
    <DashboardPanel
      tone="light"
      title={t("distribution_page.mosaic.title")}
      description={t("distribution_page.mosaic.description")}
      table={tables.mosaic}
      filtered={filtered}
      onDownloadTable={(spec, format) => downloadTable(spec, format)}
      className={className}
    >
      <div
        role="group"
        aria-label={t("distribution_page.mosaic.aria")}
        className="grid grid-cols-6 grid-rows-[repeat(8,auto)] gap-1 lg:gap-1.5"
      >
        {states.map((uf) => {
          const [column, row] = STATE_TILES[uf] ?? [0, 0];
          const count = counts.byState[uf];
          const active = filters.uf.has(uf);
          const mix: Record<string, number> = {};
          for (const item of count.list) if (item.bem) mix[item.bem] = (mix[item.bem] ?? 0) + 1;
          const codes = CATEGORIES.filter((code) => mix[code]);
          const name = stateName(uf);
          return (
            <button
              key={uf}
              type="button"
              aria-pressed={active}
              aria-label={`${name}: ${speciesText(count.n)}${
                others
                  ? ` ${t("distribution_page.tip.of_total", { total: formatNumber(count.full) })}`
                  : ""
              }${codes.length ? `; ${codes.map((code) => `${code} ${formatNumber(mix[code])}`).join(", ")}` : ""}.`}
              style={{ gridColumn: column + 1, gridRow: row + 1 }}
              className={cn(
                "flex min-h-[52px] min-w-0 flex-col justify-between gap-1 rounded-md border border-[#e5e5e5] bg-white px-1.5 pb-1.5 pt-[5px] text-left hover:border-[#a3a3a3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary lg:min-h-16",
                active && "border-2 border-[#131313] px-[5px] pb-[5px] pt-1 hover:border-[#131313]",
                selecting && !active && "opacity-45"
              )}
              {...markProps(
                tooltip,
                () => (
                  <StateTip
                    name={name}
                    uf={uf}
                    count={count}
                    showTotal={others}
                    showShare={filters.bem.size > 0}
                    active={active}
                    speciesText={speciesText}
                    formatNumber={formatNumber}
                    formatPercent={formatPercent}
                  />
                ),
                () => toggle("uf", uf)
              )}
            >
              <span className="flex items-baseline justify-between gap-1">
                <span className={cn("text-[13px] font-bold", !count.n && "text-[#a1a1a1]")}>
                  {uf}
                </span>
                <span
                  className={cn(
                    "text-[13px] font-semibold tabular-nums",
                    !count.n && "text-[#a1a1a1]"
                  )}
                >
                  {formatNumber(count.n)}
                  {others && (
                    <span className="font-normal text-[#737373]">/{formatNumber(count.full)}</span>
                  )}
                </span>
              </span>
              <span className="hidden truncate text-[11.5px] text-[#737373] lg:block">{name}</span>
              <span
                aria-hidden="true"
                className="flex h-2 gap-0.5 overflow-hidden rounded-sm"
                style={{ background: ZERO_FILL }}
              >
                {codes.map((code) => (
                  <i
                    key={code}
                    className="block min-w-0.5 shadow-[inset_0_0_0_1px_rgba(19,19,19,0.12)]"
                    style={{
                      flexGrow: mix[code],
                      background: CLASSIFICATION_COLORS[code as Classification],
                    }}
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <div
        aria-hidden="true"
        className="mt-3 flex flex-wrap gap-x-3.5 gap-y-1 text-[12.5px] text-[#737373]"
      >
        {CATEGORIES.map((code) => (
          <span key={code} className="inline-flex items-center gap-[5px]">
            <i
              className="h-2.5 w-3 rounded-sm shadow-[inset_0_0_0_1px_rgba(19,19,19,0.14)]"
              style={{ background: CLASSIFICATION_COLORS[code as Classification] }}
            />
            {code}
          </span>
        ))}
      </div>
      <ChartTooltip tip={tooltip.tip} />
    </DashboardPanel>
  );
}
