import { speciesKeys } from "@/api/query-keys";
import { fetchDashboardStatistics, fetchOccurrencePoints } from "@/api/species";
import { SITE_URL } from "@/components/data-viz/constants";
import {
  buildCsv,
  buildJson,
  exportFileName,
  saveBlob,
  type ExportLabels,
  type ExportMetadata,
} from "@/components/data-viz/export";
import type { DownloadFormat, TableSpec } from "@/components/data-viz/types";
import { BRAZIL_STATE_NAMES } from "@/constants/brazil-states";
import { DEFAULT_LOCALE, normalize } from "@/lib/lang";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router";
import { CATEGORIES, DIMENSIONS, NO_STATE } from "./constants";
import type {
  DistributionFilters,
  FilterDimension,
  MapCluster,
  MapPoint,
  MapSpecies,
} from "./types";
import {
  byTileOrder,
  decadeRange,
  emptyFilters,
  hasFilters,
  passes,
  stateCounts,
  toggleValue,
} from "./utils";

export function useDistributionPage() {
  const { t } = useTranslation();
  const { lang } = useParams();
  const locale = lang ?? DEFAULT_LOCALE;
  const language = normalize(locale);

  const statistics = useQuery({
    queryKey: speciesKeys.dashboardStatistics(),
    queryFn: ({ signal }) => fetchDashboardStatistics(signal),
    staleTime: 1000 * 60 * 30,
  });
  const points = useQuery({
    queryKey: speciesKeys.occurrencePoints(),
    queryFn: ({ signal }) => fetchOccurrencePoints(signal),
    staleTime: 1000 * 60 * 30,
  });

  const [filters, setFilters] = useState<DistributionFilters>(emptyFilters);

  const numberFormat = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const percentFormat = useMemo(
    () => new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 }),
    [locale]
  );
  const formatNumber = useCallback((value: number) => numberFormat.format(value), [numberFormat]);
  const formatPercent = useCallback(
    (value: number) => percentFormat.format(value),
    [percentFormat]
  );
  const speciesText = useCallback(
    (count: number) =>
      t("distribution_page.species_count", { count, value: numberFormat.format(count) }),
    [t, numberFormat]
  );

  const species = useMemo<MapSpecies[]>(
    () =>
      (statistics.data?.species ?? []).map((item) => ({
        name: item.scientific_name ?? "",
        bem: item.bem,
        year: item.year,
        decade: item.year == null ? null : Math.floor(item.year / 10) * 10,
        ufs: item.distributions.length ? item.distributions : [NO_STATE],
      })),
    [statistics.data]
  );

  const states = useMemo(() => {
    const codes = (statistics.data?.distributions ?? []).map((item) => item.slug);
    return codes.filter((uf) => BRAZIL_STATE_NAMES[uf]).sort(byTileOrder);
  }, [statistics.data]);

  const stateName = useCallback(
    (uf: string) => {
      if (uf === NO_STATE) return t("distribution_page.no_state");
      const lookup = statistics.data?.distributions.find((item) => item.slug === uf);
      if (lookup) return language === "en" ? lookup.label_en : lookup.label_pt;
      return BRAZIL_STATE_NAMES[uf] ?? uf;
    },
    [statistics.data, language, t]
  );

  const decades = useMemo(() => decadeRange(species), [species]);

  const toggle = useCallback((dimension: FilterDimension, value: string | number) => {
    setFilters((current) => ({
      ...current,
      [dimension]: toggleValue(current[dimension] as Set<string | number>, value),
    }));
  }, []);
  const clearFilters = useCallback(() => setFilters(emptyFilters()), []);

  const filtered = hasFilters(filters);
  const selected = useMemo(
    () => species.filter((item) => passes(item, filters)),
    [species, filters]
  );
  const counts = useMemo(() => stateCounts(species, states, filters), [species, states, filters]);

  const valueLabel = useCallback(
    (dimension: FilterDimension, value: string | number) =>
      dimension === "uf"
        ? stateName(String(value))
        : dimension === "decade"
          ? `${value}–${Number(value) + 9}`
          : String(value),
    [stateName]
  );
  const activeFilters = useMemo(
    () =>
      DIMENSIONS.flatMap((dimension) =>
        [...(filters[dimension] as Set<string | number>)].map((value) => ({ dimension, value }))
      ),
    [filters]
  );
  const filterTexts = useMemo(
    () =>
      DIMENSIONS.filter((dimension) => filters[dimension].size).map(
        (dimension) =>
          `${t(`distribution_page.filters.dimension.${dimension}`)}: ${[
            ...(filters[dimension] as Set<string | number>),
          ]
            .map((value) => valueLabel(dimension, value))
            .join(", ")}`
      ),
    [filters, t, valueLabel]
  );

  // --- points -----------------------------------------------------------------------

  const speciesIndex = useMemo(
    () => new Map(species.map((item, index) => [item.name, index])),
    [species]
  );
  const mapPoints = useMemo(() => {
    const data = points.data;
    if (!data) return { points: [] as MapPoint[], clusters: [] as MapCluster[] };
    const local = data.species.map((name) => speciesIndex.get(name));
    const out: MapPoint[] = [];
    for (const [id, index, lat, lon, source, quality, obscured] of data.rows) {
      const speciesAt = local[index];
      if (speciesAt == null) continue;
      out.push({ id, species: speciesAt, lat, lon, source, quality, obscured });
    }
    const clusters: MapCluster[] = [];
    for (const [index, lat, lon, count] of data.clusters) {
      const speciesAt = local[index];
      if (speciesAt != null) clusters.push({ species: speciesAt, lat, lon, count });
    }
    return { points: out, clusters };
  }, [points.data, speciesIndex]);

  const selectedSpecies = useMemo(
    () => species.map((item) => passes(item, filters)),
    [species, filters]
  );
  const visiblePoints = useMemo(
    () => mapPoints.points.filter((point) => selectedSpecies[point.species]),
    [mapPoints.points, selectedSpecies]
  );
  const visibleClusters = useMemo(
    () => mapPoints.clusters.filter((cluster) => selectedSpecies[cluster.species]),
    [mapPoints.clusters, selectedSpecies]
  );

  // --- tables -----------------------------------------------------------------------

  const tables = useMemo(() => {
    const share = filters.bem.size > 0;
    const bems = [...filters.bem].join(` ${t("distribution_page.or")} `);
    const column = (key: string, numeric = false) => ({
      key,
      label: t(`distribution_page.table.${key}`),
      numeric,
    });

    const choropleth: TableSpec = {
      slug: "especies-por-estado",
      title: share
        ? t("distribution_page.choropleth.title_share", { bem: bems })
        : t("distribution_page.choropleth.title"),
      columns: [
        column("state"),
        column("uf"),
        column("species", true),
        ...(share
          ? [
              column("base", true),
              {
                key: "share",
                label: t("distribution_page.table.share", { bem: bems }),
                numeric: true,
              },
            ]
          : []),
      ],
      rows: [
        ...states
          .map((uf) => {
            const count = counts.byState[uf];
            return {
              state: stateName(uf),
              uf,
              species: count.n,
              base: count.base,
              share: count.base ? Math.round((count.n / count.base) * 1000) / 10 : null,
            };
          })
          .sort((a, b) => b.species - a.species || a.state.localeCompare(b.state)),
        { state: stateName(NO_STATE), uf: null, species: counts.none, base: null, share: null },
      ],
    };

    const inCategories = species.filter((item) => passes(item, filters, ["bem"]));
    const categories: TableSpec = {
      slug: "categorias-bem",
      title: t("distribution_page.categories.title"),
      columns: [column("category"), column("species", true), column("full", true)],
      rows: CATEGORIES.map((code) => ({
        category: code,
        species: inCategories.filter((item) => item.bem === code).length,
        full: species.filter((item) => item.bem === code).length,
      })),
    };

    const mosaic: TableSpec = {
      slug: "mosaico-estados",
      title: t("distribution_page.mosaic.table_title"),
      columns: [
        column("state"),
        column("uf"),
        column("species", true),
        ...CATEGORIES.map((code) => ({ key: code, label: code, numeric: true })),
      ],
      rows: states
        .map((uf) => {
          const row: Record<string, string | number> = {
            state: stateName(uf),
            uf,
            species: counts.byState[uf].n,
          };
          for (const code of CATEGORIES) row[code] = 0;
          for (const item of counts.byState[uf].list) {
            if (item.bem && item.bem in row) row[item.bem] = Number(row[item.bem]) + 1;
          }
          return row;
        })
        .sort(
          (a, b) =>
            Number(b.species) - Number(a.species) || String(a.state).localeCompare(String(b.state))
        ),
    };

    const inDecades = species.filter((item) => passes(item, filters, ["decade"]));
    const decadeTable: TableSpec = {
      slug: "decadas",
      title: t("distribution_page.decades.title"),
      columns: [column("decade"), column("species", true), column("full", true)],
      rows: decades.map((decade) => ({
        decade: `${decade}–${decade + 9}`,
        species: inDecades.filter((item) => item.decade === decade).length,
        full: species.filter((item) => item.decade === decade).length,
      })),
    };

    return { choropleth, categories, mosaic, decades: decadeTable };
  }, [filters, t, states, counts, stateName, species, decades]);

  // Built only when the points table is shown or downloaded (DashboardPanel calls it), and
  // with each label translated once: tens of thousands of t() calls took ~350 ms per filter.
  const pointsTable = useCallback(
    (activeSources: Set<string>): TableSpec => {
      const sourceLabels: Record<string, string> = {};
      const sourceLabel = (source: string) =>
        (sourceLabels[source] ??= t(`species_page.observations.source_${source}`));
      const yes = t("distribution_page.table.yes");
      const no = t("distribution_page.table.no");
      return {
        slug: "pontos-ocorrencia",
        title: t("distribution_page.points.table_title"),
        columns: [
          { key: "id", label: t("distribution_page.table.id"), numeric: true },
          { key: "species", label: t("distribution_page.table.species_name"), italic: true },
          { key: "lat", label: t("distribution_page.table.lat"), numeric: true },
          { key: "lon", label: t("distribution_page.table.lon"), numeric: true },
          { key: "source", label: t("distribution_page.table.source") },
          { key: "quality", label: t("distribution_page.table.quality") },
          { key: "obscured", label: t("distribution_page.table.obscured") },
        ],
        rows: visiblePoints
          .filter((point) => activeSources.has(point.source))
          .map((point) => ({
            id: point.id,
            species: species[point.species].name,
            lat: point.lat,
            lon: point.lon,
            source: sourceLabel(point.source),
            quality: point.quality,
            obscured: point.obscured ? yes : no,
          })),
      };
    },
    [t, visiblePoints, species]
  );

  // --- downloads (same file format as the Explorar dashboard) -----------------------

  const downloadTable = useCallback(
    (spec: TableSpec, format: DownloadFormat, extraNotes: string[] = []) => {
      const now = new Date();
      const scope = filtered ? "filtered" : "all";
      const dateText = new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(now);
      const isPoints = spec.slug === "pontos-ocorrencia";
      const metadata: ExportMetadata = {
        title: spec.title,
        source: t("home.dashboard.download.meta.source_name"),
        url: SITE_URL,
        lang: language,
        exported_at: now.toISOString(),
        data_generated_at:
          (isPoints ? points.data?.generated_at : statistics.data?.generated_at) ?? "",
        scope,
        filters: scope === "filtered" ? filterTexts : [],
        total_records: spec.rows.length,
        citation: [
          t("home.dashboard.download.meta.cite_bem", { url: SITE_URL, date: dateText }),
          t("home.dashboard.download.meta.cite_article"),
        ],
        license: t("home.dashboard.download.meta.license_pending"),
        notes: [
          t("home.dashboard.download.meta.note_scope"),
          t("home.dashboard.download.meta.note_not_safety"),
          ...extraNotes,
        ],
      };
      const labels: ExportLabels = {
        title: t("home.dashboard.download.meta.title"),
        source: t("home.dashboard.download.meta.source"),
        exported_at: t("home.dashboard.download.meta.exported_at"),
        data_generated_at: t("home.dashboard.download.meta.data_generated_at"),
        filters: t("home.dashboard.download.meta.filters"),
        total_records: t("home.dashboard.download.meta.total_records"),
        citation: t("home.dashboard.download.meta.citation"),
        license: t("home.dashboard.download.meta.license"),
        notes: t("home.dashboard.download.meta.notes"),
        no_filters: t("home.dashboard.download.meta.no_filters"),
      };
      const blob =
        format === "csv"
          ? buildCsv(metadata, labels, spec.columns, spec.rows)
          : buildJson(metadata, spec.columns, spec.rows);
      saveBlob(blob, exportFileName(spec.slug, scope, format, now));
    },
    [filtered, locale, language, t, points.data, statistics.data, filterTexts]
  );

  return {
    isLoading: statistics.isLoading,
    isError: statistics.isError,
    refetch: statistics.refetch,
    hasData: species.length > 0,
    species,
    states,
    decades,
    filters,
    filtered,
    toggle,
    clearFilters,
    activeFilters,
    filterTexts,
    valueLabel,
    selectedCount: selected.length,
    counts,
    stateName,
    formatNumber,
    formatPercent,
    speciesText,
    tables,
    downloadTable,
    points: {
      isLoading: points.isLoading,
      isError: points.isError,
      refetch: points.refetch,
      policy: points.data?.policy ?? "all",
      total: mapPoints.points.length + mapPoints.clusters.length,
      /** Every point, and whether each species passes the filters (index = species). */
      all: mapPoints.points,
      selectedSpecies,
      visible: visiblePoints,
      clusters: visibleClusters,
      table: pointsTable,
    },
  };
}

export type DistributionPageState = ReturnType<typeof useDistributionPage>;
