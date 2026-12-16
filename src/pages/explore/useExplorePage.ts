import { speciesKeys } from "@/api/query-keys";
import { fetchDashboardStatistics, type IDashboardSpecies } from "@/api/species";
import { BRAZIL_STATE_NAMES } from "@/constants/brazil-states";
import { DEFAULT_LOCALE, normalize } from "@/lib/lang";
import { translateCountryName } from "@/utils/translateCountryName";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router";
import { EMPTY_FILTERS, TAXON_RANK_KEYS } from "./constants";
import { SITE_URL } from "@/components/data-viz/constants";
import {
  buildCsv,
  buildJson,
  exportFileName,
  saveBlob,
  type ExportLabels,
  type ExportMetadata,
} from "@/components/data-viz/export";
import type { DashboardFilterKey, DashboardFilters } from "./types";
import type {
  DownloadFormat,
  DownloadScope,
  TableColumn,
  TableRow,
  TableSpec,
} from "@/components/data-viz/types";
import {
  buildTaxonTree,
  exploreSearchParams,
  filterSpecies,
  findTaxonNode,
  isNewCombination,
  taxonNameText,
  yearExtent,
} from "./utils";

const FILTER_KEYS = Object.keys(EMPTY_FILTERS) as DashboardFilterKey[];

export function useExplorePage() {
  const { t } = useTranslation();
  const { lang } = useParams();
  const locale = lang ?? DEFAULT_LOCALE;
  const language = normalize(locale);

  const query = useQuery({
    queryKey: speciesKeys.dashboardStatistics(),
    queryFn: ({ signal }) => fetchDashboardStatistics(signal),
    staleTime: 1000 * 60 * 30,
  });

  const [filters, setFilters] = useState<DashboardFilters>(EMPTY_FILTERS);

  const allSpecies = useMemo(() => query.data?.species ?? [], [query.data]);
  const fullYears = useMemo(() => yearExtent(allSpecies), [allSpecies]);

  const setFilter = useCallback(
    <K extends DashboardFilterKey>(key: K, value: DashboardFilters[K]) => {
      setFilters((current) => {
        let next = value;
        // The full period is not a filter: only a narrowed range becomes a chip.
        if (key === "years" && value && fullYears) {
          const [from, to] = value as [number, number];
          if (from <= fullYears[0] && to >= fullYears[1]) next = null as DashboardFilters[K];
        }
        if (key === "taxon" && Array.isArray(value) && value.length === 0) {
          next = null as DashboardFilters[K];
        }
        return { ...current, [key]: next };
      });
    },
    [fullYears]
  );

  const clearFilters = useCallback(() => setFilters(EMPTY_FILTERS), []);

  const selected = useMemo(() => filterSpecies(allSpecies, filters), [allSpecies, filters]);

  /** For each panel, the species matching every filter except the panel's own. */
  const crossFiltered = useMemo(
    () =>
      Object.fromEntries(
        FILTER_KEYS.map((key) => [key, filterSpecies(allSpecies, filters, key)])
      ) as Record<DashboardFilterKey, IDashboardSpecies[]>,
    [allSpecies, filters]
  );

  const taxonomy = useMemo(() => {
    const root = buildTaxonTree(crossFiltered.taxon);
    return { root, focus: findTaxonNode(root, filters.taxon) };
  }, [crossFiltered, filters.taxon]);

  const kpis = useMemo(() => {
    const genera = new Set<string>();
    const families = new Set<string>();
    let brazilianType = 0;
    for (const species of selected) {
      if (species.genus) genera.add(species.genus);
      if (species.family) families.add(species.family);
      if (species.brazilian_type || species.brazilian_type_synonym) brazilianType += 1;
    }
    return {
      species: selected.length,
      genera: genera.size,
      families: families.size,
      brazilianType,
      observations: query.data?.totals.observations ?? 0,
    };
  }, [selected, query.data]);

  const activeFilters = FILTER_KEYS.filter((key) => filters[key] != null);

  const explore = useMemo(() => {
    const { params, notCarried } = exploreSearchParams(filters);
    const qs = params.toString();
    return { href: `/${locale}/explorar${qs ? `?${qs}` : ""}`, notCarried };
  }, [filters, locale]);

  const habitatLabel = useCallback(
    (slug: string) => {
      const habitat = query.data?.habitats.find((item) => item.slug === slug);
      if (!habitat) return slug;
      return language === "en" ? habitat.label_en : habitat.label_pt;
    },
    [query.data, language]
  );

  /** type_country is stored in English; non-country values ("Borneo") are kept as stored. */
  const countryLabel = useCallback(
    (name: string) => translateCountryName(name, "en", language),
    [language]
  );

  const stateLabel = useCallback((uf: string) => BRAZIL_STATE_NAMES[uf] ?? uf, []);

  const speciesHref = useCallback(
    (scientificName: string) => `/${locale}/especie/${encodeURIComponent(scientificName)}`,
    [locale]
  );

  /** Plain-text description of an active filter, for file metadata. */
  const filterText = useCallback(
    (key: DashboardFilterKey): string => {
      switch (key) {
        case "taxon": {
          const path = filters.taxon ?? [];
          const depth = path.length;
          return `${t(`home.dashboard.ranks.${TAXON_RANK_KEYS[depth]}`)}: ${taxonNameText(
            path[depth - 1] ?? "",
            depth,
            t
          )}`;
        }
        case "years":
          return t("home.dashboard.filters.chip.years", {
            from: filters.years?.[0],
            to: filters.years?.[1],
          });
        case "country":
          return t("home.dashboard.filters.chip.country", {
            value: countryLabel(filters.country ?? ""),
          });
        case "habitat":
          return t("home.dashboard.filters.chip.habitat", {
            value: habitatLabel(filters.habitat ?? ""),
          });
        case "state":
          return t("home.dashboard.filters.chip.state", {
            value: stateLabel(filters.state ?? ""),
          });
        default:
          return t(`home.dashboard.filters.chip.${key}`, { value: filters[key] });
      }
    },
    [filters, t, countryLabel, habitatLabel, stateLabel]
  );

  const save = useCallback(
    (
      slug: string,
      title: string,
      columns: TableColumn[],
      rows: TableRow[],
      format: DownloadFormat,
      scope: DownloadScope
    ) => {
      const now = new Date();
      const dateText = new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(now);
      const metadata: ExportMetadata = {
        title,
        source: t("home.dashboard.download.meta.source_name"),
        url: SITE_URL,
        lang: language,
        exported_at: now.toISOString(),
        data_generated_at: query.data?.generated_at ?? "",
        scope,
        filters: scope === "filtered" ? activeFilters.map(filterText) : [],
        total_records: rows.length,
        citation: [
          t("home.dashboard.download.meta.cite_bem", { url: SITE_URL, date: dateText }),
          t("home.dashboard.download.meta.cite_article"),
        ],
        license: t("home.dashboard.download.meta.license_pending"),
        notes: [
          t("home.dashboard.download.meta.note_scope"),
          t("home.dashboard.download.meta.note_not_safety"),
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
          ? buildCsv(metadata, labels, columns, rows)
          : buildJson(metadata, columns, rows);
      saveBlob(blob, exportFileName(slug, scope, format, now));
    },
    [locale, language, t, query.data, activeFilters, filterText]
  );

  /** A panel table, as currently shown: it already reflects the active filters. */
  const downloadTable = useCallback(
    (spec: TableSpec, format: DownloadFormat) =>
      save(
        spec.slug,
        spec.title,
        spec.columns,
        spec.rows,
        format,
        activeFilters.length ? "filtered" : "all"
      ),
    [save, activeFilters.length]
  );

  /** One row per species, every field of the endpoint (no internal or personal data). */
  const downloadSpecies = useCallback(
    (format: DownloadFormat, scope: DownloadScope) => {
      const list = scope === "all" ? allSpecies : selected;
      const col = (key: string, numeric = false): TableColumn => ({
        key,
        label: t(`home.dashboard.download.fields.${key}`),
        numeric,
      });
      const columns = [
        col("scientific_name"),
        col("authors"),
        col("year", true),
        col("name_type"),
        col("bem"),
        col("phylum"),
        col("class_name"),
        col("order"),
        col("family"),
        col("genus"),
        col("type_country"),
        col("brazilian_type"),
        col("brazilian_type_synonym"),
        col("states"),
        col("habitats"),
      ];
      const rows: TableRow[] = list.map((species) => ({
        scientific_name: species.scientific_name,
        authors: species.authors,
        year: species.year,
        name_type: species.authors
          ? isNewCombination(species.authors)
            ? t("home.dashboard.swarm.legend.new_combination")
            : t("home.dashboard.swarm.legend.original")
          : null,
        bem: species.bem,
        phylum: species.phylum,
        class_name: species.class_name,
        order: species.order,
        family: species.family,
        genus: species.genus,
        type_country: species.type_country,
        brazilian_type: species.brazilian_type ? "T" : null,
        brazilian_type_synonym: species.brazilian_type_synonym ? "TS" : null,
        states: species.distributions,
        habitats: species.habitats.map(habitatLabel),
      }));
      save("especies", t("home.dashboard.download.species_title"), columns, rows, format, scope);
    },
    [allSpecies, selected, t, habitatLabel, save]
  );

  return {
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
    hasData: allSpecies.length > 0,
    allSpecies,
    fullYears,
    filters,
    setFilter,
    clearFilters,
    activeFilters,
    selected,
    selectedCount: selected.length,
    crossFiltered,
    kpis,
    taxonomy,
    explore,
    speciesHref,
    habitatLabel,
    countryLabel,
    stateLabel,
    downloadTable,
    downloadSpecies,
    hasTypeCountryData: allSpecies.some((species) => species.type_country),
  };
}

export type ExplorePageState = ReturnType<typeof useExplorePage>;
