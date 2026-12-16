import topology from "@/assets/geo/br-uf.topo.json";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";

/**
 * State limits from IBGE (Malhas Territoriais v3, minimum quality), bundled with the page:
 * no external map service. Source and licence note: src/assets/geo/br-uf.topo.SOURCE.md.
 */
type StateProperties = { uf: string; codarea: string };

const topo = topology as unknown as Topology<{
  BRUF: GeometryCollection<StateProperties>;
}>;

const collection = feature(topo, topo.objects.BRUF) as FeatureCollection<Geometry, StateProperties>;

export const STATE_FEATURES: {
  collection: FeatureCollection<Geometry, StateProperties>;
  byState: Record<string, Feature<Geometry, StateProperties>>;
} = {
  collection,
  byState: Object.fromEntries(collection.features.map((item) => [item.properties.uf, item])),
};
