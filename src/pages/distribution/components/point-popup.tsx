import { speciesKeys } from "@/api/query-keys";
import { fetchOccurrencePointDetail } from "@/api/species";
import { isINaturalistResearchObservation } from "@/components/observation-colors";
import { ObservationPopup } from "@/components/observation-popup";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { NEEDS_ID_TEXT_COLOR } from "../constants";
import type { MapPoint } from "../types";

interface PointPopupProps {
  point: MapPoint;
  speciesName: string;
  /** Called after the details render, so the map can pan the grown popup into view. */
  onSettled: () => void;
}

/** Popup of one point: species and source at once, the rest loaded when it opens. */
export function PointPopup({ point, speciesName, onSettled }: PointPopupProps) {
  const { t } = useTranslation();
  const detail = useQuery({
    queryKey: speciesKeys.occurrencePoint(point.id),
    queryFn: ({ signal }) => fetchOccurrencePointDetail(point.id, signal),
    staleTime: 1000 * 60 * 60,
    retry: false,
  });

  useEffect(() => {
    if (!detail.isLoading) onSettled();
  }, [detail.isLoading, onSettled]);

  const needsId =
    point.source === "inaturalist" &&
    !isINaturalistResearchObservation({ source: point.source, quality_grade: point.quality });
  const textColor = needsId ? NEEDS_ID_TEXT_COLOR : undefined;

  if (detail.isLoading || detail.isError || !detail.data) {
    return (
      <div className="w-[200px] overflow-hidden rounded-xl bg-white text-slate-900 shadow-xl">
        {detail.isLoading && (
          <div className="h-28 animate-pulse bg-[#eee] motion-reduce:animate-none" />
        )}
        <div className="space-y-1 px-3 pb-2 pt-1.5">
          <p className="text-[13px] font-semibold italic">{speciesName}</p>
          <p className="text-[11px] text-slate-500" role="status">
            {detail.isLoading
              ? t("distribution_page.points.details_loading")
              : t("distribution_page.points.details_error")}
          </p>
        </div>
      </div>
    );
  }

  const data = detail.data;
  return (
    <ObservationPopup
      speciesName={speciesName}
      textColor={textColor}
      obs={{
        source: data.source,
        quality_grade: data.quality,
        observed_on: data.observed_on,
        photo_url: data.photo_url,
        url: data.url,
        location_obscured: data.obscured,
      }}
    />
  );
}
