import { latLngToCell, polygonToCellsExperimental, POLYGON_TO_CELLS_FLAGS } from 'h3-js';

export type Bounds = { north: number; south: number; east: number; west: number };
export type RotatedSelection = { cx: number; cy: number; hw: number; hh: number; rot: number };
export type OsmElement = { id: number; tags?: Record<string, string> } & (
  | { type: 'node'; lat: number; lon: number }
  | { type: 'way'; nodes: number[] }
  | { type: 'relation'; members: { type: 'node' | 'way' | 'relation'; ref: number; role: string }[] }
);

const M = 111_320;
export const metresPerLongitudeDegree = (lat: number): number => M * Math.cos(lat * Math.PI / 180);
export const metresPerLatitudeDegree = M;

export function overpassBounds(b: Bounds): string {
  if (![b.south,b.west,b.north,b.east].every(Number.isFinite) ||
      b.south < -90 || b.north > 90 || b.west < -180 || b.east > 180 ||
      b.south >= b.north || b.west >= b.east) throw new RangeError('Invalid non-wrapping bounds');
  return [b.south,b.west,b.north,b.east].join(',');
}

export function overpassFeatures(b: Bounds, timeout: number): string {
  if (!Number.isSafeInteger(timeout) || timeout <= 0) throw new RangeError('Invalid timeout');
  const bb = overpassBounds(b);
  const ways = ['highway','landuse','leisure','natural','building','waterway','railway']
    .map(tag => `  way["${tag}"](${bb});`).join('\n');
  return `[out:json][timeout:${timeout}];\n(\n${ways}\n  relation["natural"](${bb});\n  relation["landuse"](${bb});\n  node["place"~"city|town|village|hamlet|suburb|neighbourhood|quarter|island"](${bb});\n);\nout body;\n>;\nout skel qt;\n`;
}

export function boundsCells(b: Bounds, resolution: number): string[] {
  overpassBounds(b);
  return polygonToCellsExperimental([[b.south,b.west],[b.south,b.east],[b.north,b.east],[b.north,b.west]],
    resolution, POLYGON_TO_CELLS_FLAGS.containmentOverlapping).sort();
}

export function osmNodeCells(elements: readonly OsmElement[], resolution: number) {
  return elements.flatMap(e => e.type === 'node' ? [{ id: e.id, cell: latLngToCell(e.lat, e.lon, resolution) }] : []);
}
