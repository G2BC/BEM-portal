import type { IDashboardSpecies } from "@/api/species";
import {
  CLASSIFICATION_COLORS,
  CLASSIFICATIONS,
  type Classification,
} from "@/constants/bem_classifications";
import { cn } from "@/lib/utils";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { INK, MUTED, PRIMARY } from "@/components/data-viz/constants";
import type { TableSpec } from "@/components/data-viz/types";
import type { ExplorePageState } from "../useExplorePage";
import { isNewCombination } from "../utils";
import { ChartTooltip } from "@/components/data-viz/chart-tooltip";
import { DashboardPanel } from "@/components/data-viz/dashboard-panel";
import { useChartTooltip } from "@/components/data-viz/use-chart-tooltip";
import { useElementWidth } from "@/components/data-viz/use-element-width";

type YearSwarmProps = Pick<
  ExplorePageState,
  | "allSpecies"
  | "crossFiltered"
  | "fullYears"
  | "filters"
  | "setFilter"
  | "activeFilters"
  | "downloadTable"
  | "speciesHref"
>;

type ColorMode = "bem" | "type" | "combination";
const COLOR_MODES: ColorMode[] = ["bem", "type", "combination"];
const BEM_CODES = CLASSIFICATIONS.filter((code) => code.startsWith("BEM"));
const MARGIN = { left: 16, right: 16, top: 14, bottom: 30 };
const MAX_OFFSET = 150;
const DRAG_THRESHOLD = 4;

interface SwarmItem {
  species: IDashboardSpecies;
  x: number;
  cy: number;
}

/** Year axis rounded out to whole quarter-centuries around the data. */
function yearDomain(fullYears: [number, number]): [number, number] {
  return [Math.floor(fullYears[0] / 25) * 25, Math.ceil(fullYears[1] / 25) * 25];
}

/**
 * Beeswarm: dots placed on the year axis and pushed up or down until they no longer
 * overlap. The radius shrinks until the swarm fits in a reasonable height.
 */
function layoutSwarm(species: IDashboardSpecies[], width: number, domain: [number, number]) {
  const plotWidth = width - MARGIN.left - MARGIN.right;
  const x = (year: number) =>
    MARGIN.left + ((year - domain[0]) / (domain[1] - domain[0])) * plotWidth;
  const items = species
    .filter((item) => item.year != null)
    .map((item) => ({ species: item, x: x(item.year as number), offset: 0 }))
    .sort((a, b) => a.x - b.x);

  let radius = width < 640 ? 2.6 : 4;
  let maxOffset = 0;
  for (; radius >= 1.8; radius -= 0.3) {
    const diameter = 2 * radius + 0.8;
    const placed: typeof items = [];
    maxOffset = 0;
    for (const item of items) {
      const near = placed.filter((other) => item.x - other.x < diameter);
      for (let k = 0; ; k += 1) {
        const offset = k === 0 ? 0 : (k % 2 ? 1 : -1) * Math.ceil(k / 2) * diameter * 0.87;
        if (
          near.every(
            (other) => (other.x - item.x) ** 2 + (other.offset - offset) ** 2 >= diameter ** 2
          )
        ) {
          item.offset = offset;
          break;
        }
      }
      placed.push(item);
      maxOffset = Math.max(maxOffset, Math.abs(item.offset));
    }
    if (maxOffset < MAX_OFFSET) break;
  }

  const height = Math.max(160, 2 * maxOffset + 2 * radius + MARGIN.top + MARGIN.bottom + 8);
  const centre = MARGIN.top + (height - MARGIN.top - MARGIN.bottom) / 2;
  const positioned: SwarmItem[] = items.map((item) => ({
    species: item.species,
    x: item.x,
    cy: centre + item.offset,
  }));
  const yearAt = (px: number) =>
    Math.round(domain[0] + ((px - MARGIN.left) / plotWidth) * (domain[1] - domain[0]));
  return { items: positioned, radius, height, x, yearAt };
}

export function YearSwarm({
  allSpecies,
  crossFiltered,
  fullYears,
  filters,
  setFilter,
  activeFilters,
  downloadTable,
  speciesHref,
}: YearSwarmProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [mode, setMode] = useState<ColorMode>("bem");
  const [boxRef, rawWidth] = useElementWidth<HTMLDivElement>();
  const width = Math.max(300, rawWidth);
  const { tip, showAtPointer, hide } = useChartTooltip();
  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<{ from: number; to: number; moved: boolean } | null>(null);

  const domain = useMemo(() => yearDomain(fullYears ?? [1750, 2025]), [fullYears]);
  const layout = useMemo(() => layoutSwarm(allSpecies, width, domain), [allSpecies, width, domain]);
  const matching = useMemo(() => new Set(crossFiltered.years), [crossFiltered.years]);
  const years = filters.years;

  // Year inputs keep their own text while typing and apply on change.
  const [fromText, setFromText] = useState("");
  const [toText, setToText] = useState("");
  useEffect(() => {
    setFromText(years ? String(years[0]) : "");
    setToText(years ? String(years[1]) : "");
  }, [years]);

  const applyInputs = () => {
    const from = parseInt(fromText, 10);
    const to = parseInt(toText, 10);
    if (Number.isFinite(from) && Number.isFinite(to)) {
      setFilter("years", [Math.min(from, to), Math.max(from, to)]);
    } else if (!fromText && !toText) {
      setFilter("years", null);
    } else if (Number.isFinite(from) && fullYears) {
      setFilter("years", [from, fullYears[1]]);
    } else if (Number.isFinite(to) && fullYears) {
      setFilter("years", [fullYears[0], to]);
    }
  };

  const style = (species: IDashboardSpecies) => {
    if (mode === "bem") {
      return { fill: CLASSIFICATION_COLORS[species.bem as Classification] ?? "#a1a1a1" };
    }
    if (mode === "type") {
      if (species.brazilian_type) return { fill: PRIMARY };
      if (species.brazilian_type_synonym) return { fill: INK, stroke: PRIMARY, strokeWidth: 1.6 };
      return { fill: "#3a3a3a" };
    }
    return { fill: isNewCombination(species.authors) ? MUTED : "#ffffff" };
  };

  const legend: { color: string; ring?: boolean; label: string }[] =
    mode === "bem"
      ? BEM_CODES.map((code) => ({ color: CLASSIFICATION_COLORS[code], label: code }))
      : mode === "type"
        ? [
            { color: PRIMARY, label: t("home.dashboard.swarm.legend.type_t") },
            { color: INK, ring: true, label: t("home.dashboard.swarm.legend.type_ts") },
            { color: "#3a3a3a", label: t("home.dashboard.swarm.legend.type_other") },
          ]
        : [
            { color: "#ffffff", label: t("home.dashboard.swarm.legend.original") },
            { color: MUTED, label: t("home.dashboard.swarm.legend.new_combination") },
          ];

  const toLocal = (event: React.PointerEvent) => {
    const box = svgRef.current?.getBoundingClientRect();
    if (!box) return { x: 0, y: 0 };
    const scale = width / box.width;
    return { x: (event.clientX - box.left) * scale, y: (event.clientY - box.top) * scale };
  };
  const nearest = (point: { x: number; y: number }) => {
    let best: SwarmItem | null = null;
    let bestDistance = (layout.radius + 4) ** 2;
    for (const item of layout.items) {
      const distance = (item.x - point.x) ** 2 + (item.cy - point.y) ** 2;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = item;
      }
    }
    return best;
  };

  const speciesTip = (species: IDashboardSpecies) => (
    <>
      <b className="text-white">
        <i>{species.scientific_name}</i>
      </b>{" "}
      {species.authors}
      {species.year ? `, ${species.year}` : ""}
      <br />
      {t("home.dashboard.taxonomy.category", { bem: species.bem ?? "—" })}
      {species.brazilian_type && (
        <>
          <br />
          {t("home.dashboard.taxonomy.brazilian_type")}
        </>
      )}
      {species.brazilian_type_synonym && (
        <>
          <br />
          {t("home.dashboard.taxonomy.brazilian_type_synonym")}
        </>
      )}
      {!matching.has(species) && (
        <>
          <br />
          <span className="text-white/65">{t("home.dashboard.swarm.outside_filters")}</span>
        </>
      )}
    </>
  );

  const ticks: number[] = [];
  for (let year = domain[0]; year <= domain[1]; year += 25) ticks.push(year);
  const plotTop = MARGIN.top;
  const plotHeight = layout.height - MARGIN.top - MARGIN.bottom;
  const title = t("home.dashboard.swarm.title");
  const withoutYear = crossFiltered.years.filter((species) => species.year == null).length;

  const tableRows = [...crossFiltered.years]
    .filter((species) => species.year != null)
    .sort(
      (a, b) =>
        (a.year ?? 0) - (b.year ?? 0) ||
        (a.scientific_name ?? "").localeCompare(b.scientific_name ?? "")
    );
  const table: TableSpec = {
    slug: "anos-do-nome",
    title,
    columns: [
      { key: "scientific_name", label: t("home.dashboard.columns.species"), italic: true },
      { key: "authors", label: t("home.dashboard.columns.authors") },
      { key: "year", label: t("home.dashboard.swarm.column_year"), numeric: true },
      { key: "bem", label: t("home.dashboard.columns.bem") },
      { key: "brazilian_type", label: t("home.dashboard.swarm.column_type") },
      { key: "name_type", label: t("home.dashboard.swarm.column_name_type") },
    ],
    rows: tableRows.map((species) => ({
      scientific_name: species.scientific_name,
      authors: species.authors,
      year: species.year,
      bem: species.bem,
      brazilian_type: species.brazilian_type ? "T" : species.brazilian_type_synonym ? "TS" : null,
      name_type: isNewCombination(species.authors)
        ? t("home.dashboard.swarm.legend.new_combination")
        : t("home.dashboard.swarm.legend.original"),
    })),
  };

  const inputClass =
    "h-[30px] w-[72px] rounded-md border border-white/25 bg-[#242424] px-2 text-[13px] text-white focus-visible:outline-2 focus-visible:outline-primary";

  return (
    <DashboardPanel
      tone="dark"
      title={title}
      description={t("home.dashboard.swarm.description")}
      table={table}
      filtered={activeFilters.length > 0}
      onDownloadTable={downloadTable}
      extraHead={
        <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <div
            role="group"
            aria-label={t("home.dashboard.swarm.color_by")}
            className="inline-flex flex-wrap gap-1"
          >
            {COLOR_MODES.map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={mode === key}
                onClick={() => setMode(key)}
                className={cn(
                  "h-[30px] rounded-md border px-3 text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                  mode === key
                    ? "border-white bg-white text-[#131313]"
                    : "border-white/25 bg-transparent text-white hover:bg-[#242424]"
                )}
              >
                {t(`home.dashboard.swarm.modes.${key}`)}
              </button>
            ))}
          </div>
          <form
            className="inline-flex items-center gap-2 text-[13px] text-[#a1a1a1]"
            onSubmit={(event) => {
              event.preventDefault();
              applyInputs();
            }}
          >
            <span>{t("home.dashboard.swarm.period")}</span>
            <input
              type="number"
              inputMode="numeric"
              min={domain[0]}
              max={domain[1]}
              value={fromText}
              placeholder={fullYears ? String(fullYears[0]) : undefined}
              aria-label={t("home.dashboard.swarm.year_from")}
              onChange={(event) => setFromText(event.target.value)}
              onBlur={applyInputs}
              className={inputClass}
            />
            <span>{t("home.dashboard.swarm.to")}</span>
            <input
              type="number"
              inputMode="numeric"
              min={domain[0]}
              max={domain[1]}
              value={toText}
              placeholder={fullYears ? String(fullYears[1]) : undefined}
              aria-label={t("home.dashboard.swarm.year_to")}
              onChange={(event) => setToText(event.target.value)}
              onBlur={applyInputs}
              className={inputClass}
            />
            <button type="submit" className="sr-only">
              {t("home.dashboard.swarm.apply")}
            </button>
          </form>
        </div>
      }
    >
      <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-[#a1a1a1]">
        {legend.map((entry) => (
          <span key={entry.label} className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
              style={{
                background: entry.color,
                boxShadow: entry.ring ? `inset 0 0 0 2px ${PRIMARY}` : undefined,
              }}
            />
            {entry.label}
          </span>
        ))}
      </div>
      <div ref={boxRef}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${layout.height}`}
          role="img"
          aria-label={t("home.dashboard.swarm.chart_label", { count: matching.size })}
          className="block h-auto w-full touch-pan-y select-none"
          onPointerDown={(event) => {
            const { x } = toLocal(event);
            setDrag({ from: x, to: x, moved: false });
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            const point = toLocal(event);
            if (drag) {
              const moved = drag.moved || Math.abs(point.x - drag.from) > DRAG_THRESHOLD;
              setDrag({ ...drag, to: point.x, moved });
              if (moved) hide();
              return;
            }
            const item = nearest(point);
            if (item) showAtPointer(event, speciesTip(item.species));
            else hide();
          }}
          onPointerUp={(event) => {
            const point = toLocal(event);
            const current = drag;
            setDrag(null);
            if (current?.moved) {
              const a = layout.yearAt(Math.min(point.x, current.from));
              const b = layout.yearAt(Math.max(point.x, current.from));
              setFilter("years", [Math.max(domain[0], a), Math.min(domain[1], b)]);
              return;
            }
            const item = nearest(point);
            if (item?.species.scientific_name) navigate(speciesHref(item.species.scientific_name));
            else if (years) setFilter("years", null);
          }}
          onPointerCancel={() => setDrag(null)}
          onPointerLeave={() => {
            if (!drag) hide();
          }}
        >
          <g aria-hidden="true">
            {ticks.map((year) => (
              <g key={year}>
                <line
                  x1={layout.x(year)}
                  x2={layout.x(year)}
                  y1={plotTop}
                  y2={layout.height - MARGIN.bottom}
                  stroke="rgba(255,255,255,.1)"
                />
                {(year % 50 === 0 || width >= 900) && (
                  <text
                    x={layout.x(year)}
                    y={layout.height - 8}
                    textAnchor="middle"
                    fontSize={11}
                    fill="#a1a1a1"
                  >
                    {year}
                  </text>
                )}
              </g>
            ))}
          </g>
          {years && (
            <rect
              x={layout.x(years[0]) - layout.radius}
              y={plotTop - 4}
              width={Math.max(2, layout.x(years[1]) - layout.x(years[0]) + 2 * layout.radius)}
              height={plotHeight + 8}
              rx={4}
              fill="rgba(230,68,32,.12)"
              stroke={PRIMARY}
              strokeWidth={1.5}
            />
          )}
          <g>
            {layout.items.map((item, index) => {
              const on = matching.has(item.species);
              const inRange =
                !years ||
                ((item.species.year ?? 0) >= years[0] && (item.species.year ?? 0) <= years[1]);
              const mark = style(item.species);
              return (
                <circle
                  key={item.species.scientific_name ?? index}
                  cx={item.x}
                  cy={item.cy}
                  r={on ? layout.radius : layout.radius * 0.6}
                  fill={on ? mark.fill : "rgba(255,255,255,.14)"}
                  stroke={on ? mark.stroke : undefined}
                  strokeWidth={on ? mark.strokeWidth : undefined}
                  opacity={on && !inRange ? 0.3 : 1}
                />
              );
            })}
          </g>
          {drag?.moved && (
            <rect
              x={Math.min(drag.from, drag.to)}
              width={Math.abs(drag.to - drag.from)}
              y={plotTop - 4}
              height={plotHeight + 8}
              fill="rgba(230,68,32,.18)"
              stroke={PRIMARY}
            />
          )}
        </svg>
      </div>
      {withoutYear > 0 && (
        <p className="mt-2 text-xs text-[#a1a1a1]">
          {t("home.dashboard.swarm.without_year", { count: withoutYear })}
        </p>
      )}
      <ChartTooltip tip={tip} />
    </DashboardPanel>
  );
}
