import { CLASSIFICATION_COLORS, type Classification } from "@/constants/bem_classifications";
import { hierarchy, tree, type HierarchyPointNode } from "d3-hierarchy";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { GENUS_DEPTH, ROOT_KEY, SPECIES_DEPTH, TAXON_RANK_KEYS } from "../constants";
import { INK, MUTED_DARK, PRIMARY } from "@/components/data-viz/constants";
import type { TaxonNode } from "../types";
import type { DownloadFormat, TableSpec } from "@/components/data-viz/types";
import { ChartTooltip } from "@/components/data-viz/chart-tooltip";
import { useChartTooltip } from "@/components/data-viz/use-chart-tooltip";
import { DashboardPanel } from "@/components/data-viz/dashboard-panel";
import { taxonNameText } from "../utils";
import { TaxonName } from "./taxon-name";
import type { SavedScroll } from "../useExplorePage";

interface TaxonomyTreeProps {
  focus: TaxonNode | null;
  onSelect: (_path: string[] | null) => void;
  speciesHref: (_scientificName: string) => string;
  filtered: boolean;
  onDownloadTable: (_spec: TableSpec, _format: DownloadFormat) => void;
  /** Open group keys; kept in the URL by the page. */
  expanded: Set<string>;
  onExpandedChange: (_expanded: Set<string>) => void;
  /** Called before leaving for a species page, with the tree's horizontal scroll. */
  onLeave: (_treeScrollX: number) => void;
  /** Position to restore when Back returns to this page; null on a fresh visit. */
  savedScroll: SavedScroll | null;
}

const ROW_HEIGHT = 26;
const SPECIES_RADIUS = 5;
const LABEL_GAP = 8;
const COLUMN_GAP = 28;

let measureContext: CanvasRenderingContext2D | null | undefined;

/** Rendered width of a label, so each column starts after the longest label before it. */
function textWidth(text: string, fontSize: number, fontWeight = 400): number {
  if (measureContext === undefined) {
    measureContext =
      typeof document !== "undefined" ? document.createElement("canvas").getContext("2d") : null;
  }
  if (!measureContext) return text.length * fontSize * 0.55;
  measureContext.font = `${fontWeight} ${fontSize}px "Titillium Web", sans-serif`;
  return measureContext.measureText(text).width;
}

/**
 * Collapsible tidy tree of the taxonomic classification (d3-hierarchy layout, SVG drawn
 * by React). Shows the focus group, its siblings and its subgroups; ARIA tree with a
 * roving tabindex and arrow-key navigation.
 */
export function TaxonomyTree({
  focus,
  onSelect,
  speciesHref,
  filtered,
  onDownloadTable,
  expanded,
  onExpandedChange,
  onLeave,
  savedScroll,
}: TaxonomyTreeProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const percentFormatter = useMemo(
    () => new Intl.NumberFormat(i18n.language, { style: "percent", maximumFractionDigits: 1 }),
    [i18n.language]
  );

  const wrapperRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef(new Map<string, SVGGElement>());
  const [width, setWidth] = useState(1024);
  const [activeKey, setActiveKey] = useState(ROOT_KEY);
  const [pendingFocus, setPendingFocus] = useState<string | null>(null);
  const restoredScroll = useRef<SavedScroll | null>(null);
  const { tip, showAtPointer, showAtElement, hide } = useChartTooltip();

  useEffect(() => {
    const element = wrapperRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const speciesCount = (count: number) => t("home.dashboard.rank_count.species", { count });
  const rankCount = (depth: number, count: number) =>
    t(`home.dashboard.rank_count.${TAXON_RANK_KEYS[depth]}`, { count });
  const rankLabel = (depth: number) => t(`home.dashboard.ranks.${TAXON_RANK_KEYS[depth]}`);

  // Label text of a node. The species count is shown once; the number of subgroups is
  // added only for a collapsed group above genus (for a genus it would repeat the count).
  const nodeLabel = (node: TaxonNode, open: boolean) => {
    const name =
      node.depth === 0 && width < 480
        ? t("home.dashboard.ranks.root_short")
        : taxonNameText(node.name, node.depth, t);
    const meta = node.species
      ? `${node.species.bem ?? "—"} · ${node.species.authors ?? ""}${
          node.species.year ? `, ${node.species.year}` : ""
        }`
      : `${speciesCount(node.value)}${
          !open && node.kids.length && node.depth < GENUS_DEPTH
            ? ` · ${rankCount(node.depth + 1, node.kids.length)}`
            : ""
        }`;
    return { name, meta };
  };

  const layout = useMemo(() => {
    if (!focus || !focus.value) return null;
    const top = focus.parent ?? focus;
    const radius = (value: number) => 3 + 9 * Math.sqrt(value / top.value);
    const h = hierarchy(top, (node) =>
      node === top || node === focus || expanded.has(node.key) ? node.kids : null
    );
    tree<TaxonNode>()
      .nodeSize([ROW_HEIGHT, 1])
      .separation((a, b) => (a.parent === b.parent ? 1 : 1.25))(h);
    const nodes = h.descendants() as HierarchyPointNode<TaxonNode>[];

    const labels = new Map<string, { name: string; meta: string }>();
    const columnWidth: number[] = [];
    nodes.forEach((point) => {
      const label = nodeLabel(point.data, !!point.children);
      labels.set(point.data.key, label);
      const r = point.data.species ? SPECIES_RADIUS : radius(point.data.value);
      const bold = point.data === focus || point.depth === 0 ? 700 : 400;
      const labelWidth =
        r +
        LABEL_GAP +
        textWidth(label.name, point.data.depth === 0 ? 15 : 14, bold) +
        LABEL_GAP +
        textWidth(label.meta, 12);
      columnWidth[point.depth] = Math.max(columnWidth[point.depth] ?? 0, labelWidth);
    });
    const columnStart = [0];
    columnWidth.forEach((w, depth) => {
      columnStart[depth + 1] = columnStart[depth] + w + COLUMN_GAP;
    });
    nodes.forEach((point) => {
      point.y = columnStart[point.depth];
    });

    let x0 = Infinity;
    let x1 = -Infinity;
    nodes.forEach((point) => {
      x0 = Math.min(x0, point.x);
      x1 = Math.max(x1, point.x);
    });
    const lastDepth = columnWidth.length - 1;
    const order = [...nodes].sort((a, b) => a.x - b.x);
    return {
      top,
      nodes,
      order,
      labels,
      width: columnStart[lastDepth] + columnWidth[lastDepth] + 40,
      height: x1 - x0 + ROW_HEIGHT * 2,
      offsetY: -x0 + ROW_HEIGHT,
      radius,
    };
    // nodeLabel depends only on width and on the translation function.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, expanded, width, t]);

  const pathKeys = useMemo(() => {
    const keys = new Set([ROOT_KEY]);
    let key = ROOT_KEY;
    for (const name of focus?.path ?? []) {
      key += `/${name}`;
      keys.add(key);
    }
    return keys;
  }, [focus]);

  const effectiveActiveKey =
    layout && layout.nodes.some((node) => node.data.key === activeKey)
      ? activeKey
      : (focus?.key ?? ROOT_KEY);

  // Back from a species page: once the tree is drawn, return to where the reader was.
  const hasLayout = !!layout;
  useEffect(() => {
    if (!hasLayout || !savedScroll || restoredScroll.current === savedScroll) return;
    restoredScroll.current = savedScroll;
    if (wrapperRef.current) wrapperRef.current.scrollLeft = savedScroll.treeX;
    window.scrollTo({ top: savedScroll.y, left: 0, behavior: "instant" });
  }, [hasLayout, savedScroll]);

  useEffect(() => {
    if (!pendingFocus) return;
    nodeRefs.current.get(pendingFocus)?.focus({ preventScroll: false });
    setPendingFocus(null);
  }, [pendingFocus, layout]);

  if (!focus || !layout) {
    return (
      <DashboardPanel
        title={t("home.dashboard.taxonomy.title")}
        description={t("home.dashboard.taxonomy.description")}
      >
        <p className="px-2 py-8 text-center text-[15px] text-[#a1a1a1]">
          {t("home.dashboard.taxonomy.empty")}
        </p>
      </DashboardPanel>
    );
  }

  const isFiltered = focus.depth > 0;

  const tooltipContent = (node: TaxonNode) => {
    if (node.species) {
      const species = node.species;
      return (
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
          <br />
          <span className="text-white/65">{t("home.dashboard.taxonomy.open_species")}</span>
        </>
      );
    }
    const kidsCount = node.kids.length;
    return (
      <>
        <span className="text-white/65">{rankLabel(node.depth)}</span>
        <br />
        <b className="text-white">
          <TaxonName name={node.name} depth={node.depth} />
        </b>
        <br />
        {speciesCount(node.value)}
        {node !== focus && focus.value > 0 && (
          <span className="text-white/65">
            {" "}
            (
            {t("home.dashboard.taxonomy.share", {
              percent: percentFormatter.format(node.value / focus.value),
              group: taxonNameText(focus.name, focus.depth, t),
            })}
            )
          </span>
        )}
        {node.depth === GENUS_DEPTH ? (
          <>
            {node.kids.slice(0, 6).map((kid) => (
              <span key={kid.key}>
                <br />
                <i>{kid.name}</i>
              </span>
            ))}
            {kidsCount > 6 && (
              <>
                <br />
                <span className="text-white/65">
                  {t("home.dashboard.taxonomy.more", { count: kidsCount - 6 })}
                </span>
              </>
            )}
          </>
        ) : (
          node.depth < GENUS_DEPTH && (
            <>
              <br />
              <span className="text-white/65">{rankCount(node.depth + 1, kidsCount)}</span>
            </>
          )
        )}
      </>
    );
  };

  const activate = (node: TaxonNode) => {
    setActiveKey(node.key);
    if (node.species?.scientific_name) {
      onLeave(wrapperRef.current?.scrollLeft ?? 0);
      navigate(speciesHref(node.species.scientific_name));
      return;
    }
    if (node === focus && isFiltered) {
      onSelect(node.path.slice(0, -1));
    } else if (node.depth === 0) {
      onSelect(null);
    } else {
      onSelect(node.path);
    }
    setPendingFocus(node.key);
  };

  const moveTo = (target: HierarchyPointNode<TaxonNode> | null | undefined) => {
    if (!target) return;
    setActiveKey(target.data.key);
    nodeRefs.current.get(target.data.key)?.focus();
  };

  const onKeyDown = (event: React.KeyboardEvent, point: HierarchyPointNode<TaxonNode>) => {
    const node = point.data;
    const index = layout.order.indexOf(point);
    const open = !!point.children;
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        moveTo(layout.order[index + 1]);
        break;
      case "ArrowUp":
        event.preventDefault();
        moveTo(layout.order[index - 1]);
        break;
      case "ArrowRight":
        event.preventDefault();
        if (!node.species && !open && node.kids.length) {
          onExpandedChange(new Set(expanded).add(node.key));
          setActiveKey(node.key);
          setPendingFocus(node.key);
        } else if (point.children) {
          moveTo(point.children[0]);
        }
        break;
      case "ArrowLeft":
        event.preventDefault();
        if (open && expanded.has(node.key)) {
          // Closing a group closes its open subgroups too, so they do not reopen with it.
          onExpandedChange(
            new Set(
              [...expanded].filter((key) => key !== node.key && !key.startsWith(`${node.key}/`))
            )
          );
          setActiveKey(node.key);
          setPendingFocus(node.key);
        } else {
          moveTo(point.parent);
        }
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        hide();
        activate(node);
        break;
      case "Escape":
        hide();
        break;
    }
  };

  const crumbs = [
    { label: <TaxonName name="" depth={0} />, path: null as string[] | null, key: ROOT_KEY },
    ...focus.path.map((name, index) => ({
      label: <TaxonName name={name} depth={index + 1} />,
      path: focus.path.slice(0, index + 1),
      key: `crumb-${index}`,
    })),
  ];

  const table: TableSpec = {
    slug: "classificacao",
    title: t("home.dashboard.taxonomy.table_caption", {
      group: taxonNameText(focus.name, focus.depth, t),
    }),
    columns: [
      {
        key: "group",
        label: rankLabel(Math.min(focus.depth + 1, SPECIES_DEPTH)),
        italic: focus.depth + 1 >= GENUS_DEPTH,
      },
      { key: "species", label: t("home.dashboard.columns.species_count"), numeric: true },
      { key: "percent", label: t("home.dashboard.columns.percent"), numeric: true },
    ],
    rows: focus.kids.map((kid) => ({
      group: taxonNameText(kid.name, kid.depth, t),
      species: kid.value,
      percent: Math.round((kid.value / focus.value) * 1000) / 10,
    })),
  };

  return (
    <DashboardPanel
      title={t("home.dashboard.taxonomy.title")}
      description={t("home.dashboard.taxonomy.description")}
      table={table}
      filtered={filtered}
      onDownloadTable={onDownloadTable}
      extraHead={
        <nav
          aria-label={t("home.dashboard.taxonomy.crumbs_label")}
          className="-mt-1 mb-3 flex flex-wrap items-center gap-1 text-sm"
        >
          {crumbs.map((crumb, index) => {
            const last = index === crumbs.length - 1;
            return (
              <span key={crumb.key} className="inline-flex items-center gap-1">
                {index > 0 && (
                  <span aria-hidden="true" className="text-[#555]">
                    ›
                  </span>
                )}
                {last ? (
                  <span aria-current="location" className="px-1 py-0.5 font-bold text-[#a1a1a1]">
                    {crumb.label}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelect(crumb.path)}
                    className="rounded px-1 py-0.5 font-semibold text-white underline decoration-primary decoration-2 underline-offset-[3px] hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    {crumb.label}
                  </button>
                )}
              </span>
            );
          })}
        </nav>
      }
    >
      <div ref={wrapperRef} className="overflow-x-auto [color-scheme:dark]">
        <svg
          width={layout.width}
          height={layout.height}
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          role="tree"
          aria-label={t("home.dashboard.taxonomy.tree_label")}
          className="block max-w-none font-sans"
        >
          <g transform={`translate(30,${layout.offsetY})`}>
            {layout.nodes.map((point) => {
              if (!point.parent) return null;
              const onPath = pathKeys.has(point.data.key);
              const mid = (point.parent.y + point.y) / 2;
              return (
                <path
                  key={`link-${point.data.key}`}
                  d={`M${point.parent.y},${point.parent.x}C${mid},${point.parent.x} ${mid},${point.x} ${point.y},${point.x}`}
                  fill="none"
                  stroke={onPath ? PRIMARY : "rgba(255,255,255,.22)"}
                  strokeWidth={onPath ? 2 : 1.2}
                />
              );
            })}
            {layout.nodes.map((point) => {
              const node = point.data;
              const isSpecies = !!node.species;
              const open = !!point.children;
              const selected = node === focus && isFiltered;
              const radius = isSpecies ? SPECIES_RADIUS : layout.radius(node.value);
              const bemColor = isSpecies
                ? CLASSIFICATION_COLORS[node.species?.bem as Classification]
                : undefined;
              const fill = isSpecies
                ? (bemColor ?? MUTED_DARK)
                : selected
                  ? PRIMARY
                  : open
                    ? INK
                    : MUTED_DARK;
              const { name, meta } = layout.labels.get(node.key) ?? nodeLabel(node, open);
              const ariaLabel = `${
                node.depth
                  ? `${rankLabel(node.depth)} ${taxonNameText(node.name, node.depth, t)}`
                  : name
              }, ${isSpecies ? (node.species?.bem ?? "") : speciesCount(node.value)}`;

              const mark = (
                <>
                  <circle
                    r={radius + 3}
                    fill="transparent"
                    stroke={selected ? PRIMARY : "transparent"}
                    strokeWidth={2}
                    className="group-hover:stroke-primary group-focus-visible:stroke-primary group-focus-visible:[stroke-width:2.5]"
                  />
                  <circle
                    r={radius}
                    fill={fill}
                    stroke={isSpecies ? "none" : open ? MUTED_DARK : "none"}
                    strokeWidth={1.5}
                  />
                  <text
                    x={radius + 8}
                    y={4.5}
                    fontSize={node.depth === 0 ? 15 : 14}
                    fill="#fff"
                    fontWeight={selected || node.depth === 0 ? 700 : 400}
                    stroke={INK}
                    strokeWidth={4}
                    paintOrder="stroke"
                    strokeLinejoin="round"
                    className="pointer-events-none"
                  >
                    <tspan fontStyle={node.depth >= GENUS_DEPTH ? "italic" : undefined}>
                      {name}
                    </tspan>
                    <tspan fill={MUTED_DARK} fontSize={12} dx={8}>
                      {meta}
                    </tspan>
                  </text>
                </>
              );

              return (
                <g
                  key={node.key}
                  ref={(element) => {
                    if (element) nodeRefs.current.set(node.key, element);
                    else nodeRefs.current.delete(node.key);
                  }}
                  transform={`translate(${point.y},${point.x})`}
                  role="treeitem"
                  aria-level={node.depth + 1}
                  aria-selected={selected}
                  aria-expanded={isSpecies ? undefined : open}
                  aria-label={ariaLabel}
                  tabIndex={node.key === effectiveActiveKey ? 0 : -1}
                  className="group cursor-pointer outline-none"
                  onClick={() => {
                    hide();
                    activate(node);
                  }}
                  onKeyDown={(event) => onKeyDown(event, point)}
                  onPointerMove={(event) => showAtPointer(event, tooltipContent(node))}
                  onPointerLeave={hide}
                  onFocus={(event) => {
                    setActiveKey(node.key);
                    showAtElement(event.currentTarget, tooltipContent(node));
                  }}
                  onBlur={hide}
                >
                  {node.species?.scientific_name ? (
                    // A real link, so middle-click and "open in new tab" work; a plain click
                    // is left to the treeitem, which navigates inside the app.
                    <a
                      href={speciesHref(node.species.scientific_name)}
                      tabIndex={-1}
                      onClick={(event) => {
                        if (
                          event.button !== 0 ||
                          event.metaKey ||
                          event.ctrlKey ||
                          event.shiftKey ||
                          event.altKey
                        ) {
                          event.stopPropagation();
                          return;
                        }
                        event.preventDefault();
                      }}
                    >
                      {mark}
                    </a>
                  ) : (
                    mark
                  )}
                </g>
              );
            })}
          </g>
        </svg>
      </div>
      <ChartTooltip tip={tip} />
    </DashboardPanel>
  );
}
