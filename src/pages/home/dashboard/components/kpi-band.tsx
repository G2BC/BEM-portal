import { HoverPopover } from "@/components/hover-popover";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "react-i18next";
import type { HomeDashboardState } from "../useHomeDashboard";

interface KpiBandProps {
  kpis?: HomeDashboardState["kpis"];
  loading?: boolean;
}

const KPI_CONFIG = [
  { key: "species", label: "species" },
  { key: "genera", label: "genera" },
  { key: "families", label: "families" },
  { key: "brazilianType", label: "brazilian_type" },
  { key: "observations", label: "observations" },
] as const;

/** Same band as explore/components/species-statistics-bar.tsx, for the dashboard selection. */
export function KpiBand({ kpis, loading }: KpiBandProps) {
  const { t, i18n } = useTranslation();
  const numberFormatter = new Intl.NumberFormat(i18n.language);

  return (
    <section className="w-full bg-[#131313] text-white" aria-label={t("home.dashboard.kpis.label")}>
      <div
        aria-live="polite"
        className="container mx-auto grid min-h-[136px] grid-cols-2 items-center gap-x-6 gap-y-7 px-4 py-7 md:grid-cols-5 md:gap-x-10 md:py-8"
      >
        {KPI_CONFIG.map(({ key, label }) => {
          const tip = t(`home.dashboard.kpis.${label}_tip`);
          return (
            <HoverPopover
              key={key}
              triggerWrapper="div"
              triggerClassName="min-w-0 cursor-help"
              contentClassName="max-w-64 border border-white/20 bg-black/90 px-3 py-2 text-xs leading-relaxed text-white/90 shadow-lg"
              content={<p>{tip}</p>}
              trigger={
                <>
                  <p className="text-[14px] font-bold leading-[1.08] text-white md:text-[16px]">
                    {t(`home.dashboard.kpis.${label}`)}
                  </p>
                  {loading || !kpis ? (
                    <Skeleton className="mt-4 h-5 w-12 bg-white/20" />
                  ) : (
                    <p className="mt-3 text-[18px] font-bold leading-none tabular-nums text-white">
                      {numberFormatter.format(kpis[key])}
                    </p>
                  )}
                  <span className="sr-only">{tip}</span>
                </>
              }
            />
          );
        })}
      </div>
    </section>
  );
}
