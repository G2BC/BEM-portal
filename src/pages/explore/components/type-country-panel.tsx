import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { BRAZIL_COUNTRY } from "../constants";
import type { TableSpec } from "@/components/data-viz/types";
import type { ExplorePageState } from "../useExplorePage";
import { countBy, topEntries } from "../utils";
import { BarList, type BarRow } from "./bar-list";
import { DashboardPanel } from "@/components/data-viz/dashboard-panel";

type TypeCountryPanelProps = Pick<
  ExplorePageState,
  | "crossFiltered"
  | "selected"
  | "filters"
  | "setFilter"
  | "activeFilters"
  | "downloadTable"
  | "countryLabel"
  | "hasTypeCountryData"
>;

const TOP_COUNTRIES = 10;

export function TypeCountryPanel({
  crossFiltered,
  selected,
  filters,
  setFilter,
  activeFilters,
  downloadTable,
  countryLabel,
  hasTypeCountryData,
}: TypeCountryPanelProps) {
  const { t, i18n } = useTranslation();
  const numberFormatter = useMemo(() => new Intl.NumberFormat(i18n.language), [i18n.language]);
  const counts = countBy(crossFiltered.country, (species) => species.type_country);
  const { top, rest } = topEntries(counts, TOP_COUNTRIES, filters.country);
  const title = t("home.dashboard.type_country.title");

  const rows: BarRow[] = top.map(([country, value]) => {
    const label = countryLabel(country);
    return { key: country, label, text: label, value, emphasis: country === BRAZIL_COUNTRY };
  });
  if (rest.length) {
    const value = rest.reduce((sum, [, count]) => sum + count, 0);
    const label = t("home.dashboard.type_country.others", { count: rest.length });
    const names = rest
      .slice(0, 8)
      .map(([country, count]) => `${countryLabel(country)} ${count}`)
      .join(", ");
    rows.push({
      key: null,
      label,
      text: label,
      value,
      tip: (
        <>
          <b className="text-white">{label}</b>
          <br />
          {names}
          {rest.length > 8 ? "…" : ""}
        </>
      ),
    });
  }

  const table: TableSpec = {
    slug: "paises-tipo",
    title,
    columns: [
      { key: "country", label: t("home.dashboard.type_country.column_country") },
      { key: "species", label: t("home.dashboard.columns.species_count"), numeric: true },
    ],
    rows: [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([country, value]) => ({ country: countryLabel(country), species: value })),
  };

  const typeCount = selected.filter((species) => species.brazilian_type).length;
  const synonymCount = selected.filter((species) => species.brazilian_type_synonym).length;

  return (
    <DashboardPanel
      tone="light"
      title={title}
      description={t("home.dashboard.type_country.description")}
      table={hasTypeCountryData ? table : undefined}
      filtered={activeFilters.length > 0}
      onDownloadTable={downloadTable}
    >
      {hasTypeCountryData ? (
        <BarList
          label={t("home.dashboard.type_country.list_label")}
          selected={filters.country}
          onSelect={(key) => setFilter("country", key)}
          rows={rows}
        />
      ) : (
        <p className="px-2 py-8 text-center text-[15px] text-[#737373]">
          {t("home.dashboard.type_country.no_data")}
        </p>
      )}
      <dl className="mt-4 grid gap-1.5 text-sm text-[#737373]">
        <div className="flex items-baseline gap-2">
          <dt className="sr-only">T</dt>
          <dd className="text-base font-bold tabular-nums text-[#131313]">
            {numberFormatter.format(typeCount)}
          </dd>
          <dd>{t("home.dashboard.type_country.count_t")}</dd>
        </div>
        <div className="flex items-baseline gap-2">
          <dt className="sr-only">TS</dt>
          <dd className="text-base font-bold tabular-nums text-[#131313]">
            {numberFormatter.format(synonymCount)}
          </dd>
          <dd>{t("home.dashboard.type_country.count_ts")}</dd>
        </div>
      </dl>
    </DashboardPanel>
  );
}
