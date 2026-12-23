import type { ObservationSource } from "./IObservation";

/** Server policy for points of threatened species (BEM-API OCCURRENCE_POINTS_POLICY). */
export type OccurrencePointsPolicy = "all" | "hide_threatened" | "round" | "clusters_only";

/** [id, species index, lat, lon, source, quality_grade, obscured] */
export type OccurrencePointRow = [
  number,
  number,
  number,
  number,
  ObservationSource,
  string | null,
  boolean,
];

/** [species index, lat, lon, count]: approximate 1-degree cells, never single points. */
export type OccurrenceClusterRow = [number, number, number, number];

export interface IOccurrencePoints {
  generated_at: string;
  policy: OccurrencePointsPolicy;
  /** Scientific names; a row's species index points into this list. */
  species: string[];
  columns: string[];
  rows: OccurrencePointRow[];
  cluster_columns: string[];
  clusters: OccurrenceClusterRow[];
}

/** Popup details; url, photo and coordinates are null when the policy withholds them. */
export interface IOccurrencePointDetail {
  id: number;
  scientific_name: string;
  source: ObservationSource;
  quality: string | null;
  obscured: boolean;
  observed_on: string | null;
  photo_url: string | null;
  url: string | null;
  lat: number | null;
  lon: number | null;
}
