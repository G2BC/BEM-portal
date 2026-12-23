import { STATE_TILES } from "@/components/data-viz/constants";
import { DIMENSIONS, NO_STATE, RAMP, RAMP_INK } from "./constants";
import type {
  ChoroplethScale,
  DistributionFilters,
  FilterDimension,
  MapSpecies,
  StateCounts,
} from "./types";

export const emptyFilters = (): DistributionFilters => ({
  uf: new Set(),
  bem: new Set(),
  decade: new Set(),
});

const valuesOf = (species: MapSpecies, dimension: FilterDimension): (string | number | null)[] =>
  dimension === "uf" ? species.ufs : dimension === "bem" ? [species.bem] : [species.decade];

/**
 * Crossfilter rule: values of one dimension combine with OR (state A or B), dimensions
 * combine with AND (state A and BEM5). `except` ignores dimensions, so each chart can show
 * its own bars against the other filters only.
 */
export function passes(
  species: MapSpecies,
  filters: DistributionFilters,
  except: FilterDimension[] = []
): boolean {
  for (const dimension of DIMENSIONS) {
    const selected = filters[dimension] as Set<string | number>;
    if (except.includes(dimension) || selected.size === 0) continue;
    if (!valuesOf(species, dimension).some((value) => value != null && selected.has(value))) {
      return false;
    }
  }
  return true;
}

export const hasFilters = (filters: DistributionFilters) =>
  DIMENSIONS.some((dimension) => filters[dimension].size > 0);

export const hasOtherFilters = (filters: DistributionFilters, dimension: FilterDimension) =>
  DIMENSIONS.some((other) => other !== dimension && filters[other].size > 0);

export function stateCounts(
  species: MapSpecies[],
  states: string[],
  filters: DistributionFilters
): StateCounts {
  const byState: StateCounts["byState"] = {};
  for (const uf of states) byState[uf] = { n: 0, base: 0, full: 0, list: [] };
  let none = 0;
  let noneFull = 0;
  for (const item of species) {
    const counted = passes(item, filters, ["uf"]);
    const inBase = passes(item, filters, ["uf", "bem"]);
    if (item.ufs[0] === NO_STATE) {
      noneFull += 1;
      if (counted) none += 1;
      continue;
    }
    for (const uf of item.ufs) {
      const count = byState[uf];
      if (!count) continue;
      count.full += 1;
      if (counted) {
        count.n += 1;
        count.list.push(item);
      }
      if (inBase) count.base += 1;
    }
  }
  return { byState, none, noneFull };
}

/**
 * Five-class scale. Counts use quantile breaks over the states with species; a category
 * filter switches to its share of each state's species, in fixed 20% classes.
 */
export function choroplethScale(
  counts: StateCounts,
  states: string[],
  share: boolean,
  formatNumber: (_value: number) => string
): ChoroplethScale {
  if (share) {
    return {
      share,
      value: (count) => (count.base ? count.n / count.base : null),
      classOf: (value) =>
        value == null || value <= 0 ? -1 : Math.min(4, Math.ceil(value * 5) - 1),
      labels: ["1–20%", "21–40%", "41–60%", "61–80%", "81–100%"],
      colors: RAMP,
      inks: RAMP_INK,
    };
  }
  const nonZero = states
    .map((uf) => counts.byState[uf].n)
    .filter((value) => value > 0)
    .sort((a, b) => a - b);
  const max = nonZero[nonZero.length - 1] ?? 0;
  const quantile = (p: number) =>
    nonZero[Math.min(nonZero.length - 1, Math.floor(p * nonZero.length))];
  const breaks = nonZero.length
    ? [...new Set([0.2, 0.4, 0.6, 0.8].map((p) => Math.max(1, quantile(p))))].filter((v) => v < max)
    : [];
  const classes = breaks.length + 1;
  const steps =
    classes === 1
      ? [4]
      : classes === 2
        ? [1, 4]
        : classes === 3
          ? [0, 2, 4]
          : classes === 4
            ? [0, 1, 3, 4]
            : [0, 1, 2, 3, 4];
  const labels: string[] = [];
  let low = 1;
  for (let index = 0; index < classes; index += 1) {
    const high = index < breaks.length ? breaks[index] : max;
    labels.push(low === high ? formatNumber(low) : `${formatNumber(low)}–${formatNumber(high)}`);
    low = high + 1;
  }
  return {
    share,
    value: (count) => count.n,
    classOf: (value) => {
      if (!value) return -1;
      let index = 0;
      while (index < breaks.length && value > breaks[index]) index += 1;
      return index;
    },
    labels,
    colors: steps.map((step) => RAMP[step]),
    inks: steps.map((step) => RAMP_INK[step]),
  };
}

/** Every decade from the first to the last, including empty ones. */
export function decadeRange(species: MapSpecies[]): number[] {
  const decades = species.map((item) => item.decade).filter((d): d is number => d != null);
  if (!decades.length) return [];
  const out: number[] = [];
  for (let decade = Math.min(...decades); decade <= Math.max(...decades); decade += 10) {
    out.push(decade);
  }
  return out;
}

/** States north to south, then west to east: the tab order of the map and the mosaic. */
export const byTileOrder = (a: string, b: string) =>
  (STATE_TILES[a]?.[1] ?? 99) - (STATE_TILES[b]?.[1] ?? 99) ||
  (STATE_TILES[a]?.[0] ?? 99) - (STATE_TILES[b]?.[0] ?? 99);

export function toggleValue<T>(set: Set<T>, value: T): Set<T> {
  const next = new Set(set);
  if (next.has(value)) next.delete(value);
  else next.add(value);
  return next;
}
