import { useTranslation } from "react-i18next";
import type { TableSpec } from "@/components/data-viz/types";
import type { ExplorePageState } from "../useExplorePage";
import { countBy } from "../utils";
import { BarList } from "./bar-list";
import { DashboardPanel } from "@/components/data-viz/dashboard-panel";

type HabitatsPanelProps = Pick<
  ExplorePageState,
  "crossFiltered" | "filters" | "setFilter" | "activeFilters" | "downloadTable" | "habitatLabel"
> & { className?: string };

export function HabitatsPanel({
  crossFiltered,
  filters,
  setFilter,
  activeFilters,
  downloadTable,
  habitatLabel,
  className,
}: HabitatsPanelProps) {
  const { t } = useTranslation();
  const counts = countBy(crossFiltered.habitat, (species) => species.habitats);
  const entries = [...counts.entries()].sort(
    (a, b) => b[1] - a[1] || habitatLabel(a[0]).localeCompare(habitatLabel(b[0]))
  );
  const title = t("home.dashboard.habitats.title");

  const table: TableSpec = {
    slug: "ambientes",
    title,
    columns: [
      { key: "habitat", label: t("home.dashboard.habitats.column_habitat") },
      { key: "species", label: t("home.dashboard.columns.species_count"), numeric: true },
    ],
    rows: entries.map(([slug, value]) => ({ habitat: habitatLabel(slug), species: value })),
  };

  return (
    <DashboardPanel
      tone="light"
      className={className}
      title={title}
      description={t("home.dashboard.habitats.description")}
      table={table}
      filtered={activeFilters.length > 0}
      onDownloadTable={downloadTable}
    >
      <BarList
        label={t("home.dashboard.habitats.list_label")}
        selected={filters.habitat}
        onSelect={(key) => setFilter("habitat", key)}
        rows={entries.map(([slug, value]) => {
          const label = habitatLabel(slug);
          return { key: slug, label, text: label, value };
        })}
      />
    </DashboardPanel>
  );
}
