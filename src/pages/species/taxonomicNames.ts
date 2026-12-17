import type { Taxonomy, TaxonomicName } from "@/api/species/types/ISpecie";

export interface DisplayName {
  name: string;
  authors?: string;
  brazilianType?: boolean;
  basionym?: boolean;
  legacy?: boolean;
}

function structuredName(entry: TaxonomicName | null): DisplayName | null {
  const name = entry?.scientific_name?.trim();
  if (!name) return null;
  return {
    name,
    authors: entry?.authors?.trim(),
    brazilianType: entry?.is_brazilian_type_synonym,
  };
}

export function getTaxonomicNames(
  taxonomy: Taxonomy | null | undefined,
  currentName: string | null,
  language: string
): DisplayName[] {
  if (!taxonomy) return [];

  const names = taxonomy.nomenclature;
  // The current API supplies full citations, one per line. Keep their text intact.
  const synonyms: DisplayName[] = Array.isArray(names?.synonyms)
    ? names.synonyms.map(structuredName).filter((entry) => entry !== null)
    : (taxonomy.synonyms ?? "")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((name) => ({ name, legacy: true }));

  const legacyBase = taxonomy.basionym?.trim();
  const base =
    names?.basionym !== undefined
      ? structuredName(names.basionym)
      : legacyBase
        ? { name: legacyBase, legacy: true }
        : null;

  const current = currentName?.trim().toLowerCase();
  const visible = synonyms
    .filter((entry) => entry.name.toLowerCase() !== current)
    .sort((a, b) => a.name.localeCompare(b.name, language, { sensitivity: "base" }));

  if (base && base.name.toLowerCase() !== current) {
    visible.push({ ...base, basionym: true });
  }
  return visible;
}
