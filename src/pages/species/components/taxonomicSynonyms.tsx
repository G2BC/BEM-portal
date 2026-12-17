import { HoverPopover } from "@/components/hover-popover";
import brazilianTypeSynonymIcon from "@/assets/flags/country_types/TS.png";
import { useTranslation } from "react-i18next";
import type { DisplayName } from "../taxonomicNames";

interface TaxonomicSynonymsProps {
  names: DisplayName[];
  rowLabelClass: string;
  rowValueClass: string;
}

function BrazilianTypeSynonymIcon() {
  const { t } = useTranslation();
  const description = t("common.country_type_descriptions.TS");

  return (
    <HoverPopover
      trigger={
        <img src={brazilianTypeSynonymIcon} alt={description} className="h-5 w-5 shrink-0" />
      }
      triggerClassName="inline-flex shrink-0"
      content={<p>{description}</p>}
    />
  );
}

export function TaxonomicSynonyms({ names, rowLabelClass, rowValueClass }: TaxonomicSynonymsProps) {
  const { t } = useTranslation();
  if (!names.length) return null;

  const onlyBasionym = names.length === 1 && names[0].basionym;
  return (
    <details className="group/names border-b border-slate-200 pb-2 last:border-b-0">
      <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-1 list-none">
        <span className={rowLabelClass}>
          {t(onlyBasionym ? "species_page.taxonomy.basionym" : "species_page.taxonomy.synonyms")}
        </span>
        <span className={`${rowValueClass} text-primary hover:underline`}>
          <span className="group-open/names:hidden">
            {t(onlyBasionym ? "common.expand" : "species_page.taxonomy.view_synonyms")}
          </span>
          <span className="hidden group-open/names:inline">
            {t(onlyBasionym ? "common.collapse" : "species_page.taxonomy.hide_synonyms")}
          </span>
        </span>
      </summary>
      <ul className="space-y-1.5 pt-2">
        {names.map((entry, index) => (
          <li
            key={`${entry.name}-${index}`}
            className="flex items-start gap-2 text-[0.98rem] font-medium text-slate-900"
          >
            {entry.brazilianType ? <BrazilianTypeSynonymIcon /> : null}
            <span className="min-w-0 break-words">
              {entry.legacy ? entry.name : <em>{entry.name}</em>}
              {entry.authors ? ` ${entry.authors}` : null}
              {entry.basionym && !onlyBasionym ? ` — ${t("species_page.taxonomy.basionym")}` : null}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}
