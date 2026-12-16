import {
  CLASSIFICATION_COLORS,
  CLASSIFICATIONS,
  getClassificationTooltip,
  type Classification,
} from "@/constants/bem_classifications";
import { normalize } from "@/lib/lang";
import { cn } from "@/lib/utils";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { TableSpec } from "@/components/data-viz/types";
import type { ExplorePageState } from "../useExplorePage";
import { countBy } from "../utils";
import { ChartTooltip } from "@/components/data-viz/chart-tooltip";
import { DashboardPanel } from "@/components/data-viz/dashboard-panel";
import { useChartTooltip } from "@/components/data-viz/use-chart-tooltip";
import { useElementWidth } from "@/components/data-viz/use-element-width";

type BemWaffleProps = Pick<
  ExplorePageState,
  "crossFiltered" | "filters" | "setFilter" | "activeFilters" | "downloadTable"
>;

/** BEM1 to BEM10 only: P1 and P2 are not part of the dashboard. */
const BEM_CODES = CLASSIFICATIONS.filter((code) => code.startsWith("BEM"));
const MAX_CELL = 14;
const GAP = 2;

/** One square per species, in BEM order, on the dark stage. The legend is the keyboard entry. */
export function BemWaffle({
  crossFiltered,
  filters,
  setFilter,
  activeFilters,
  downloadTable,
}: BemWaffleProps) {
  const { t, i18n } = useTranslation();
  const locale = normalize(i18n.language);
  const numberFormatter = useMemo(() => new Intl.NumberFormat(i18n.language), [i18n.language]);
  const percentFormatter = useMemo(
    () => new Intl.NumberFormat(i18n.language, { style: "percent", maximumFractionDigits: 1 }),
    [i18n.language]
  );
  const { tip, showAtPointer, showAtElement, hide } = useChartTooltip();
  const [boxRef, width] = useElementWidth<HTMLDivElement>();

  const list = crossFiltered.bem;
  const total = list.length;
  const counts = countBy(list, (species) => species.bem);
  const sorted = useMemo(
    () =>
      [...list].sort(
        (a, b) =>
          BEM_CODES.indexOf(a.bem as Classification) - BEM_CODES.indexOf(b.bem as Classification) ||
          (a.scientific_name ?? "").localeCompare(b.scientific_name ?? "")
      ),
    [list]
  );
  const title = t("home.dashboard.bem.title");

  const columns = Math.max(10, Math.floor((Math.max(280, width) + GAP) / (MAX_CELL + GAP)));
  const cell = Math.min(
    MAX_CELL,
    Math.floor((Math.max(280, width) - (columns - 1) * GAP) / columns)
  );
  const rows = Math.ceil(sorted.length / columns);
  const svgWidth = columns * (cell + GAP) - GAP;
  const svgHeight = Math.max(cell, rows * (cell + GAP) - GAP);

  const table: TableSpec = {
    slug: "categorias-bem",
    title,
    columns: [
      { key: "bem", label: t("home.dashboard.bem.column_category") },
      { key: "species", label: t("home.dashboard.columns.species_count"), numeric: true },
      { key: "percent", label: t("home.dashboard.columns.percent"), numeric: true },
    ],
    rows: BEM_CODES.map((code) => {
      const value = counts.get(code) ?? 0;
      return {
        bem: code,
        species: value,
        percent: total ? Math.round((value / total) * 1000) / 10 : 0,
      };
    }),
  };

  const legendTip = (code: Classification, value: number) => (
    <>
      <b className="text-white">{code}</b>:{" "}
      {t("home.dashboard.rank_count.species", { count: value })} (
      {percentFormatter.format(total ? value / total : 0)})
      <br />
      <span className="text-white/65">
        {getClassificationTooltip(code, locale, { plural: true })}
      </span>
    </>
  );

  const locate = (event: React.PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const scale = box.width / svgWidth;
    const column = Math.floor((event.clientX - box.left) / scale / (cell + GAP));
    const row = Math.floor((event.clientY - box.top) / scale / (cell + GAP));
    if (column < 0 || column >= columns) return undefined;
    return sorted[row * columns + column];
  };

  return (
    <DashboardPanel
      tone="dark"
      title={title}
      description={t("home.dashboard.bem.description")}
      table={table}
      filtered={activeFilters.length > 0}
      onDownloadTable={downloadTable}
    >
      <ul
        aria-label={t("home.dashboard.bem.legend_label")}
        className="mb-4 grid grid-cols-2 gap-x-3 gap-y-1.5 sm:grid-cols-5"
      >
        {BEM_CODES.map((code) => {
          const value = counts.get(code) ?? 0;
          const isSelected = filters.bem === code;
          return (
            <li key={code}>
              <button
                type="button"
                aria-pressed={isSelected}
                disabled={value === 0 && !isSelected}
                aria-label={`${code}: ${t("home.dashboard.rank_count.species", { count: value })}`}
                onClick={() => setFilter("bem", isSelected ? null : code)}
                onPointerMove={(event) => showAtPointer(event, legendTip(code, value))}
                onPointerLeave={hide}
                onFocus={(event) => showAtElement(event.currentTarget, legendTip(code, value))}
                onBlur={hide}
                className={cn(
                  "flex w-full items-center gap-2 rounded-md border px-1.5 py-1 text-left text-[13px] text-white hover:bg-[#242424] focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-default disabled:opacity-35",
                  isSelected ? "border-primary bg-[#242424]" : "border-transparent",
                  filters.bem && !isSelected && "opacity-45"
                )}
              >
                <span
                  aria-hidden="true"
                  className="h-3.5 w-3.5 shrink-0 rounded-[3px]"
                  style={{ background: CLASSIFICATION_COLORS[code] }}
                />
                <span className="font-bold">{code}</span>
                <span className="ml-auto tabular-nums text-[#a1a1a1]">
                  {numberFormatter.format(value)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div ref={boxRef}>
        {total ? (
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            role="img"
            aria-label={t("home.dashboard.bem.chart_label", { count: total })}
            className="block h-auto w-full"
            onPointerMove={(event) => {
              const species = locate(event);
              if (!species) return hide();
              showAtPointer(
                event,
                <>
                  <i>{species.scientific_name}</i>
                  <br />
                  <b className="text-white">{species.bem}</b>
                </>
              );
            }}
            onPointerLeave={hide}
          >
            {sorted.map((species, index) => (
              <rect
                key={species.scientific_name ?? index}
                x={(index % columns) * (cell + GAP)}
                y={Math.floor(index / columns) * (cell + GAP)}
                width={cell}
                height={cell}
                rx={2}
                fill={CLASSIFICATION_COLORS[species.bem as Classification] ?? "#a1a1a1"}
                opacity={filters.bem && species.bem !== filters.bem ? 0.14 : 1}
              />
            ))}
          </svg>
        ) : (
          <p className="px-2 py-8 text-center text-[15px] text-[#a1a1a1]">
            {t("home.dashboard.empty_selection")}
          </p>
        )}
      </div>
      <ChartTooltip tip={tip} />
    </DashboardPanel>
  );
}
