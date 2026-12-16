import type { IDashboardSpecies } from "@/api/species";
import {
  BRANCH_SEPARATOR,
  GENUS_DEPTH,
  ROOT_KEY,
  EMPTY_FILTERS,
  FILTER_PARAMS,
  TAXON_PATH_SEPARATOR,
  TAXON_RANK_FIELDS,
  UNKNOWN_TAXON,
  YEARS_SEPARATOR,
} from "./constants";
import type { DashboardFilterKey, DashboardFilters, TaxonNode } from "./types";

/**
 * Author of the current combination, as stored: for "(Berk.) Pegler" it is "Pegler";
 * for a name without a basionym author it is the whole citation.
 */
export function combiningAuthor(authors: string | null): string | null {
  if (!authors) return null;
  const trimmed = authors.trim();
  if (!trimmed.startsWith("(")) return trimmed || null;
  const close = trimmed.lastIndexOf(")");
  const rest = close >= 0 ? trimmed.slice(close + 1).trim() : "";
  return rest || null;
}

export function taxonPath(species: IDashboardSpecies): string[] {
  return TAXON_RANK_FIELDS.map((field) => (species[field] as string | null) || UNKNOWN_TAXON);
}

const PREDICATES: {
  [K in DashboardFilterKey]: (
    _species: IDashboardSpecies,
    _value: NonNullable<DashboardFilters[K]>
  ) => boolean;
} = {
  taxon: (species, path) => {
    const own = taxonPath(species);
    return path.every((name, index) => own[index] === name);
  },
  years: (species, [from, to]) =>
    species.year != null && species.year >= from && species.year <= to,
  author: (species, author) => combiningAuthor(species.authors) === author,
  country: (species, country) => species.type_country === country,
  bem: (species, bem) => species.bem === bem,
  habitat: (species, habitat) => species.habitats.includes(habitat),
  state: (species, state) => species.distributions.includes(state),
};

/** Species matching every active filter, optionally ignoring one (cross-filtering). */
export function filterSpecies(
  list: IDashboardSpecies[],
  filters: DashboardFilters,
  except?: DashboardFilterKey
): IDashboardSpecies[] {
  const active = (Object.keys(filters) as DashboardFilterKey[]).filter(
    (key) => key !== except && filters[key] != null
  );
  if (!active.length) return list;
  return list.filter((species) =>
    active.every((key) =>
      (PREDICATES[key] as (_species: IDashboardSpecies, _value: unknown) => boolean)(
        species,
        filters[key]
      )
    )
  );
}

export function yearExtent(list: IDashboardSpecies[]): [number, number] | null {
  let min = Infinity;
  let max = -Infinity;
  for (const species of list) {
    if (species.year == null) continue;
    min = Math.min(min, species.year);
    max = Math.max(max, species.year);
  }
  return Number.isFinite(min) ? [min, max] : null;
}

export function buildTaxonTree(list: IDashboardSpecies[]): TaxonNode {
  const makeNode = (
    name: string,
    depth: number,
    parent: TaxonNode | null,
    species: IDashboardSpecies | null
  ): TaxonNode => ({
    key: parent ? `${parent.key}/${name}` : ROOT_KEY,
    name,
    depth,
    value: 0,
    path: parent ? [...parent.path, name] : [],
    children: new Map(),
    kids: [],
    parent,
    species,
  });

  const root = makeNode("Fungi", 0, null, null);
  for (const species of list) {
    let node = root;
    root.value += 1;
    taxonPath(species).forEach((name, index) => {
      let child = node.children.get(name);
      if (!child) {
        const depth = index + 1;
        child = makeNode(name, depth, node, depth > GENUS_DEPTH ? species : null);
        node.children.set(name, child);
      }
      child.value += 1;
      node = child;
    });
  }

  const sortKids = (node: TaxonNode) => {
    node.kids = [...node.children.values()].sort(
      (a, b) => b.value - a.value || a.name.localeCompare(b.name)
    );
    node.kids.forEach(sortKids);
  };
  sortKids(root);
  return root;
}

/** Follows `names` down from `root` and stops at the first unknown name or below genus. */
function walkTaxonPath(root: TaxonNode, names: string[]): TaxonNode[] {
  const nodes: TaxonNode[] = [];
  let node = root;
  for (const name of names) {
    const next = node.children.get(name);
    if (!next || next.depth > GENUS_DEPTH) break;
    nodes.push(next);
    node = next;
  }
  return nodes;
}

/** The single-value filters: valid when at least one species matches the value. */
const VALUE_FILTER_KEYS = ["author", "country", "bem", "habitat", "state"] as const;

/** ?anos=1880-1920 -> a range clamped to the data; the full range is no filter at all. */
export function parseYearsParam(
  value: string | null,
  fullYears: [number, number] | null
): [number, number] | null {
  const match = value?.match(/^(\d{1,4})-(\d{1,4})$/);
  if (!match || !fullYears) return null;
  const a = Number(match[1]);
  const b = Number(match[2]);
  const from = Math.max(Math.min(a, b), fullYears[0]);
  const to = Math.min(Math.max(a, b), fullYears[1]);
  if (from > to || (from === fullYears[0] && to === fullYears[1])) return null;
  return [from, to];
}

export function formatYearsParam([from, to]: [number, number]): string {
  return `${from}${YEARS_SEPARATOR}${to}`;
}

/** Dashboard filters read from the URL; any invalid value falls back to no filter. */
export function parseFilterParams(
  params: URLSearchParams,
  species: IDashboardSpecies[],
  tree: TaxonNode,
  fullYears: [number, number] | null
): DashboardFilters {
  const filters: DashboardFilters = {
    ...EMPTY_FILTERS,
    taxon: parseTaxonParam(params.get(FILTER_PARAMS.taxon), tree),
    years: parseYearsParam(params.get(FILTER_PARAMS.years), fullYears),
  };
  for (const key of VALUE_FILTER_KEYS) {
    const value = params.get(FILTER_PARAMS[key]);
    const matches = PREDICATES[key] as (_species: IDashboardSpecies, _value: string) => boolean;
    filters[key] = value && species.some((item) => matches(item, value)) ? value : null;
  }
  return filters;
}

/** ?no -> the selected group: the longest known prefix of the path, or null for the root. */
export function parseTaxonParam(value: string | null, root: TaxonNode): string[] | null {
  if (!value) return null;
  const nodes = walkTaxonPath(root, value.split(TAXON_PATH_SEPARATOR));
  return nodes.length ? nodes[nodes.length - 1].path : null;
}

export function formatTaxonParam(path: string[]): string {
  return path.join(TAXON_PATH_SEPARATOR);
}

/**
 * ?ramos -> the set of open group keys. Each branch names only its deepest open group;
 * its ancestors are implied. An empty value means no open branch; a value with no known
 * name gives null, so the caller falls back to the default.
 */
export function parseBranchesParam(value: string, root: TaxonNode): Set<string> | null {
  if (value === "") return new Set();
  const keys = new Set<string>();
  for (const branch of value.split(BRANCH_SEPARATOR)) {
    for (const node of walkTaxonPath(root, branch.split(TAXON_PATH_SEPARATOR))) {
      keys.add(node.key);
    }
  }
  return keys.size ? keys : null;
}

/** Open group keys -> ?ramos, keeping only the deepest open group of each branch. */
export function formatBranchesParam(expanded: Set<string>): string {
  const keys = [...expanded].filter((key) => key !== ROOT_KEY);
  return keys
    .filter((key) => !keys.some((other) => other.startsWith(`${key}/`)))
    .map((key) => key.split("/").slice(1).join(TAXON_PATH_SEPARATOR))
    .sort()
    .join(BRANCH_SEPARATOR);
}

export function findTaxonNode(root: TaxonNode, path: string[] | null): TaxonNode | null {
  let node: TaxonNode | undefined = root;
  for (const name of path ?? []) {
    node = node.children.get(name);
    if (!node) return null;
  }
  return node;
}

/**
 * Explore page filters that can carry the dashboard selection: bem, one state
 * (distributions) and a name search. Everything else is reported as not carried.
 */
export function exploreSearchParams(filters: DashboardFilters): {
  params: URLSearchParams;
  notCarried: DashboardFilterKey[];
} {
  const params = new URLSearchParams();
  const notCarried: DashboardFilterKey[] = [];

  if (filters.bem) params.set("bem", filters.bem);
  if (filters.state) params.set("distributions", filters.state);
  if (filters.taxon) {
    const last = filters.taxon[filters.taxon.length - 1];
    if (filters.taxon.length >= GENUS_DEPTH && last !== UNKNOWN_TAXON) params.set("search", last);
    else notCarried.push("taxon");
  }
  (["years", "author", "country", "habitat"] as const).forEach((key) => {
    if (filters[key] != null) notCarried.push(key);
  });

  return { params, notCarried };
}

export function taxonNameText(
  name: string,
  depth: number,
  translate: (_key: string) => string
): string {
  if (depth === 0) return translate("home.dashboard.ranks.root");
  if (name === UNKNOWN_TAXON) return translate("home.dashboard.unknown_taxon");
  return name;
}

/** A citation starting with the basionym author in parentheses marks a new combination. */
export function isNewCombination(authors: string | null): boolean {
  return !!authors && authors.trim().startsWith("(");
}

/** Number of species per key; a species with several keys counts once for each. */
export function countBy<T>(
  list: T[],
  keyOf: (_item: T) => string | string[] | null | undefined
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of list) {
    const keys = keyOf(item);
    for (const key of Array.isArray(keys) ? keys : [keys]) {
      if (key != null && key !== "") counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return counts;
}

/** Entries sorted by count, then name; the selected key is kept even outside the top n. */
export function topEntries(
  counts: Map<string, number>,
  limit: number,
  selected: string | null
): { top: [string, number][]; rest: [string, number][] } {
  const entries = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const top = entries.slice(0, limit);
  if (selected != null && !top.some(([key]) => key === selected)) {
    const extra = entries.find(([key]) => key === selected);
    if (extra) top.push(extra);
  }
  const topKeys = new Set(top.map(([key]) => key));
  return { top, rest: entries.filter(([key]) => !topKeys.has(key)) };
}
