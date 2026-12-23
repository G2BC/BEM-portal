import type { GeoProjection } from "d3-geo";
import type { Feature, Geometry, Position } from "geojson";

/**
 * Where the choropleth draws each state code. A code stays inside its state when its text
 * fits there; small coastal states that do not fit get a code in a column on the right,
 * ordered by latitude, with a leader line; a state enclosed by another (DF) gets a short
 * leader to a free spot inside that state. Geometry only: it does not change with filters.
 */

export const LABEL_SIZE = 11;
/** Space kept on the right of the map for the column of codes. */
export const LABEL_GUTTER = 34;
/** Below this width the codes may shrink (down to 9 px) before leaving their state. */
export const NARROW_WIDTH = 420;
/** States whose projected area exceeds this always keep their code inside, at 11 px. */
const LABEL_AREA = 900;
const COLUMN_LINE = 17;
/** Clearance between a code drawn outside its state (leader) and any other code. */
const LABEL_GAP = 6;
/** Clearance between that code and its host's code, so the two never read as one pair. */
const HOST_GAP = 12;

type Point = [number, number];
type Box = [number, number, number, number]; // x, y, width, height

export type StateLabel =
  | { kind: "inside"; x: number; y: number; size: number }
  | { kind: "column"; x: number; y: number; size: number; leader: Point[] }
  | { kind: "leader"; x: number; y: number; size: number; host: string; leader: Point[] };

export interface LabelShape {
  uf: string;
  feature: Feature<Geometry>;
  cx: number;
  cy: number;
  area: number;
}

/** Projected outer and inner rings of a state, for a planar point-in-polygon test. */
function projectedRings(feature: Feature<Geometry>, projection: GeoProjection): Point[][] {
  const geometry = feature.geometry;
  const polygons: Position[][][] =
    geometry.type === "Polygon"
      ? [geometry.coordinates]
      : geometry.type === "MultiPolygon"
        ? geometry.coordinates
        : [];
  return polygons.flatMap((polygon) =>
    polygon.map((ring) =>
      ring.map((position): Point => projection(position as [number, number]) ?? [NaN, NaN])
    )
  );
}

const ringBounds = new WeakMap<Point[], Box>();
function ringBox(ring: Point[]): Box {
  let box = ringBounds.get(ring);
  if (!box) {
    box = boundsOf([ring]);
    ringBounds.set(ring, box);
  }
  return box;
}

const insideCache = new WeakMap<Point[][], Map<number, boolean>>();

/**
 * Whether a point is inside a state, on a 0.5 px grid (at most 0.35 px off, under the 1 px
 * padding of the text boxes): the searches test the same points many times.
 */
function inside([x, y]: Point, rings: Point[][]): boolean {
  let cache = insideCache.get(rings);
  if (!cache) {
    cache = new Map();
    insideCache.set(rings, cache);
  }
  const gx = Math.round(x * 2);
  const gy = Math.round(y * 2);
  const key = gx * 100003 + gy;
  let result = cache.get(key);
  if (result === undefined) {
    result = insideExact([gx / 2, gy / 2], rings);
    cache.set(key, result);
  }
  return result;
}

/** Even-odd rule over every ring: holes and islands count correctly. */
function insideExact([x, y]: Point, rings: Point[][]): boolean {
  let result = false;
  for (const ring of rings) {
    const [bx, by, bw, bh] = ringBox(ring);
    if (x < bx || x > bx + bw || y < by || y > by + bh) continue; // cannot cross this ring
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) result = !result;
    }
  }
  return result;
}

/** Box of an upper-case code centred on x, with its baseline at `baseline`. */
const capBox = (x: number, baseline: number, width: number, size: number): Box => [
  x - width / 2,
  baseline - 0.72 * size,
  width,
  0.72 * size,
];

/** 5 x 3 samples of a box grown by `pad`. */
function samples([x, y, w, h]: Box, pad = 1): Point[] {
  const out: Point[] = [];
  for (const fx of [0, 0.25, 0.5, 0.75, 1]) {
    for (const fy of [0, 0.5, 1])
      out.push([x - pad + fx * (w + 2 * pad), y - pad + fy * (h + 2 * pad)]);
  }
  return out;
}

const overlaps = (a: Box, b: Box, gap: number) =>
  a[0] < b[0] + b[2] + gap &&
  b[0] < a[0] + a[2] + gap &&
  a[1] < b[1] + b[3] + gap &&
  b[1] < a[1] + a[3] + gap;

/** Candidate centres around (cx, cy) inside the box, nearest first, every `step` px. */
function around(cx: number, cy: number, box: Box, step = 1): Point[] {
  const out: Point[] = [];
  for (let x = box[0]; x <= box[0] + box[2]; x += step) {
    for (let y = box[1]; y <= box[1] + box[3]; y += step) out.push([x, y]);
  }
  return out.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy));
}

function boundsOf(rings: Point[][]): Box {
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (const ring of rings) {
    for (const [x, y] of ring) {
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  }
  return [x0, y0, x1 - x0, y1 - y0];
}

/** Text width of a code; canvas when there is a document, an estimate otherwise. */
export function measureCode(code: string, size: number, fontFamily?: string): number {
  if (typeof document !== "undefined") {
    const context = document.createElement("canvas").getContext("2d");
    if (context) {
      context.font = `700 ${size}px ${fontFamily || "sans-serif"}`;
      const width = context.measureText(code).width;
      if (width > 0) return width;
    }
  }
  return code.length * size * 0.72;
}

export function layoutStateLabels(
  shapes: LabelShape[],
  projection: GeoProjection,
  width: number,
  height: number,
  measure: (_code: string, _size: number) => number
): Record<string, StateLabel> {
  const narrow = width < NARROW_WIDTH;
  const rings = new Map(
    shapes.map((shape) => [shape.uf, projectedRings(shape.feature, projection)])
  );
  const bounds = new Map(shapes.map((shape) => [shape.uf, boundsOf(rings.get(shape.uf)!)]));
  const stateAt = (point: Point) =>
    shapes.find((shape) => inside(point, rings.get(shape.uf)!))?.uf ?? null;
  const labels: Record<string, StateLabel> = {};
  const boxes = new Map<string, Box>();
  const free = (box: Box, gap: number, ignore?: string) =>
    ![...boxes].some(([uf, other]) => uf !== ignore && overlaps(box, other, gap));

  /** First spot inside `uf` where the code fits, nearest to its centroid. */
  const fitInside = (shape: LabelShape, size: number, avoid: (_box: Box) => boolean) => {
    const textWidth = measure(shape.uf, size);
    const shapeRings = rings.get(shape.uf)!;
    for (const [x, y] of around(shape.cx, shape.cy, bounds.get(shape.uf)!)) {
      const baseline = y + 0.36 * size;
      const box = capBox(x, baseline, textWidth, size);
      if (!samples(box).every((point) => inside(point, shapeRings))) continue;
      if (avoid(box)) continue;
      return { x, y: baseline, box };
    }
    return null;
  };

  // 1) large states: inside, at the centroid, 11 px (as before)
  for (const shape of shapes) {
    if (shape.area <= LABEL_AREA) continue;
    const baseline = shape.cy + 0.36 * LABEL_SIZE;
    labels[shape.uf] = { kind: "inside", x: shape.cx, y: baseline, size: LABEL_SIZE };
    boxes.set(shape.uf, capBox(shape.cx, baseline, measure(shape.uf, LABEL_SIZE), LABEL_SIZE));
  }

  // 2) narrow panels: smaller codes inside the state before moving any out
  const rest = shapes.filter((shape) => !labels[shape.uf]);
  const out: LabelShape[] = [];
  for (const shape of rest) {
    let placed = false;
    for (const size of narrow ? [11, 10, 9] : []) {
      const spot = fitInside(shape, size, (box) => !free(box, 1.5));
      if (!spot) continue;
      labels[shape.uf] = { kind: "inside", x: spot.x, y: spot.y, size };
      boxes.set(shape.uf, spot.box);
      placed = true;
      break;
    }
    if (!placed) out.push(shape);
  }

  // A state enclosed by a single other state (DF) has a host: the state found all around it.
  const hostOf = (shape: LabelShape) => {
    const [bx, by, bw, bh] = bounds.get(shape.uf)!;
    const votes = new Map<string, number>();
    for (let a = 0; a < 16; a += 1) {
      const angle = (a / 16) * 2 * Math.PI;
      const found = stateAt([
        bx + bw / 2 + (bw / 2 + 3) * Math.cos(angle),
        by + bh / 2 + (bh / 2 + 3) * Math.sin(angle),
      ]);
      if (!found || found === shape.uf) return null; // touches the sea or the border
      votes.set(found, (votes.get(found) ?? 0) + 1);
    }
    return [...votes].sort((a, b) => b[1] - a[1])[0][0];
  };
  const enclosed = out.map((shape) => ({ shape, host: hostOf(shape) }));

  // 3) the column: coastal states, ordered by latitude, so leaders never cross
  const column = enclosed
    .filter((item) => !item.host)
    .map((item) => item.shape)
    .sort((a, b) => a.cy - b.cy);
  const columnX = width - LABEL_GUTTER + 12;
  const slots = column.map((shape) => shape.cy);
  for (let i = 0; i < slots.length; i += 1) {
    slots[i] = Math.max(slots[i], i ? slots[i - 1] + COLUMN_LINE : LABEL_SIZE);
  }
  for (let i = slots.length - 1; i >= 0; i -= 1) {
    slots[i] = Math.min(slots[i], i === slots.length - 1 ? height - 4 : slots[i + 1] - COLUMN_LINE);
  }
  const elbowX = Math.max(...column.map((shape) => shape.cx)) + 6;
  column.forEach((shape, i) => {
    const y = slots[i] + 0.36 * LABEL_SIZE;
    labels[shape.uf] = {
      kind: "column",
      x: columnX,
      y,
      size: LABEL_SIZE,
      leader: [
        [shape.cx, shape.cy],
        [elbowX, shape.cy],
        [columnX - 3, slots[i]],
      ],
    };
    boxes.set(shape.uf, [
      columnX,
      y - 0.72 * LABEL_SIZE,
      measure(shape.uf, LABEL_SIZE),
      0.72 * LABEL_SIZE,
    ]);
  });

  // 4) enclosed states: a short leader to a free spot inside the host
  for (const { shape, host } of enclosed) {
    if (!host) continue;
    const hostRings = rings.get(host)!;
    const textWidth = measure(shape.uf, LABEL_SIZE);
    const place = (ignore?: string) => {
      for (const radius of [12, 15, 18, 22, 26, 30]) {
        for (let a = 0; a < 16; a += 1) {
          const angle = -Math.PI / 4 + (a / 16) * 2 * Math.PI;
          const x = shape.cx + radius * Math.cos(angle);
          const baseline = shape.cy + radius * Math.sin(angle) + 0.36 * LABEL_SIZE;
          const box = capBox(x, baseline, textWidth, LABEL_SIZE);
          if (!samples(box).every((point) => inside(point, hostRings))) continue;
          if (!free(box, LABEL_GAP, ignore)) continue;
          const hostBox = ignore ? undefined : boxes.get(host);
          if (hostBox && overlaps(box, hostBox, HOST_GAP)) continue;
          const end: Point = [
            Math.min(Math.max(shape.cx, box[0] - 1), box[0] + box[2] + 1),
            Math.min(Math.max(shape.cy, box[1] - 1), box[1] + box[3] + 1),
          ];
          labels[shape.uf] = {
            kind: "leader",
            x,
            y: baseline,
            size: LABEL_SIZE,
            host,
            leader: [[shape.cx, shape.cy], end],
          };
          boxes.set(shape.uf, box);
          return true;
        }
      }
      return false;
    };
    if (place()) continue;
    // No room beside the host's own code: place this one, then move the host's code to
    // another spot inside the host, clear of this code and of its leader.
    const hostShape = shapes.find((item) => item.uf === host);
    if (!hostShape || !labels[host] || !place(host)) continue;
    const leader = (labels[shape.uf] as { leader: Point[] }).leader;
    const onLeader = (box: Box) =>
      [0, 0.25, 0.5, 0.75, 1].some((f) => {
        const x = leader[0][0] + f * (leader[1][0] - leader[0][0]);
        const y = leader[0][1] + f * (leader[1][1] - leader[0][1]);
        return (
          x >= box[0] - 1 && x <= box[0] + box[2] + 1 && y >= box[1] - 1 && y <= box[1] + box[3] + 1
        );
      });
    const size = labels[host].size;
    const own = boxes.get(shape.uf)!;
    const spot = fitInside(
      hostShape,
      size,
      (box) => !free(box, LABEL_GAP, host) || overlaps(box, own, HOST_GAP) || onLeader(box)
    );
    if (spot) {
      labels[host] = { kind: "inside", x: spot.x, y: spot.y, size };
      boxes.set(host, spot.box);
    }
  }

  return labels;
}
