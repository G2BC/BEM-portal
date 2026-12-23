import { useTranslation } from "react-i18next";
import type { TableSpec } from "@/components/data-viz/types";
import type { ExplorePageState } from "../useExplorePage";
import { combiningAuthor, countBy, topEntries } from "../utils";
import { BarList } from "./bar-list";
import { DashboardPanel } from "@/components/data-viz/dashboard-panel";

type AuthorsPanelProps = Pick<
  ExplorePageState,
  "crossFiltered" | "filters" | "setFilter" | "activeFilters" | "downloadTable"
>;

const TOP_AUTHORS = 12;

export function AuthorsPanel({
  crossFiltered,
  filters,
  setFilter,
  activeFilters,
  downloadTable,
}: AuthorsPanelProps) {
  const { t } = useTranslation();
  const counts = countBy(crossFiltered.author, (species) => combiningAuthor(species.authors));
  const { top } = topEntries(counts, TOP_AUTHORS, filters.author);
  const title = t("home.dashboard.authors.title");

  const table: TableSpec = {
    slug: "autores",
    title,
    columns: [
      { key: "author", label: t("home.dashboard.authors.column_author") },
      { key: "species", label: t("home.dashboard.columns.species_count"), numeric: true },
    ],
    rows: [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([author, value]) => ({ author, species: value })),
  };

  return (
    <DashboardPanel
      tone="light"
      title={title}
      description={t("home.dashboard.authors.description")}
      table={table}
      filtered={activeFilters.length > 0}
      onDownloadTable={downloadTable}
    >
      <BarList
        label={t("home.dashboard.authors.list_label")}
        selected={filters.author}
        onSelect={(key) => setFilter("author", key)}
        rows={top.map(([author, value]) => ({ key: author, label: author, text: author, value }))}
      />
    </DashboardPanel>
  );
}
