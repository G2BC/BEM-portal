import {
  INATURALIST_NEEDS_ID_COLOR,
  INATURALIST_RESEARCH_COLOR,
  SOURCE_COLORS,
} from "@/components/observation-colors";
import type { ObservationSource } from "@/api/species/types/IObservation";
import type { FilterDimension } from "./types";

/** BEM categories shown on this page: P1 and P2 never reach it (the API excludes them). */
export const CATEGORIES = [
  "BEM1",
  "BEM2",
  "BEM3",
  "BEM4",
  "BEM5",
  "BEM6",
  "BEM7",
  "BEM8",
  "BEM9",
  "BEM10",
] as const;

export const DIMENSIONS: FilterDimension[] = ["uf", "bem", "decade"];

/** Species of the BEM without any state of occurrence; a value of the "uf" filter. */
export const NO_STATE = "NONE";

/**
 * Sequential ramp from the portal primary #e64420 (OKLCH hue 33.7), validated with the
 * dataviz palette validator (--ordinal, light surface #ffffff), with the ink that keeps
 * labels readable on each step.
 */
export const RAMP = ["#ff9a83", "#fe5c39", "#d63308", "#ae2602", "#841a01"];
export const RAMP_INK = ["#131313", "#131313", "#ffffff", "#ffffff", "#ffffff"];
export const ZERO_FILL = "#f3f3f3";
export const GHOST_FILL = "#ececec";

/** Points: one shape per source, so the source never depends on colour alone. */
export const POINT_SOURCES: { key: ObservationSource; shape: PointShape; color: string }[] = [
  { key: "inaturalist", shape: "circle", color: INATURALIST_RESEARCH_COLOR },
  { key: "mushroom_observer", shape: "diamond", color: SOURCE_COLORS.mushroom_observer },
  { key: "specieslink", shape: "square", color: SOURCE_COLORS.specieslink },
  { key: "bold", shape: "triangle", color: SOURCE_COLORS.bold },
];
export type PointShape = "circle" | "diamond" | "square" | "triangle";

export { INATURALIST_NEEDS_ID_COLOR, INATURALIST_RESEARCH_COLOR };

/**
 * Readable text colour for "aguardando identificação" in this page's popups: the mark
 * colour #E0E000 is about 1.3:1 on white. Approved for this page only (CP1).
 */
export const NEEDS_ID_TEXT_COLOR = "#8a8a00";

/** Mainland Brazil plus a margin; the points map cannot be dragged far away from it. */
export const MAP_MAX_BOUNDS: [[number, number], [number, number]] = [
  [-40, -82],
  [10, -26],
];

export const OSM_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
