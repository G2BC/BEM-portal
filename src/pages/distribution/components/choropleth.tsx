import { ChartTooltip } from "@/components/data-viz/chart-tooltip";
import { DashboardPanel } from "@/components/data-viz/dashboard-panel";
import { useChartTooltip } from "@/components/data-viz/use-chart-tooltip";
import { useElementWidth } from "@/components/data-viz/use-element-width";
import { cn } from "@/lib/utils";
import { geoConicEqualArea, geoPath } from "d3-geo";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { NO_STATE, ZERO_FILL } from "../constants";
import { STATE_FEATURES } from "../geometry";
import type { DistributionPageState } from "../useDistributionPage";
import { choroplethScale, hasOtherFilters } from "../utils";
import { markProps } from "./mark-props";
import { StateTip } from "./state-tip";

/** States smaller than this on screen get a 32 px hit circle; larger ones get their code. */
const SMALL_STATE_AREA = 700;
const LABEL_AREA = 900;

type ChoroplethProps = Pick<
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

export function Choropleth({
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
}: ChoroplethProps) {
  const { t } = useTranslation();
  const tooltip = useChartTooltip();
  const [ref, measured] = useElementWidth<HTMLDivElement>(420);
  const width = Math.max(260, Math.round(measured));
  const height = Math.round(width * 0.98);

  const shapes = useMemo(() => {
    const projection = geoConicEqualArea()
      .parallels([-2, -22])
      .rotate([54, 0])
      .fitExtent(
        [
          [4, 4],
          [width - 4, height - 4],
        ],
        STATE_FEATURES.collection
      );
    const path = geoPath(projection);
    return states
      .filter((uf) => STATE_FEATURES.byState[uf])
      .map((uf) => {
        const feature = STATE_FEATURES.byState[uf];
        const [cx, cy] = path.centroid(feature);
        const area = path.area(feature);
        return {
          uf,
          d: path(feature) ?? "",
          cx,
          cy,
          small: area < SMALL_STATE_AREA,
          label: area > LABEL_AREA,
        };
      });
  }, [states, width, height]);

  const share = filters.bem.size > 0;
  const bems = [...filters.bem].join(` ${t("distribution_page.or")} `);
  const scale = choroplethScale(counts, states, share, formatNumber);
  const selecting = filters.uf.size > 0;
  // Selected outlines are drawn last, so neighbours never cover them.
  const ordered = [...shapes].sort(
    (a, b) => Number(filters.uf.has(a.uf)) - Number(filters.uf.has(b.uf))
  );

  return (
    <DashboardPanel
      tone="light"
      headingLevel={2}
      title={
        share
          ? t("distribution_page.choropleth.title_share", { bem: bems })
          : t("distribution_page.choropleth.title")
      }
      description={
        share
          ? t("distribution_page.choropleth.description_share", { bem: bems })
          : t("distribution_page.choropleth.description")
      }
      table={tables.choropleth}
      filtered={filtered}
      onDownloadTable={(spec, format) => downloadTable(spec, format)}
      className={className}
    >
      <div ref={ref}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="block h-auto w-full overflow-visible"
          role="group"
          aria-label={t("distribution_page.choropleth.aria")}
        >
          {ordered.map((shape) => {
            const count = counts.byState[shape.uf];
            const value = scale.value(count);
            const step = scale.classOf(value);
            const active = filters.uf.has(shape.uf);
            const name = stateName(shape.uf);
            const label = share
              ? t("distribution_page.choropleth.state_aria_share", {
                  state: name,
                  share: count.base ? formatPercent(count.n / count.base) : "0%",
                  bem: bems,
                })
              : `${name}: ${speciesText(count.n)}.`;
            return (
              <g
                key={shape.uf}
                role="button"
                tabIndex={0}
                aria-pressed={active}
                aria-label={label}
                className="group cursor-pointer outline-none"
                {...markProps(
                  tooltip,
                  () => (
                    <StateTip
                      name={name}
                      uf={shape.uf}
                      count={count}
                      showTotal={hasOtherFilters(filters, "uf")}
                      showShare={share}
                      active={active}
                      speciesText={speciesText}
                      formatNumber={formatNumber}
                      formatPercent={formatPercent}
                    />
                  ),
                  () => toggle("uf", shape.uf),
                  true
                )}
              >
                <path
                  d={shape.d}
                  fill={step < 0 ? ZERO_FILL : scale.colors[step]}
                  strokeLinejoin="round"
                  className={cn(
                    "transition-[fill,opacity] duration-200 motion-reduce:transition-none",
                    active
                      ? "stroke-[#131313] [stroke-width:2.5]"
                      : step < 0
                        ? "stroke-[#d4d4d4] [stroke-width:1]"
                        : "stroke-white [stroke-width:1]",
                    !active && "group-hover:stroke-[#131313] group-hover:[stroke-width:1.5]",
                    "group-focus-visible:stroke-primary group-focus-visible:[stroke-width:3]",
                    selecting && !active && "opacity-40"
                  )}
                />
                {shape.small && (
                  <circle cx={shape.cx} cy={shape.cy} r={16} fill="transparent" stroke="none" />
                )}
                {shape.label && (
                  <text
                    x={shape.cx}
                    y={shape.cy + 4}
                    textAnchor="middle"
                    className="pointer-events-none text-[11px] font-bold"
                    fill={step < 0 ? "#a3a3a3" : scale.inks[step]}
                  >
                    {shape.uf}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-3 flex flex-wrap items-start gap-x-6 gap-y-3 text-[13px]">
        <div className="basis-full font-semibold">
          {share
            ? t("distribution_page.choropleth.legend_share", { bem: bems })
            : t("distribution_page.choropleth.legend")}
        </div>
        <div className="flex gap-0.5" aria-hidden="true">
          {scale.labels.map((label, index) => (
            <div key={label} className="flex min-w-[52px] flex-col gap-[3px]">
              <i className="block h-3 rounded-sm" style={{ background: scale.colors[index] }} />
              <span className="text-xs tabular-nums text-[#737373]">{label}</span>
            </div>
          ))}
        </div>
        <span className="inline-flex items-center gap-1.5 text-[#737373]">
          <i
            className="inline-block h-3 w-3.5 rounded-sm shadow-[inset_0_0_0_1px_#d4d4d4]"
            style={{ background: ZERO_FILL }}
          />
          {share
            ? t("distribution_page.choropleth.zero_share")
            : t("distribution_page.choropleth.zero")}
        </span>
        <button
          type="button"
          aria-pressed={filters.uf.has(NO_STATE)}
          title={t("distribution_page.choropleth.no_state_title")}
          onClick={() => toggle("uf", NO_STATE)}
          className="inline-flex min-h-8 items-center rounded-md border border-dashed border-[#a3a3a3] bg-white px-3 text-[13px] font-semibold text-[#131313] aria-pressed:border-solid aria-pressed:border-[#131313] aria-pressed:bg-[#131313] aria-pressed:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {t("distribution_page.choropleth.no_state_chip", { value: speciesText(counts.none) })}
        </button>
      </div>
      <p className="mt-3 text-[12.5px] leading-[18px] text-[#737373]">
        {t("distribution_page.geometry_source")}
      </p>
      <ChartTooltip tip={tooltip.tip} />
    </DashboardPanel>
  );
}
