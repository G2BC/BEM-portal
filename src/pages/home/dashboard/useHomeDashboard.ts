import { speciesKeys } from "@/api/query-keys";
import { fetchDashboardStatistics } from "@/api/species";
import { DEFAULT_LOCALE, normalize } from "@/lib/lang";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useMemo, useState } from "react";
import { useParams } from "react-router";
import { EMPTY_FILTERS } from "./constants";
import type { DashboardFilterKey, DashboardFilters } from "./types";
import {
  buildTaxonTree,
  exploreSearchParams,
  filterSpecies,
  findTaxonNode,
  yearExtent,
} from "./utils";

export function useHomeDashboard() {
  const { lang } = useParams();
  const locale = lang ?? DEFAULT_LOCALE;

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

  const taxonomy = useMemo(() => {
    const root = buildTaxonTree(filterSpecies(allSpecies, filters, "taxon"));
    return { root, focus: findTaxonNode(root, filters.taxon) };
  }, [allSpecies, filters]);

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

  const activeFilters = (Object.keys(filters) as DashboardFilterKey[]).filter(
    (key) => filters[key] != null
  );

  const explore = useMemo(() => {
    const { params, notCarried } = exploreSearchParams(filters);
    const qs = params.toString();
    return { href: `/${locale}/explorar${qs ? `?${qs}` : ""}`, notCarried };
  }, [filters, locale]);

  const habitatLabel = useCallback(
    (slug: string) => {
      const habitat = query.data?.habitats.find((item) => item.slug === slug);
      if (!habitat) return slug;
      return normalize(locale) === "en" ? habitat.label_en : habitat.label_pt;
    },
    [query.data, locale]
  );

  const speciesHref = useCallback(
    (scientificName: string) => `/${locale}/especie/${encodeURIComponent(scientificName)}`,
    [locale]
  );

  return {
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
    hasData: allSpecies.length > 0,
    filters,
    setFilter,
    clearFilters,
    activeFilters,
    selectedCount: selected.length,
    kpis,
    taxonomy,
    explore,
    speciesHref,
    habitatLabel,
  };
}

export type HomeDashboardState = ReturnType<typeof useHomeDashboard>;
