import type { IObservation } from "@/api/species/types/IObservation";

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
