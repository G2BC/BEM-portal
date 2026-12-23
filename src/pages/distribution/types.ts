import type { ObservationSource } from "@/api/species/types/IObservation";

export type FilterDimension = "uf" | "bem" | "decade";

export interface DistributionFilters {
  /** State codes, plus NO_STATE for species without a state of occurrence. */
  uf: Set<string>;
  bem: Set<string>;
  decade: Set<number>;
}

/** One species of the page, from the dashboard statistics. */
export interface MapSpecies {
  name: string;
  bem: string | null;
  year: number | null;
  decade: number | null;
  /** State codes, or [NO_STATE]. */
  ufs: string[];
}

export interface StateCount {
  /** Species of the state matching every filter except the state filter. */
  n: number;
  /** Same, ignoring the category filter too: the base of the category share. */
  base: number;
  /** Every species of the state. */
  full: number;
  list: MapSpecies[];
}

export interface StateCounts {
  byState: Record<string, StateCount>;
  none: number;
  noneFull: number;
}

export interface MapPoint {
  id: number;
  /** Index into the page's species list. */
  species: number;
  lat: number;
  lon: number;
  source: ObservationSource;
  quality: string | null;
  obscured: boolean;
}

export interface MapCluster {
  species: number;
  lat: number;
  lon: number;
  count: number;
}

export interface ChoroplethScale {
  /** With a category filter, each state shows the share of its species in that category. */
  share: boolean;
  value: (_count: StateCount) => number | null;
  /** Class index into colors, or -1 for zero / no species. */
  classOf: (_value: number | null) => number;
  labels: string[];
  colors: string[];
  inks: string[];
}
