/**
 * Phase 1 Decision Gate — hex grid coverage check.
 *
 * Every Five Towns settlement (OSM town points + Domesday points) must fall
 * inside a cell of each Five Towns grid. Point-in-polygon against the cell
 * geometry, not latLngToCell: the grid is a custom aligned lattice, so the
 * polygons are the truth. Exits 1 on any miss.
 *
 * Run: npx tsx scripts/validate-grid-coverage.ts
 */

import { readFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import type { FeatureCollection, Point, Polygon, Position } from 'geojson';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const load = <T>(p: string) => JSON.parse(readFileSync(join(ROOT, p), 'utf-8')) as T;

const TOWNS = ['Pontefract', 'Castleford', 'Featherstone', 'Knottingley', 'Normanton'];
const GRIDS = [[7, 323], [8, 2270], [9, undefined]] as const;

/** Ray-cast point-in-ring (outer ring only; grid cells have no holes). */
export function inRing([x, y]: Position, ring: Position[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// self-check: unit square
const sq = [[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]];
console.assert(inRing([0.5, 0.5], sq) && !inRing([1.5, 0.5], sq), 'inRing self-check failed');

const osm = load<FeatureCollection<Point>>('data/historical/yorkshire-settlements-osm.geojson');
const domesday = load<FeatureCollection<Point>>('data/historical/domesday-five-towns.geojson');

const settlements: { name: string; pt: Position }[] = [
  ...TOWNS.map(t => {
    const f = osm.features.find(f => f.properties?.name === t);
    if (!f) throw new Error(`OSM point missing for ${t}`);
    return { name: t, pt: f.geometry.coordinates };
  }),
  ...domesday.features.map(f => ({
    name: `${f.properties?.domesdayName} (Domesday)`, pt: f.geometry.coordinates,
  })),
];

let misses = 0;
for (const [resolution, expected] of GRIDS) {
  const path = `data/five-towns/five-towns-grid-res${resolution}.geojson`;
  const cells = load<FeatureCollection<Polygon>>(path).features;
  if (expected !== undefined) {
    const ids = new Set(cells.map(c => c.id));
    if (cells.length !== expected || ids.size !== expected || ids.has(undefined)) {
      throw new Error(`${path} expected ${expected} distinct cells, found ${cells.length} features and ${ids.size} distinct IDs`);
    }
  }
  const missing = settlements.filter(s => !cells.some(c => inRing(s.pt, c.geometry.coordinates[0])));
  misses += missing.length;
  console.log(`${missing.length ? '✗' : '✓'} ${path}: ${settlements.length - missing.length}/${settlements.length} settlements covered (${cells.length} cells)`);
  for (const s of missing) console.log(`    missing: ${s.name} [${s.pt.join(', ')}]`);
}
process.exit(misses ? 1 : 0);
