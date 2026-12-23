import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { DistributionPageState } from "../useDistributionPage";

type FilterBarProps = Pick<
  DistributionPageState,
  | "activeFilters"
  | "valueLabel"
  | "toggle"
  | "clearFilters"
  | "selectedCount"
  | "species"
  | "formatNumber"
  | "filterTexts"
  | "speciesText"
>;

export function FilterBar({
  activeFilters,
  valueLabel,
  toggle,
  clearFilters,
  selectedCount,
  species,
  formatNumber,
  filterTexts,
  speciesText,
}: FilterBarProps) {
  const { t } = useTranslation();

  return (
    <div
      role="region"
      aria-label={t("distribution_page.filters.label")}
      className="sticky top-0 z-40 border-b border-[#e5e5e5] bg-white/95 backdrop-blur-sm"
    >
      <div className="container mx-auto flex min-h-14 flex-wrap items-center gap-x-2.5 gap-y-2 px-4 py-2.5">
        {activeFilters.length === 0 && (
          <span className="text-sm text-[#737373]">{t("distribution_page.filters.hint")}</span>
        )}
        {activeFilters.map(({ dimension, value }) => (
          <button
            key={`${dimension}-${value}`}
            type="button"
            onClick={() => toggle(dimension, value)}
            className="group inline-flex min-h-8 items-center gap-1.5 rounded-md border-[1.5px] border-primary bg-white pl-3 pr-1.5 text-[13px] font-semibold text-[#131313] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span className="sr-only">{t("distribution_page.filters.remove")} </span>
            <span>
              {t(`distribution_page.filters.dimension.${dimension}`)}:{" "}
              {valueLabel(dimension, value)}
            </span>
            <span
              aria-hidden="true"
              className="grid h-[22px] w-[22px] place-items-center rounded text-primary group-hover:bg-primary group-hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          </button>
        ))}
        <span className="flex-1" />
        <span className="whitespace-nowrap text-sm tabular-nums text-[#737373]">
          <b className="font-bold text-[#131313]">{formatNumber(selectedCount)}</b>{" "}
          {t("distribution_page.filters.of_total", { total: formatNumber(species.length) })}
        </span>
        <button
          type="button"
          onClick={clearFilters}
          disabled={activeFilters.length === 0}
          className="inline-flex min-h-8 shrink-0 items-center rounded-md border border-[#d4d4d4] bg-white px-3 text-[13px] font-semibold text-[#131313] hover:bg-[#f5f5f5] disabled:cursor-default disabled:opacity-45 disabled:hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {t("distribution_page.filters.clear")}
        </button>
      </div>
      <p className="sr-only" aria-live="polite">
        {speciesText(selectedCount)}.{" "}
        {filterTexts.length ? filterTexts.join("; ") : t("distribution_page.filters.none")}
      </p>
    </div>
  );
}
