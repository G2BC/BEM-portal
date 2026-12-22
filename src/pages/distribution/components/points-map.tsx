import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import type { ObservationSource } from "@/api/species/types/IObservation";
import { DashboardPanel } from "@/components/data-viz/dashboard-panel";
import { cn } from "@/lib/utils";
import L from "leaflet";
import "leaflet.markercluster";
import { Maximize2, Minimize2 } from "lucide-react";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import {
  INATURALIST_NEEDS_ID_COLOR,
  INATURALIST_RESEARCH_COLOR,
  MAP_MAX_BOUNDS,
  NO_STATE,
  OSM_TILE_URL,
  POINT_SOURCES,
} from "../constants";
import { STATE_FEATURES } from "../geometry";
import type { MapPoint } from "../types";
import type { DistributionPageState } from "../useDistributionPage";
import { approximateSvg, areaIcon, clusterIcon, pointIcon, shapeOf, shapeSvg } from "./point-icons";
import { PointPopup } from "./point-popup";

type Basemap = "vector" | "osm";
type PointMarker = L.Marker & { options: L.MarkerOptions & { source: ObservationSource } };

const VECTOR_STYLE: L.PathOptions = {
  fillColor: "#f1f1f1",
  fillOpacity: 1,
  color: "#bdbdbd",
  weight: 0.8,
};
const OVER_TILES_STYLE: L.PathOptions = { fillOpacity: 0, color: "#737373", weight: 1 };

/** Rows of the points table view; 33,000 rows took 3.4 s and 300,000 DOM nodes. */
const POINTS_TABLE_ROWS = 500;

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

type PointsMapProps = Pick<
  DistributionPageState,
  "points" | "species" | "filters" | "filtered" | "stateName" | "formatNumber" | "downloadTable"
> & { className?: string };

export function PointsMap({
  points,
  species,
  filters,
  filtered,
  stateName,
  formatNumber,
  downloadTable,
  className,
}: PointsMapProps) {
  const { t } = useTranslation();
  const shellRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const clusterRef = useRef<L.MarkerClusterGroup | null>(null);
  const areasRef = useRef<L.LayerGroup | null>(null);
  const statesRef = useRef<L.GeoJSON | null>(null);
  const tilesRef = useRef<L.TileLayer | null>(null);
  const markersRef = useRef(new Map<number, PointMarker>());
  const [activeSources, setActiveSources] = useState<Set<ObservationSource>>(
    () => new Set(POINT_SOURCES.map((item) => item.key))
  );
  const [basemap, setBasemap] = useState<Basemap>("vector");
  const [fullscreen, setFullscreen] = useState(false);
  const [openPopup, setOpenPopup] = useState<{ point: MapPoint; element: HTMLElement } | null>(
    null
  );

  // Labels read inside Leaflet callbacks, which outlive a render.
  const labels = useRef({ t, formatNumber, species });
  labels.current = { t, formatNumber, species };

  // --- map, once -----------------------------------------------------------------------

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const reduced = reducedMotion();
    const map = L.map(container, {
      zoomSnap: 0.5,
      minZoom: 3,
      maxZoom: 14,
      scrollWheelZoom: false,
      zoomAnimation: !reduced,
      fadeAnimation: !reduced,
      markerZoomAnimation: !reduced,
      maxBounds: MAP_MAX_BOUNDS,
    });
    map.attributionControl.setPrefix(false);
    statesRef.current = L.geoJSON(STATE_FEATURES.collection, {
      interactive: false,
      style: VECTOR_STYLE,
      attribution: labels.current.t("distribution_page.points.attribution_ibge"),
    }).addTo(map);
    map.fitBounds(statesRef.current.getBounds(), { padding: [16, 16], animate: false });

    const cluster = L.markerClusterGroup({
      chunkedLoading: true,
      chunkProgress: (processed, total) => {
        if (processed < total) return;
        const state = layerState.current;
        state.adding = false;
        if (state.pending) {
          state.pending = false;
          window.setTimeout(() => reconcileRef.current(), 0);
        }
      },
      showCoverageOnHover: false,
      spiderfyOnMaxZoom: true,
      disableClusteringAtZoom: 12,
      maxClusterRadius: (zoom) => (zoom < 6 ? 64 : 48),
      animate: !reduced,
      iconCreateFunction: (group) => {
        const sources = group
          .getAllChildMarkers()
          .map((marker) => (marker as PointMarker).options.source);
        const { t: translate, formatNumber: format } = labels.current;
        const count = sources.length;
        const label =
          count >= 1000
            ? translate("distribution_page.points.thousands", {
                value: (count / 1000).toLocaleString(undefined, { maximumFractionDigits: 1 }),
              })
            : format(count);
        return clusterIcon(
          sources,
          label,
          translate("distribution_page.points.cluster_aria", { count, value: format(count) })
        );
      },
    });
    map.addLayer(cluster);
    clusterRef.current = cluster;
    areasRef.current = L.layerGroup().addTo(map);

    map.on("popupclose", () => setOpenPopup(null));
    mapRef.current = map;

    const markers = markersRef.current;
    return () => {
      map.remove();
      mapRef.current = null;
      clusterRef.current = null;
      areasRef.current = null;
      statesRef.current = null;
      tilesRef.current = null;
      markers.clear();
    };
  }, []);

  // --- markers for the visible points ---------------------------------------------------

  // Deferred: a filter click first re-renders and paints the charts; the points layer, its
  // counts and legend follow in a lower-priority render (rebuilding the clusters of tens of
  // thousands of markers used to hold the charts' repaint for up to 0.8 s).
  const visiblePoints = useDeferredValue(points.visible);
  const visibleClusters = useDeferredValue(points.clusters);

  const shownPoints = useMemo(
    () => visiblePoints.filter((point) => activeSources.has(point.source)),
    [visiblePoints, activeSources]
  );

  // Points grouped by species, built once per data load: a filter adds or removes whole
  // species, so only the markers of the species that changed are touched.
  const pointsBySpecies = useMemo(() => {
    const index = new Map<number, MapPoint[]>();
    for (const point of points.all) {
      let list = index.get(point.species);
      if (!list) index.set(point.species, (list = []));
      list.push(point);
    }
    return index;
  }, [points.all]);
  const selectedSpecies = useDeferredValue(points.selectedSpecies);

  const markerFor = useCallback((point: MapPoint) => {
    const markers = markersRef.current;
    let marker = markers.get(point.id);
    if (!marker) {
      const name = labels.current.species[point.species]?.name ?? "";
      const sourceName = labels.current.t(`species_page.observations.source_${point.source}`);
      marker = L.marker([point.lat, point.lon], {
        icon: pointIcon(point.source, point.quality, point.obscured),
        keyboard: true,
        title: point.obscured
          ? labels.current.t("distribution_page.points.marker_title_obscured", {
              species: name,
              source: sourceName,
            })
          : labels.current.t("distribution_page.points.marker_title", {
              species: name,
              source: sourceName,
            }),
        source: point.source,
      } as L.MarkerOptions) as PointMarker;
      const target = point;
      marker.bindPopup(
        () => {
          const element = document.createElement("div");
          setOpenPopup({ point: target, element });
          return element;
        },
        { minWidth: 200, maxWidth: 200, autoPanPadding: [12, 12] }
      );
      markers.set(point.id, marker);
    }
    return marker;
  }, []);

  // What the layer shows now, what it should show, and whether a chunked add is running
  // (markercluster cannot cancel one: an update during it waits until it ends).
  const layerState = useRef({
    shown: new Set<number>(),
    sources: null as Set<ObservationSource> | null,
    index: null as Map<number, MapPoint[]> | null,
    adding: false,
    pending: false,
  });
  const reconcileRef = useRef<() => void>(() => {});
  reconcileRef.current = () => {
    const cluster = clusterRef.current;
    const state = layerState.current;
    if (!cluster) return;
    if (state.adding) {
      state.pending = true;
      return;
    }
    const markersOf = (speciesList: Iterable<number>) => {
      const out: L.Marker[] = [];
      for (const speciesAt of speciesList) {
        for (const point of pointsBySpecies.get(speciesAt) ?? []) {
          if (activeSources.has(point.source)) out.push(markerFor(point));
        }
      }
      return out;
    };
    const next = new Set<number>();
    for (const speciesAt of pointsBySpecies.keys()) {
      if (selectedSpecies[speciesAt]) next.add(speciesAt);
    }
    const add = (layers: L.Marker[]) => {
      if (!layers.length) return;
      state.adding = true;
      cluster.addLayers(layers); // chunkProgress clears `adding` when the last chunk is in
    };
    const sameBase = state.sources === activeSources && state.index === pointsBySpecies;
    const removed = sameBase ? markersOf([...state.shown].filter((s) => !next.has(s))) : [];
    const kept = sameBase ? [...state.shown].filter((s) => next.has(s)) : [];
    if (!sameBase || removed.length > markersOf(kept).length) {
      // Most markers go: rebuilding from the ones that stay is cheaper than removing.
      cluster.clearLayers();
      add(markersOf(next));
    } else {
      if (removed.length) cluster.removeLayers(removed);
      add(markersOf([...next].filter((s) => !state.shown.has(s))));
    }
    state.shown = next;
    state.sources = activeSources;
    state.index = pointsBySpecies;
  };

  useEffect(() => {
    reconcileRef.current();
  }, [pointsBySpecies, selectedSpecies, activeSources, markerFor]);

  // Threatened species under clusters_only: approximate areas with a count, no popup.
  useEffect(() => {
    const areas = areasRef.current;
    if (!areas) return;
    areas.clearLayers();
    for (const area of visibleClusters) {
      const name = labels.current.species[area.species]?.name ?? "";
      L.marker([area.lat, area.lon], {
        icon: areaIcon(
          formatNumber(area.count),
          t("distribution_page.points.area_aria", {
            count: area.count,
            value: formatNumber(area.count),
            species: name,
          })
        ),
        keyboard: false,
        interactive: false,
      }).addTo(areas);
    }
  }, [visibleClusters, formatNumber, t]);

  // --- framing: the selected states, or Brazil ---------------------------------------------

  const ufKey = [...filters.uf].sort().join(",");
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const fit = () => {
      // Leaflet ignores a fitBounds issued during a zoom animation, so a second state
      // selected quickly left the map framed on the first one: wait for that zoom to end.
      if ((map as L.Map & { _animatingZoom?: boolean })._animatingZoom) {
        map.off("zoomend", fit);
        map.once("zoomend", fit);
        return;
      }
      const ufs = ufKey.split(",").filter((uf) => uf && uf !== NO_STATE);
      const features = ufs.map((uf) => STATE_FEATURES.byState[uf]).filter(Boolean);
      const bounds = L.geoJSON(
        features.length ? { type: "FeatureCollection", features } : STATE_FEATURES.collection
      ).getBounds();
      map.fitBounds(bounds, { padding: [16, 16], animate: !reducedMotion(), maxZoom: 9 });
    };
    fit();
    return () => {
      map.off("zoomend", fit);
    };
  }, [ufKey]);

  // --- basemap ------------------------------------------------------------------------

  useEffect(() => {
    const map = mapRef.current;
    const states = statesRef.current;
    if (!map || !states) return;
    if (basemap === "osm") {
      tilesRef.current ??= L.tileLayer(OSM_TILE_URL, {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      });
      tilesRef.current.addTo(map);
      states.setStyle(OVER_TILES_STYLE);
    } else {
      if (tilesRef.current) map.removeLayer(tilesRef.current);
      states.setStyle(VECTOR_STYLE);
    }
  }, [basemap]);

  // --- fullscreen ---------------------------------------------------------------------

  useEffect(() => {
    const onChange = () => {
      setFullscreen(document.fullscreenElement === shellRef.current);
      window.setTimeout(() => mapRef.current?.invalidateSize(), 80);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void shellRef.current?.requestFullscreen?.();
  };

  // The popup grows when its details arrive; Leaflet only auto-pans when it opens (and
  // popup.update() would rebuild the content), so pan by the overflow once it has grown.
  const panPopupIntoView = useCallback(() => {
    window.requestAnimationFrame(() => {
      const map = mapRef.current;
      const popupElement = openPopup?.element.closest(".leaflet-popup");
      if (!map || !popupElement) return;
      const mapBox = map.getContainer().getBoundingClientRect();
      const box = popupElement.getBoundingClientRect();
      const pad = 12;
      const dx =
        box.left < mapBox.left + pad
          ? box.left - mapBox.left - pad
          : box.right > mapBox.right - pad
            ? box.right - mapBox.right + pad
            : 0;
      const dy = box.top < mapBox.top + pad ? box.top - mapBox.top - pad : 0;
      if (dx || dy) map.panBy([dx, dy], { animate: !reducedMotion() });
    });
  }, [openPopup]);

  // --- texts ---------------------------------------------------------------------------

  const sourceCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const point of visiblePoints) counts[point.source] = (counts[point.source] ?? 0) + 1;
    return counts;
  }, [visiblePoints]);
  const obscuredCount = visiblePoints.filter((point) => point.obscured).length;
  const clusterRecords = visibleClusters.reduce((sum, area) => sum + area.count, 0);

  const ufs = [...filters.uf];
  let caption: string | null = null;
  if (ufs.length === 1 && ufs[0] === NO_STATE) {
    caption = t("distribution_page.points.caption_no_state");
  } else if (ufs.length) {
    const names = ufs.map((uf) =>
      uf === NO_STATE ? t("distribution_page.points.no_state_short") : stateName(uf)
    );
    const list =
      names.length > 1
        ? `${names.slice(0, -1).join(", ")} ${t("distribution_page.or")} ${names[names.length - 1]}`
        : names[0];
    caption = t("distribution_page.points.caption", { states: list });
  }

  const { table: buildTable } = points;
  const table = useCallback(() => buildTable(activeSources), [buildTable, activeSources]);
  const empty = !points.isLoading && !points.isError && points.total === 0;
  const policyNote =
    points.policy === "all" ? null : t(`distribution_page.points.policy.${points.policy}`);

  return (
    <DashboardPanel
      tone="light"
      headingLevel={2}
      title={t("distribution_page.points.title")}
      description={t("distribution_page.points.description")}
      table={table}
      tableRowLimit={POINTS_TABLE_ROWS}
      filtered={filtered}
      onDownloadTable={(spec, format) =>
        downloadTable(spec, format, [t("distribution_page.points.note_obscured")])
      }
      className={className}
    >
      {policyNote && (
        <p className="mb-3 border-l-[3px] border-primary bg-[#fff4f1] px-3 py-2 text-[13.5px] leading-[19px]">
          {policyNote}
        </p>
      )}
      <div
        className="mb-3 flex flex-wrap items-center gap-2"
        role="group"
        aria-label={t("distribution_page.points.sources")}
      >
        {POINT_SOURCES.map((item) => {
          const on = activeSources.has(item.key);
          const count = sourceCounts[item.key] ?? 0;
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={on}
              disabled={!count}
              onClick={() =>
                setActiveSources((current) => {
                  const next = new Set(current);
                  if (next.has(item.key)) next.delete(item.key);
                  else next.add(item.key);
                  return next;
                })
              }
              className={cn(
                "inline-flex min-h-8 items-center gap-1.5 rounded-md border border-[#d4d4d4] bg-white px-2.5 text-[13px] font-semibold disabled:cursor-default disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                !on && "bg-[#fafafa] text-[#737373] [&_svg]:opacity-35"
              )}
            >
              <span dangerouslySetInnerHTML={{ __html: shapeSvg(item.shape, item.color) }} />
              <span>{t(`species_page.observations.source_${item.key}`)}</span>
              <span className="font-normal tabular-nums text-[#737373]">{formatNumber(count)}</span>
            </button>
          );
        })}
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span id="basemap-label" className="text-[13px] text-[#737373]">
          {t("distribution_page.points.basemap")}
        </span>
        <div
          role="group"
          aria-labelledby="basemap-label"
          className="inline-flex overflow-hidden rounded-md border border-[#d4d4d4]"
        >
          {(["vector", "osm"] as const).map((kind, index) => (
            <button
              key={kind}
              type="button"
              aria-pressed={basemap === kind}
              onClick={() => setBasemap(kind)}
              className={cn(
                "min-h-8 bg-white px-2.5 text-[13px] font-semibold aria-pressed:bg-[#131313] aria-pressed:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
                index > 0 && "border-l border-[#d4d4d4]"
              )}
            >
              {t(`distribution_page.points.basemap_${kind}`)}
            </button>
          ))}
        </div>
      </div>
      {caption && <p className="mb-2 text-sm font-semibold">{caption}</p>}
      <div
        ref={shellRef}
        className="relative isolate h-[380px] overflow-hidden rounded-md border border-[#e5e5e5] bg-[#fafafa] lg:h-[470px] [&:fullscreen]:h-full [&:fullscreen]:rounded-none [&_.leaflet-popup-content_p]:m-0 [&_.bem-point-icon]:border-0 [&_.bem-point-icon]:bg-transparent"
      >
        <div
          ref={containerRef}
          role="region"
          aria-label={t("distribution_page.points.map_aria")}
          className="absolute inset-0 bg-[#fafafa] font-sans"
        />
        <button
          type="button"
          aria-pressed={fullscreen}
          aria-label={
            fullscreen
              ? t("distribution_page.points.fullscreen_exit")
              : t("distribution_page.points.fullscreen_enter")
          }
          title={
            fullscreen
              ? t("distribution_page.points.fullscreen_exit")
              : t("distribution_page.points.fullscreen_enter")
          }
          onClick={toggleFullscreen}
          className="absolute right-2.5 top-2.5 z-[800] grid h-[34px] w-[34px] place-items-center rounded border-2 border-black/20 bg-white bg-clip-padding hover:bg-[#f4f4f4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {fullscreen ? (
            <Minimize2 className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Maximize2 className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
        {(empty || points.isError || points.isLoading) && (
          <div
            className="pointer-events-none absolute inset-x-4 bottom-4 z-[700] rounded-md bg-white/95 px-3 py-2 text-sm text-[#131313] shadow"
            role="status"
          >
            {points.isLoading
              ? t("distribution_page.points.loading")
              : points.isError
                ? t("distribution_page.points.error")
                : t("distribution_page.points.empty")}
          </div>
        )}
        {!empty &&
          !points.isLoading &&
          points.total > 0 &&
          shownPoints.length + visibleClusters.length === 0 && (
            <div
              className="pointer-events-none absolute inset-x-4 bottom-4 z-[700] rounded-md bg-white/95 px-3 py-2 text-sm text-[#131313] shadow"
              role="status"
            >
              {t("distribution_page.points.empty_filtered")}
            </div>
          )}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[13px] text-[#737373]">
        <span className="inline-flex items-center gap-1.5">
          <span
            dangerouslySetInnerHTML={{ __html: shapeSvg("circle", INATURALIST_RESEARCH_COLOR) }}
          />
          {t("distribution_page.points.legend_research")}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            dangerouslySetInnerHTML={{ __html: shapeSvg("circle", INATURALIST_NEEDS_ID_COLOR) }}
          />
          {t("distribution_page.points.legend_needs_id")}
        </span>
        {POINT_SOURCES.slice(1).map((item) => (
          <span key={item.key} className="inline-flex items-center gap-1.5">
            <span dangerouslySetInnerHTML={{ __html: shapeSvg(shapeOf(item.key), item.color) }} />
            {t(`species_page.observations.source_${item.key}`)}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span
            dangerouslySetInnerHTML={{ __html: approximateSvg(INATURALIST_RESEARCH_COLOR, 18) }}
          />
          {t("distribution_page.points.legend_obscured", { value: formatNumber(obscuredCount) })}
        </span>
        {clusterRecords > 0 && (
          <span>
            {t("distribution_page.points.legend_areas", { value: formatNumber(clusterRecords) })}
          </span>
        )}
      </div>
      {openPopup &&
        createPortal(
          <PointPopup
            point={openPopup.point}
            speciesName={species[openPopup.point.species]?.name ?? ""}
            onSettled={panPopupIntoView}
          />,
          openPopup.element
        )}
    </DashboardPanel>
  );
}
