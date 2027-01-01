import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { FeatureCollection, Position } from 'geojson';
import { civicIndex } from '../src/core/civic-node.js';

const square = (x: number, size: number) => [[x,x],[x+size,x],[x+size,x+size],[x,x+size],[x,x]];
const layer: FeatureCollection = { type: 'FeatureCollection', features: [
  { type: 'Feature', properties: { validFrom: -5, validTo: 5 }, geometry: {
    type: 'MultiPolygon', coordinates: [[square(0, 4), square(1, 2)], [square(6, 2)]],
  } },
  { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [square(0, 4)] } },
] };
const demo = civicIndex(layer);
const [multi, plain] = layer.features;
assert.deepEqual(demo.query(0.5, 0.5, -5), [multi, plain]);
assert.deepEqual(demo.query(2, 2, 0), [plain]);
assert.deepEqual(demo.query(7, 7, 5), [multi]);
assert.deepEqual(demo.query(7, 7, 6), []);
assert.deepEqual(demo.query(0.5, 0.5, -6), [plain]);
assert(demo.measure(multi).perimKm > demo.measure(plain).perimKm);
assert(Math.abs(demo.measure(plain).pp - Math.PI / 4) < 0.00001);
assert.throws(() => demo.query(NaN, 0, 0), RangeError);
assert.throws(() => demo.query(0, 0, 1.5), RangeError);
assert.deepEqual(civicIndex({ type: 'FeatureCollection', features: [] }).query(0, 0, 0), []);

// Reference ray casting with the same hole semantics as the Blood index.
function inside(x: number, y: number, ring: Position[]) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

const load = (path: string): FeatureCollection => JSON.parse(readFileSync(path, 'utf8'));
const wards = load('data/boundaries/wards-wakefield.geojson');
const before = performance.now();
const index = civicIndex(wards);
console.log('Ward index setup after JSON parsing (ms)', (performance.now() - before).toFixed(2));
const points = Array.from({length: 100}, (_, i) => [-1.59 + i % 10 * 0.04, 53.57 + Math.floor(i / 10) * 0.02]);
function reference(x: number, y: number) {
  return wards.features.filter(({ geometry: g }) => {
    const polygons = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    return polygons.some(poly => inside(x, y, poly[0]) && !poly.slice(1).some(hole => inside(x, y, hole)));
  });
}
for (const [x, y] of points) assert.deepEqual(index.query(x, y, 2024), reference(x, y));
assert.equal(index.query(-1.3093, 53.6934, 2024)[0].properties?.WD23NM, 'Pontefract North');
const plates = civicIndex(load('data/geology/tectonic_plates.geojson'));
assert.equal(plates.query(-1.31, 53.69, 0)[0].properties?.PlateName, 'Eurasia');
const district = civicIndex(load('data/boundaries/wakefield-mdc.geojson'));
assert.equal(district.query(-1.31, 53.69, 2024)[0].properties?.LAD23NM, 'Wakefield');
assert.deepEqual(district.query(0, 0, 2024), []);
const history = civicIndex(load('data/historical/cliopatria-uk.geojson'));
assert(history.query(-1.3093, 53.6934, 1086).some(f => f.properties?.Name === 'Norman England'));

function measure(query: (x: number, y: number) => unknown[], repeats: number) {
  const batches = [];
  let hits = 0;
  for (let batch = 0; batch < 12; batch++) {
    const start = performance.now();
    for (let i = 0; i < repeats; i++) {
      for (const [x,y] of points) hits += query(x,y).length;
    }
    batches.push((performance.now() - start) * 1000 / (points.length * repeats));
  }
  assert(hits > 0);
  return batches.slice(3).sort((a,b) => a-b)[4];
}
console.log('Median warm microseconds per ward query over nine batches');
console.log('TypeScript scan', measure(reference, 1).toFixed(2));
console.log('Blood index', measure((x,y) => index.query(x,y,2024), 25).toFixed(2));
