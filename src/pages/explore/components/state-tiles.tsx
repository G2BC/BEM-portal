import { CLASSIFICATIONS } from "@/constants/bem_classifications";
import { cn } from "@/lib/utils";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { INK, PRIMARY, STATE_TILES } from "@/components/data-viz/constants";
import type { TableSpec } from "@/components/data-viz/types";
import type { ExplorePageState } from "../useExplorePage";
import { countBy } from "../utils";
import { ChartTooltip } from "@/components/data-viz/chart-tooltip";
import { DashboardPanel } from "@/components/data-viz/dashboard-panel";
import { useChartTooltip } from "@/components/data-viz/use-chart-tooltip";

type StateTilesProps = Pick<
  ExplorePageState,
  "crossFiltered" | "filters" | "setFilter" | "activeFilters" | "downloadTable" | "stateLabel"
>;

/** One square per state on a grid that follows the shape of Brazil; shade = species. */
export function StateTiles({
  crossFiltered,
  filters,
  setFilter,
  activeFilters,
  downloadTable,
  stateLabel,
}: StateTilesProps) {
  const { t, i18n } = useTranslation();
  const numberFormatter = useMemo(() => new Intl.NumberFormat(i18n.language), [i18n.language]);
  const { tip, showAtPointer, showAtElement, hide } = useChartTooltip();
  const list = crossFiltered.state;
  const counts = countBy(list, (species) => species.distributions);
  const max = Math.max(1, ...counts.values());
  const title = t("home.dashboard.states.title");

  const table: TableSpec = {
    slug: "estados",
    title,
    columns: [
      { key: "state", label: t("home.dashboard.states.column_state") },
      { key: "uf", label: t("home.dashboard.states.column_uf") },
      { key: "species", label: t("home.dashboard.columns.species_count"), numeric: true },
    ],
    rows: Object.keys(STATE_TILES)
      .map((uf) => ({ state: stateLabel(uf), uf, species: counts.get(uf) ?? 0 }))
      .sort((a, b) => b.species - a.species || a.state.localeCompare(b.state)),
  };

  const tooltip = (uf: string, count: number) => {
    const byBem = countBy(
      list.filter((species) => species.distributions.includes(uf)),
      (species) => species.bem
    );
    return (
      <>
        <b className="text-white">{stateLabel(uf)}</b>
        <br />
        {t("home.dashboard.rank_count.species", { count })}
        {count > 0 && (
          <>
            <br />
            {CLASSIFICATIONS.filter((code) => byBem.get(code)).map((code) => (
              <span key={code} className="mr-2 inline-block">
                <span className="text-white/65">{code}</span> {byBem.get(code)}
              </span>
            ))}
          </>
        )}
      </>
    );
  };

  return (
    <DashboardPanel
      tone="light"
      title={title}
      description={t("home.dashboard.states.description")}
      table={table}
      filtered={activeFilters.length > 0}
      onDownloadTable={downloadTable}
    >
      <ul
        aria-label={t("home.dashboard.states.list_label")}
        className="mx-auto grid max-w-[380px] grid-cols-6 gap-1"
      >
        {Object.entries(STATE_TILES).map(([uf, [column, row]]) => {
          const count = counts.get(uf) ?? 0;
          const isSelected = filters.state === uf;
          const alpha = count ? 0.14 + 0.86 * (count / max) : 0;
          const light = !isSelected && alpha <= 0.5;
          return (
            <li
              key={uf}
              style={{ gridColumn: column + 1, gridRow: row + 1 }}
              className="aspect-square"
            >
              <button
                type="button"
                aria-pressed={isSelected}
                aria-label={`${stateLabel(uf)}: ${t("home.dashboard.rank_count.species", { count })}`}
                onClick={() => setFilter("state", isSelected ? null : uf)}
                onPointerMove={(event) => showAtPointer(event, tooltip(uf, count))}
                onPointerLeave={hide}
                onFocus={(event) => showAtElement(event.currentTarget, tooltip(uf, count))}
                onBlur={hide}
                className={cn(
                  "relative flex h-full w-full flex-col items-center justify-center rounded-md bg-[#f5f5f5] leading-tight hover:outline-2 hover:outline-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary",
                  isSelected && "outline-2 outline-[#131313]"
                )}
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-md"
                  style={{
                    background: isSelected ? PRIMARY : INK,
                    opacity: isSelected ? 1 : alpha,
                  }}
                />
                <span
                  aria-hidden="true"
                  className={cn(
                    "relative text-[11px] font-bold sm:text-[13px]",
                    light ? "text-[#131313]" : isSelected ? "text-[#131313]" : "text-white"
                  )}
                >
                  {uf}
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "relative text-[10px] tabular-nums sm:text-[12px]",
                    light ? "text-[#131313]" : isSelected ? "text-[#131313]" : "text-white"
                  )}
                >
                  {numberFormatter.format(count)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs text-[#737373]">
        <span>1</span>
        <span
          aria-hidden="true"
          className="h-2.5 w-28 rounded-sm"
          style={{ background: `linear-gradient(90deg, rgba(19,19,19,.14), ${INK})` }}
        />
        <span>{t("home.dashboard.rank_count.species", { count: max })}</span>
        <span className="ml-3 inline-flex items-center gap-2 whitespace-nowrap">
          <span
            aria-hidden="true"
            className="inline-block h-2.5 w-2.5 rounded-sm"
            style={{ background: PRIMARY }}
          />
          {t("home.dashboard.states.selected_legend")}
        </span>
      </div>
      <ChartTooltip tip={tip} />
    </DashboardPanel>
  );
}
