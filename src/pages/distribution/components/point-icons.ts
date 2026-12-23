import type { ObservationSource } from "@/api/species/types/IObservation";
import { getObservationColor } from "@/components/observation-colors";
import L from "leaflet";
import { POINT_SOURCES, type PointShape } from "../constants";

const RING = "#131313";

/** SVG of a point mark: one shape per source, ringed in ink so light colours stay visible. */
export function shapeSvg(shape: PointShape, color: string, size = 14): string {
  const body = {
    circle: `<circle cx="6" cy="6" r="5" fill="${color}" stroke="${RING}" stroke-width="1.5"/>`,
    diamond: `<path d="M6 .8L11.2 6L6 11.2L.8 6Z" fill="${color}" stroke="${RING}" stroke-width="1.5" stroke-linejoin="round"/>`,
    square: `<rect x="1" y="1" width="10" height="10" rx="1.5" fill="${color}" stroke="${RING}" stroke-width="1.5"/>`,
    triangle: `<path d="M6 .8L11.4 11H.6Z" fill="${color}" stroke="${RING}" stroke-width="1.5" stroke-linejoin="round"/>`,
  }[shape];
  return `<svg width="${size}" height="${size}" viewBox="-1 -1 14 14" aria-hidden="true">${body}</svg>`;
}

/** A dashed area instead of a point: the source made the coordinate imprecise on purpose. */
export function approximateSvg(color: string, size = 26): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="11.5" fill="${color}" fill-opacity=".3" stroke="${RING}" stroke-width="1.5" stroke-dasharray="3 2.5"/></svg>`;
}

export const shapeOf = (source: ObservationSource): PointShape =>
  POINT_SOURCES.find((item) => item.key === source)?.shape ?? "circle";

const iconCache = new Map<string, L.DivIcon>();

export function pointIcon(
  source: ObservationSource,
  quality: string | null,
  obscured: boolean
): L.DivIcon {
  const color = getObservationColor({ source, quality_grade: quality });
  const key = `${source}|${color}|${obscured}`;
  let icon = iconCache.get(key);
  if (!icon) {
    icon = obscured
      ? L.divIcon({
          className: "bem-point-icon",
          iconSize: [26, 26],
          iconAnchor: [13, 13],
          popupAnchor: [0, -12],
          html: approximateSvg(color),
        })
      : L.divIcon({
          className: "bem-point-icon",
          iconSize: [14, 14],
          iconAnchor: [7, 7],
          popupAnchor: [0, -8],
          html: shapeSvg(shapeOf(source), color),
        });
    iconCache.set(key, icon);
  }
  return icon;
}

/** Cluster badge: a ring split by source, with the count in the middle. */
export function clusterIcon(
  sources: ObservationSource[],
  label: string,
  ariaLabel: string
): L.DivIcon {
  const total = sources.length;
  const counts = POINT_SOURCES.map(
    (item) => sources.filter((source) => source === item.key).length
  );
  const size = total < 50 ? 34 : total < 300 ? 42 : 50;
  const outer = size / 2 - 2;
  const inner = outer - 5;
  const present = counts.filter(Boolean).length;
  const gap = present > 1 ? 0.08 : 0;
  const point = (radius: number, angle: number) =>
    `${(radius * Math.cos(angle)).toFixed(2)},${(radius * Math.sin(angle)).toFixed(2)}`;
  let start = -Math.PI / 2;
  let arcs = "";
  counts.forEach((count, index) => {
    if (!count) return;
    const color = POINT_SOURCES[index].color;
    if (present === 1) {
      arcs += `<circle r="${(outer + inner) / 2}" fill="none" stroke="${color}" stroke-width="${outer - inner}"/>`;
      return;
    }
    const end = start + (count / total) * 2 * Math.PI - gap;
    const large = end - start > Math.PI ? 1 : 0;
    arcs += `<path d="M${point(outer, start)}A${outer},${outer} 0 ${large} 1 ${point(outer, end)}L${point(inner, end)}A${inner},${inner} 0 ${large} 0 ${point(inner, start)}Z" fill="${color}"/>`;
    start = end + gap;
  });
  const escaped = ariaLabel.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  return L.divIcon({
    className: "bem-point-icon",
    iconSize: [size, size],
    html: `<svg width="${size}" height="${size}" viewBox="${-size / 2} ${-size / 2} ${size} ${size}" role="img" aria-label="${escaped}"><circle r="${outer + 1}" fill="#fff" stroke="#131313" stroke-opacity=".25"/>${arcs}<text y="4" text-anchor="middle" font-size="${total >= 1000 ? 10 : 11.5}" font-weight="700" fill="#131313" font-family="Titillium Web, sans-serif">${label}</text></svg>`,
  });
}

/** Approximate area for threatened species under the clusters_only policy: count only. */
export function areaIcon(label: string, ariaLabel: string): L.DivIcon {
  const escaped = ariaLabel.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  return L.divIcon({
    className: "bem-point-icon",
    iconSize: [34, 34],
    html: `<svg width="34" height="34" viewBox="0 0 34 34" role="img" aria-label="${escaped}"><circle cx="17" cy="17" r="15" fill="#737373" fill-opacity=".18" stroke="#131313" stroke-width="1.5" stroke-dasharray="3 2.5"/><text x="17" y="21" text-anchor="middle" font-size="11" font-weight="700" fill="#131313" font-family="Titillium Web, sans-serif">${label}</text></svg>`,
  });
}
