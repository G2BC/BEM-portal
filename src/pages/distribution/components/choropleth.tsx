import { ChartTooltip } from "@/components/data-viz/chart-tooltip";
import { DashboardPanel } from "@/components/data-viz/dashboard-panel";
import { useChartTooltip } from "@/components/data-viz/use-chart-tooltip";
import { useElementWidth } from "@/components/data-viz/use-element-width";
import { cn } from "@/lib/utils";
import { geoConicEqualArea, geoPath } from "d3-geo";
import { useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { NO_STATE, ZERO_FILL } from "../constants";
import { STATE_FEATURES } from "../geometry";
import { LABEL_GUTTER, layoutStateLabels, measureCode, type StateLabel } from "../label-layout";
import type { DistributionPageState } from "../useDistributionPage";
import { choroplethScale, hasOtherFilters } from "../utils";
import { markProps } from "./mark-props";
import { StateTip } from "./state-tip";

/** States smaller than this on screen also get a 32 px hit circle. */
const SMALL_STATE_AREA = 700;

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

  const svgRef = useRef<SVGSVGElement>(null);
  const { shapes, labels } = useMemo(() => {
    // The right-hand gutter holds the codes of the small coastal states (label-layout.ts).
    const projection = geoConicEqualArea()
      .parallels([-2, -22])
      .rotate([54, 0])
      .fitExtent(
        [
          [4, 4],
          [width - LABEL_GUTTER, height - 4],
        ],
        STATE_FEATURES.collection
      );
    const path = geoPath(projection);
    const shapes = states
      .filter((uf) => STATE_FEATURES.byState[uf])
      .map((uf) => {
        const feature = STATE_FEATURES.byState[uf];
        const [cx, cy] = path.centroid(feature);
        const area = path.area(feature);
        return {
          uf,
          feature,
          d: path(feature) ?? "",
          cx,
          cy,
          area,
          small: area < SMALL_STATE_AREA,
        };
      });
    const fontFamily =
      typeof window !== "undefined" && svgRef.current
        ? window.getComputedStyle(svgRef.current).fontFamily
        : undefined;
    const labels = layoutStateLabels(shapes, projection, width, height, (code, size) =>
      measureCode(code, size, fontFamily)
    );
    return { shapes, labels };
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
          ref={svgRef}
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
                <StateCode
                  uf={shape.uf}
                  label={labels[shape.uf]}
                  ink={(uf) => {
                    const hostStep = scale.classOf(scale.value(counts.byState[uf]));
                    return hostStep < 0 ? "#a3a3a3" : scale.inks[hostStep];
                  }}
                />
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

/**
 * The code of a state, drawn inside the state's own button group so that a click, the
 * keyboard and the accessible name stay those of the state. Codes outside the shape get a
 * leader line and a transparent hit area of at least 24 px.
 */
function StateCode({
  uf,
  label,
  ink,
}: {
  uf: string;
  label: StateLabel | undefined;
  ink: (_uf: string) => string;
}) {
  if (!label) return null;
  const text = (fill: string, anchor: "middle" | "start") => (
    <text
      x={label.x}
      y={label.y}
      textAnchor={anchor}
      className="pointer-events-none font-bold"
      style={{ fontSize: label.size }}
      fill={fill}
    >
      {uf}
    </text>
  );
  if (label.kind === "inside") return text(ink(uf), "middle");
  const [anchor] = label.leader;
  const ruleInk = label.kind === "leader" ? ink(label.host) : "#737373";
  const width = uf.length * label.size * 0.8;
  const left = label.kind === "column" ? label.x : label.x - width / 2;
  return (
    <>
      <polyline
        points={label.leader.map((point) => point.join(",")).join(" ")}
        fill="none"
        stroke={ruleInk}
        strokeWidth={0.8}
        className="pointer-events-none"
      />
      <circle
        cx={anchor[0]}
        cy={anchor[1]}
        r={1.6}
        fill="#131313"
        className="pointer-events-none"
      />
      {text(
        label.kind === "leader" ? ink(label.host) : "#131313",
        label.kind === "column" ? "start" : "middle"
      )}
      <rect
        x={left - Math.max(4, (24 - width) / 2)}
        y={label.y - label.size * 0.72 - Math.max(4, (24 - label.size * 0.72) / 2)}
        width={Math.max(24, width + 8)}
        height={24}
        fill="transparent"
      />
    </>
  );
}
