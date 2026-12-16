import { useTranslation } from "react-i18next";
import { GENUS_DEPTH, UNKNOWN_TAXON } from "../constants";

interface TaxonNameProps {
  name: string;
  depth: number;
}

/** Genus and species names in italics; higher ranks upright; a missing rank is labelled. */
export function TaxonName({ name, depth }: TaxonNameProps) {
  const { t } = useTranslation();
  if (depth === 0) return <>{t("home.dashboard.ranks.root")}</>;
  if (name === UNKNOWN_TAXON) return <>{t("home.dashboard.unknown_taxon")}</>;
  return depth >= GENUS_DEPTH ? <i>{name}</i> : <>{name}</>;
}
