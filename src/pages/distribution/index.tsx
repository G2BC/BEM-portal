import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CategoryBars } from "./components/category-bars";
import { Choropleth } from "./components/choropleth";
import { DecadeChart } from "./components/decade-chart";
import { FilterBar } from "./components/filter-bar";
import { PointsMap } from "./components/points-map";
import { StateMosaic } from "./components/state-mosaic";
import { useDistributionPage } from "./useDistributionPage";

export default function DistributionPage() {
  const { t } = useTranslation();
  const page = useDistributionPage();

  let body: React.ReactNode;
  if (page.isLoading) {
    body = (
      <div role="status" className="flex items-center gap-3 py-16 text-[#737373]">
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
        {t("distribution_page.loading")}
      </div>
    );
  } else if (page.isError) {
    body = (
      <div role="alert" className="flex flex-col items-start gap-4 py-16">
        <p>{t("distribution_page.error")}</p>
        <Button variant="outline" onClick={() => page.refetch()}>
          {t("distribution_page.retry")}
        </Button>
      </div>
    );
  } else if (!page.hasData) {
    body = <p className="py-16 text-[#737373]">{t("distribution_page.empty")}</p>;
  } else {
    body = (
      <>
        <div className="grid gap-5 lg:grid-cols-12">
          <Choropleth {...page} className="lg:col-span-5" />
          <PointsMap {...page} className="lg:col-span-7" />
        </div>
        <h2 className="mb-1 mt-9 text-2xl font-bold leading-tight">
          {t("distribution_page.charts.title")}
        </h2>
        <p className="mb-4 max-w-[75ch] text-[15px] text-[#737373]">
          {t("distribution_page.charts.description")}
        </p>
        <div className="grid gap-5 lg:grid-cols-12">
          <CategoryBars {...page} className="lg:col-span-4" />
          <StateMosaic {...page} className="lg:col-span-8" />
          <DecadeChart {...page} className="lg:col-span-12" />
        </div>
      </>
    );
  }

  return (
    <div className="bg-white pb-20">
      <section className="bg-[#131313] py-11 text-white md:pb-12 md:pt-14">
        <div className="container mx-auto px-4">
          <h1 className="font-hero text-[36px] font-semibold leading-[1.1] tracking-[-0.02em] text-[#f8faf7] md:text-[52px]">
            {t("distribution_page.title")}
          </h1>
          <p className="mt-3.5 max-w-[68ch] text-[17px] leading-relaxed text-[#d4d4d4]">
            {t("distribution_page.description")}
          </p>
        </div>
      </section>
      {page.hasData && <FilterBar {...page} />}
      <div className="container mx-auto px-4 pt-6">{body}</div>
    </div>
  );
}
