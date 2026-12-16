import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { useTranslation } from "react-i18next";
import { getObservationColor, type ObservationPopupData } from "./observation-colors";

interface ObservationPopupProps {
  obs: ObservationPopupData;
  /** Shown in italics above the source, for maps that mix species. */
  speciesName?: string;
  /** Text colour of the source name and link, when the mark colour is too light to read. */
  textColor?: string;
}

export function ObservationPopup({ obs, speciesName, textColor }: ObservationPopupProps) {
  const { t, i18n } = useTranslation();
  const sourceName = t(`species_page.observations.source_${obs.source}`);
  const sourceColor = textColor ?? getObservationColor(obs);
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
        {speciesName && <p className="text-[13px] font-semibold italic">{speciesName}</p>}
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
