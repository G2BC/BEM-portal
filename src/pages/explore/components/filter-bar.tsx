import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { TAXON_RANK_KEYS } from "../constants";
import type { DashboardFilterKey } from "../types";
import type { ExplorePageState } from "../useExplorePage";
import { DownloadMenu } from "@/components/data-viz/download-menu";
import { TaxonName } from "./taxon-name";

type FilterBarProps = Pick<
  ExplorePageState,
  | "filters"
  | "setFilter"
  | "clearFilters"
  | "activeFilters"
  | "selectedCount"
  | "explore"
  | "habitatLabel"
  | "countryLabel"
  | "stateLabel"
  | "downloadSpecies"
>;

export function FilterBar({
  filters,
  setFilter,
  clearFilters,
  activeFilters,
  selectedCount,
  explore,
  habitatLabel,
  countryLabel,
  stateLabel,
  downloadSpecies,
}: FilterBarProps) {
  const { t } = useTranslation();

  const chipContent = (key: DashboardFilterKey): ReactNode => {
    switch (key) {
      case "taxon": {
        const path = filters.taxon ?? [];
        const depth = path.length;
        return (
          <>
            {t(`home.dashboard.ranks.${TAXON_RANK_KEYS[depth]}`)}:{" "}
            <TaxonName name={path[depth - 1]} depth={depth} />
          </>
        );
      }
      case "years":
        return t("home.dashboard.filters.chip.years", {
          from: filters.years?.[0],
          to: filters.years?.[1],
        });
      case "habitat":
        return t("home.dashboard.filters.chip.habitat", {
          value: habitatLabel(filters.habitat ?? ""),
        });
      case "state":
        return t("home.dashboard.filters.chip.state", { value: stateLabel(filters.state ?? "") });
      case "country":
        return t("home.dashboard.filters.chip.country", {
          value: countryLabel(filters.country ?? ""),
        });
      default:
        return t(`home.dashboard.filters.chip.${key}`, { value: filters[key] });
    }
  };

  const notCarried = explore.notCarried
    .map((key) => t(`home.dashboard.filters.names.${key}`))
    .join(", ");

  return (
    <div
      role="region"
      aria-label={t("home.dashboard.filters.label")}
      className="sticky top-0 z-20 -mx-4 mb-5 flex flex-wrap items-center gap-x-2.5 gap-y-2 border-b border-[#e5e5e5] bg-white/95 px-4 py-3 backdrop-blur-sm"
    >
      {activeFilters.length === 0 && (
        <span className="text-sm text-[#737373]">{t("home.dashboard.filters.hint")}</span>
      )}

      {activeFilters.map((key) => {
        const content = chipContent(key);
        return (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key, null)}
            className="group inline-flex h-[30px] items-center gap-1.5 rounded-md border-[1.5px] border-primary bg-white pl-3 pr-1.5 text-[13px] font-semibold text-[#131313] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span className="sr-only">{t("home.dashboard.filters.remove")} </span>
            <span>{content}</span>
            <span
              aria-hidden="true"
              className="inline-grid h-5 w-5 place-items-center rounded text-primary group-hover:bg-primary group-hover:text-[#131313]"
            >
              <X className="h-3.5 w-3.5" strokeWidth={2.5} />
            </span>
          </button>
        );
      })}

      {activeFilters.length > 1 && (
        <button
          type="button"
          onClick={clearFilters}
          className="h-8 rounded-md border border-[#d4d4d4] bg-white px-3 text-[13px] font-semibold text-[#131313] hover:bg-[#f5f5f5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {t("home.dashboard.filters.clear")}
        </button>
      )}

      <span className="flex-1" />

      <span className="text-sm tabular-nums text-[#737373]" aria-live="polite">
        {t("home.dashboard.filters.selected", { count: selectedCount })}
      </span>

      <DownloadMenu
        tone="light"
        label={t("home.dashboard.download.general")}
        className="h-9"
        scopes={[
          { scope: "all", label: t("home.dashboard.download.scope_all") },
          {
            scope: "filtered",
            label: t("home.dashboard.download.scope_filtered"),
            disabled: activeFilters.length === 0 || selectedCount === 0,
          },
        ]}
        onDownload={(format, scope) => downloadSpecies(format, scope)}
      />

      {selectedCount > 0 ? (
        <Button asChild className="h-9 rounded-md px-4 font-semibold">
          <Link
            to={explore.href}
            aria-describedby={notCarried ? "dashboard-not-carried" : undefined}
          >
            {t("home.dashboard.filters.explore")}
          </Link>
        </Button>
      ) : (
        <Button disabled className="h-9 rounded-md px-4 font-semibold">
          {t("home.dashboard.filters.explore")}
        </Button>
      )}

      {notCarried && (
        <p id="dashboard-not-carried" className="basis-full text-xs text-[#737373] sm:text-right">
          {t("home.dashboard.filters.not_carried", { list: notCarried })}
        </p>
      )}
    </div>
  );
}
