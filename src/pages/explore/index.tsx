import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AuthorsPanel } from "./components/authors-panel";
import { BemWaffle } from "./components/bem-waffle";
import { FilterBar } from "./components/filter-bar";
import { HabitatsPanel } from "./components/habitats-panel";
import { StateTiles } from "./components/state-tiles";
import { TypeCountryPanel } from "./components/type-country-panel";
import { YearSwarm } from "./components/year-swarm";
import { KpiBand } from "./components/kpi-band";
import { TaxonomyTree } from "./components/taxonomy-tree";
import { useExplorePage } from "./useExplorePage";

export default function ExplorePage() {
  const { t } = useTranslation();
  const dashboard = useExplorePage();

  let body: React.ReactNode;
  if (dashboard.isLoading) {
    body = (
      <div role="status" className="flex items-center gap-3 py-16 text-[#737373]">
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
        {t("home.dashboard.loading")}
      </div>
    );
  } else if (dashboard.isError) {
    body = (
      <div role="alert" className="flex flex-col items-start gap-4 py-16 text-[#131313]">
        <p>{t("home.dashboard.error")}</p>
        <Button variant="outline" onClick={() => dashboard.refetch()}>
          {t("home.dashboard.retry")}
        </Button>
      </div>
    );
  } else if (!dashboard.hasData) {
    body = <p className="py-16 text-[#737373]">{t("home.dashboard.empty")}</p>;
  } else {
    body = (
      <>
        <FilterBar
          filters={dashboard.filters}
          setFilter={dashboard.setFilter}
          clearFilters={dashboard.clearFilters}
          activeFilters={dashboard.activeFilters}
          selectedCount={dashboard.selectedCount}
          explore={dashboard.explore}
          habitatLabel={dashboard.habitatLabel}
          countryLabel={dashboard.countryLabel}
          stateLabel={dashboard.stateLabel}
          downloadSpecies={dashboard.downloadSpecies}
        />
        <div className="grid gap-6">
          <TaxonomyTree
            focus={dashboard.taxonomy.focus}
            onSelect={(path) => dashboard.setFilter("taxon", path)}
            speciesHref={dashboard.speciesHref}
            filtered={dashboard.activeFilters.length > 0}
            onDownloadTable={dashboard.downloadTable}
            expanded={dashboard.expanded}
            onExpandedChange={dashboard.setExpanded}
            onLeave={dashboard.saveScroll}
            savedScroll={dashboard.savedScroll}
          />
          <YearSwarm {...dashboard} />
          <div className="grid gap-6 lg:grid-cols-2">
            <AuthorsPanel {...dashboard} />
            <BemWaffle {...dashboard} />
            <StateTiles {...dashboard} />
            <TypeCountryPanel {...dashboard} />
            <HabitatsPanel {...dashboard} className="lg:col-span-2" />
          </div>
        </div>
      </>
    );
  }

  return (
    <div className="bg-white pb-20">
      <h1 className="sr-only">{t("header.explore")}</h1>
      <KpiBand
        kpis={dashboard.hasData ? dashboard.kpis : undefined}
        loading={dashboard.isLoading}
      />
      <div className="container mx-auto px-4 pt-8">
        {body}
        <p className="mt-6 border-l-[3px] border-[#e5e5e5] pl-3 text-[13px] leading-5 text-[#737373]">
          {t("home.dashboard.note")}
        </p>
      </div>
    </div>
  );
}
