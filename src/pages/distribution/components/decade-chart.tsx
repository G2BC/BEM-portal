import { ChartTooltip } from "@/components/data-viz/chart-tooltip";
import { INK, MUTED, PRIMARY } from "@/components/data-viz/constants";
import { DashboardPanel } from "@/components/data-viz/dashboard-panel";
import { useChartTooltip } from "@/components/data-viz/use-chart-tooltip";
import { useElementWidth } from "@/components/data-viz/use-element-width";
import { useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { GHOST_FILL } from "../constants";
import type { DistributionPageState } from "../useDistributionPage";
import { hasOtherFilters, passes } from "../utils";
import { markProps } from "./mark-props";

/** Narrowest column: keeps every decade a >= 32 px target; the chart scrolls on phones. */
const MIN_BAND = 34;
const HEIGHT = 230;
const MARGIN = { left: 34, right: 6, top: 22, bottom: 26 };

type DecadeChartProps = Pick<
  DistributionPageState,
  | "species"
  | "decades"
  | "filters"
  | "filtered"
  | "toggle"
  | "speciesText"
  | "formatNumber"
  | "tables"
  | "downloadTable"
> & { className?: string };

export function DecadeChart({
  species,
  decades,
  filters,
  filtered,
  toggle,
  speciesText,
  formatNumber,
  tables,
  downloadTable,
  className,
}: DecadeChartProps) {
  const { t } = useTranslation();
  const tooltip = useChartTooltip();
  const [ref, available] = useElementWidth<HTMLDivElement>(960);
  const [focusIndex, setFocusIndex] = useState(0);
  const columnRefs = useRef<(SVGGElement | null)[]>([]);

  const width = Math.max(Math.round(available), decades.length * MIN_BAND + 40);
  const count = decades.map(
    (decade) =>
      species.filter((item) => item.decade === decade && passes(item, filters, ["decade"])).length
  );
  const full = decades.map((decade) => species.filter((item) => item.decade === decade).length);
  const yMax = Math.max(10, Math.ceil(Math.max(0, ...full) / 10) * 10);
  const band = (width - MARGIN.left - MARGIN.right) / Math.max(1, decades.length);
  const columnWidth = Math.min(22, band * 0.7);
  const y = (value: number) =>
    HEIGHT - MARGIN.bottom - (value / yMax) * (HEIGHT - MARGIN.bottom - MARGIN.top);
  const ghost = hasOtherFilters(filters, "decade");
  const selecting = filters.decade.size > 0;
  const labelEvery = band < 40 ? 2 : 1;
  const tallest = count.indexOf(Math.max(0, ...count));

  const barPath = (x: number, value: number) => {
    const top = y(value);
    const radius = Math.min(4, HEIGHT - MARGIN.bottom - top);
    const bottom = HEIGHT - MARGIN.bottom;
    return `M${x},${bottom}V${top + radius}Q${x},${top} ${x + radius},${top}H${x + columnWidth - radius}Q${x + columnWidth},${top} ${x + columnWidth},${top + radius}V${bottom}Z`;
  };

  const moveFocus = (event: KeyboardEvent, index: number) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    let next: number | null = null;
    if (step) next = index + step;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = decades.length - 1;
    if (next == null) return;
    event.preventDefault();
    next = Math.max(0, Math.min(decades.length - 1, next));
    setFocusIndex(next);
    columnRefs.current[next]?.focus();
  };

  return (
    <DashboardPanel
      tone="light"
      title={t("distribution_page.decades.title")}
      description={t("distribution_page.decades.description")}
      table={tables.decades}
      filtered={filtered}
      onDownloadTable={(spec, format) => downloadTable(spec, format)}
      className={className}
    >
      <p className="mb-2 text-[13px] text-[#737373] lg:hidden">
        {t("distribution_page.decades.scroll_hint")}
      </p>
      <div ref={ref} className="overflow-x-auto">
        <svg
          width={width}
          height={HEIGHT}
          viewBox={`0 0 ${width} ${HEIGHT}`}
          className="block overflow-visible"
          role="group"
          aria-label={t("distribution_page.decades.aria")}
        >
          {[0, yMax / 2, yMax].map((value) => (
            <g key={value}>
              <line
                x1={MARGIN.left}
                x2={width - MARGIN.right}
                y1={y(value)}
                y2={y(value)}
                stroke={value ? "#efefef" : "#d4d4d4"}
              />
              <text
                x={MARGIN.left - 6}
                y={y(value) + 4}
                textAnchor="end"
                className="text-[11px] tabular-nums"
                fill={MUTED}
              >
                {formatNumber(value)}
              </text>
            </g>
          ))}
          {decades.map((decade, index) => {
            const x = MARGIN.left + index * band;
            const columnX = x + (band - columnWidth) / 2;
            const active = filters.decade.has(decade);
            const range = `${decade}–${decade + 9}`;
            const totalText = ghost
              ? t("distribution_page.tip.of_total", { total: formatNumber(full[index]) })
              : "";
            const handlers = markProps(
              tooltip,
              () => (
                <>
                  <b className="text-white">{range}</b>
                  <br />
                  {speciesText(count[index])}
                  {ghost && <span className="text-white/65"> {totalText}</span>}
                </>
              ),
              () => {
                setFocusIndex(index);
                toggle("decade", decade);
              },
              true
            );
            return (
              <g
                key={decade}
                ref={(node) => {
                  columnRefs.current[index] = node;
                }}
                role="button"
                tabIndex={index === focusIndex ? 0 : -1}
                aria-pressed={active}
                aria-label={`${range}: ${speciesText(count[index])}${ghost ? `, ${totalText}` : ""}.`}
                className="group cursor-pointer outline-none"
                {...handlers}
                onKeyDown={(event) => {
                  handlers.onKeyDown(event);
                  moveFocus(event, index);
                }}
              >
                <rect
                  x={x + 1}
                  y={MARGIN.top - 14}
                  width={band - 2}
                  height={HEIGHT - MARGIN.bottom - MARGIN.top + 14}
                  rx={4}
                  className="fill-transparent group-hover:fill-[#f4f4f4]"
                />
                {ghost && full[index] > 0 && (
                  <path d={barPath(columnX, full[index])} fill={GHOST_FILL} />
                )}
                {count[index] > 0 && (
                  <path
                    d={barPath(columnX, count[index])}
                    fill={PRIMARY}
                    opacity={selecting && !active ? 0.3 : 1}
                  />
                )}
                <rect
                  x={x + 1}
                  y={MARGIN.top - 14}
                  width={band - 2}
                  height={HEIGHT - MARGIN.bottom - MARGIN.top + 14}
                  rx={4}
                  fill="none"
                  stroke={active ? INK : "none"}
                  strokeWidth={active ? 1.5 : 0}
                  className="group-focus-visible:stroke-primary group-focus-visible:[stroke-width:2]"
                />
                {index % labelEvery === 0 && (
                  <text
                    x={x + band / 2}
                    y={HEIGHT - 8}
                    textAnchor="middle"
                    className="text-[11px] tabular-nums"
                    fill={MUTED}
                  >
                    {decade}
                  </text>
                )}
              </g>
            );
          })}
          {count[tallest] > 0 && (
            <text
              x={MARGIN.left + tallest * band + band / 2}
              y={y(Math.max(count[tallest], ghost ? full[tallest] : 0)) - 6}
              textAnchor="middle"
              className="text-[11px] font-bold tabular-nums"
              fill={INK}
            >
              {formatNumber(count[tallest])}
            </text>
          )}
        </svg>
      </div>
      <ChartTooltip tip={tooltip.tip} />
    </DashboardPanel>
  );
}
