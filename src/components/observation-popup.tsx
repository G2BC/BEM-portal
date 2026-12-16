import type { IObservation } from "@/api/species/types/IObservation";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { useTranslation } from "react-i18next";

export const SOURCE_COLORS = {
  mushroom_observer: "#f59e0b",
  specieslink: "#60a5fa",
  bold: "#f9a8d4",
} as const;

export const INATURALIST_NEEDS_ID_COLOR = "#E0E000";
export const INATURALIST_RESEARCH_COLOR = "#75AC00";

/** The fields a popup and the colour helpers need, shared by every observation map. */
export type ObservationPopupData = Pick<
  IObservation,
  "source" | "quality_grade" | "observed_on" | "photo_url" | "url" | "location_obscured"
>;

export const isINaturalistResearchGrade = (qualityGrade: string | null) =>
  qualityGrade === "research" || qualityGrade === "research_grade";

export const isINaturalistResearchObservation = (
  obs: Pick<IObservation, "source" | "quality_grade">
) => obs.source === "inaturalist" && isINaturalistResearchGrade(obs.quality_grade);

export const getObservationColor = (obs: Pick<IObservation, "source" | "quality_grade">) => {
  if (isINaturalistResearchObservation(obs)) {
    return INATURALIST_RESEARCH_COLOR;
  }

  if (obs.source === "inaturalist") {
    return INATURALIST_NEEDS_ID_COLOR;
  }

  return SOURCE_COLORS[obs.source] ?? "#6b7280";
};

export function ObservationPopup({ obs }: { obs: ObservationPopupData }) {
  const { t, i18n } = useTranslation();
  const sourceName = t(`species_page.observations.source_${obs.source}`);
  const sourceColor = getObservationColor(obs);
  const formattedDate = obs.observed_on
    ? new Date(obs.observed_on + "T00:00:00").toLocaleDateString(i18n.language, {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : null;

  const qualityKey = obs.quality_grade
    ? `species_page.observations.quality_${obs.quality_grade}`
    : null;
  const qualityLabel = qualityKey && i18n.exists(qualityKey) ? t(qualityKey) : null;

  return (
    <Card className="w-[200px] overflow-hidden !border-0 outline-none bg-white text-slate-900 shadow-xl py-0 gap-0">
      {obs.photo_url && (
        <img src={obs.photo_url} alt="" className="h-28 w-full object-cover" loading="lazy" />
      )}
      <CardContent className="px-3 pt-1.5 pb-2 space-y-1">
        <p className="text-xs font-semibold" style={{ color: sourceColor }}>
          {sourceName}
        </p>
        <div className="space-y-0.5 text-[11px] text-slate-500">
          {formattedDate && (
            <p>
              {t("species_page.observations.observed_on")}: {formattedDate}
            </p>
          )}
          {qualityLabel && <p>{qualityLabel}</p>}
          {obs.location_obscured && (
            <p className="italic">{t("species_page.observations.location_approximate")}</p>
          )}
        </div>
      </CardContent>
      {obs.url && obs.source !== "mushroom_observer" && (
        <CardFooter className="px-3 pb-2.5 pt-1">
          <a
            href={obs.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] font-medium hover:opacity-70 transition-opacity"
            style={{ color: sourceColor }}
          >
            {t("species_page.observations.view_on_source", { source: sourceName })} →
          </a>
        </CardFooter>
      )}
    </Card>
  );
}
