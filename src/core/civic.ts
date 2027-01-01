import type { Feature, FeatureCollection, Position } from 'geojson';

interface CivicKernel {
  memory: WebAssembly.Memory;
  __wasm_call_ctors(): void;
  blood_alloc(size: number, alignment: number): number;
  prepare_civic(...args: number[]): void;
  locate(...args: number[]): number;
  measure(...args: number[]): void;
}

function checkPoint(x: number, y: number) {
  if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > 180 || Math.abs(y) > 90) {
    throw new RangeError('Expected WGS84 longitude and latitude');
  }
}

/** Build once per immutable public layer. Results reference the original features. */
export function createCivicIndex(module: WebAssembly.Module, layer: FeatureCollection) {
  const api = new WebAssembly.Instance(module).exports as unknown as CivicKernel;
  api.__wasm_call_ctors();
  const features = layer.features.slice();
  const ids = new Map(features.map((feature, id) => [feature, id]));
  const records: number[] = [];
  const rings: Position[][] = [];
  let size = 0;
  for (const [id, { geometry }] of features.entries()) {
    const polygons = geometry?.type === 'MultiPolygon' ? geometry.coordinates
      : geometry?.type === 'Polygon' ? [geometry.coordinates] : [];
    for (const polygon of polygons) {
      polygon.forEach((ring, i) => {
        if (ring.length < 3) throw new RangeError('Incomplete polygon ring');
        const start = size;
        size += ring.length * 2;
        records.push(id, Number(i === 0), start, size);
        rings.push(ring);
      });
    }
  }

  // Allocate all buffers before taking views. One instance owns the layer lifetime.
  function allocate(bytes: number) {
    const ptr = api.blood_alloc(Math.max(bytes, 16), 16) >>> 0;
    if (!ptr) throw new Error('Civic layer allocation failed');
    return ptr;
  }
  const xy = allocate(size * 8);
  const topology = allocate(records.length * 4);
  const bounds = allocate(records.length * 8);
  const dates = allocate(features.length * 16);
  const output = allocate(features.length * 4);
  const metrics = allocate(24);
  const buffer = api.memory.buffer;
  const coords = new Float64Array(buffer, xy, size);
  let offset = 0;
  for (const ring of rings) {
    for (const [x, y] of ring) {
      checkPoint(x, y);
      coords[offset++] = x;
      coords[offset++] = y;
    }
  }
  new Uint32Array(buffer, topology, records.length).set(records);
  const validity = new Float64Array(buffer, dates, features.length * 2);
  features.forEach(({ properties: p }, i) => {
    const from = p?.FromYear ?? p?.validFrom ?? Number.MIN_SAFE_INTEGER;
    const to = p?.ToYear ?? p?.validTo ?? Number.MAX_SAFE_INTEGER;
    if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || from > to) {
      throw new RangeError('Invalid year interval on feature ' + i);
    }
    validity[i * 2] = from;
    validity[i * 2 + 1] = to;
  });
  api.prepare_civic(xy, size, topology, records.length, bounds, records.length);
  const matches = new Uint32Array(buffer, output, features.length);
  const result = new Float64Array(buffer, metrics, 3);
  return {
    query(lng: number, lat: number, year: number): Feature[] {
      checkPoint(lng, lat);
      if (!Number.isSafeInteger(year)) throw new RangeError('Expected an integer year');
      const n = api.locate(xy, size, topology, records.length, bounds, records.length,
        dates, validity.length, lng, lat, year, output, matches.length);
      const found: Feature[] = [];
      for (let i = 0; i < n; i++) found.push(features[matches[i]]);
      return found;
    },
    measure(feature: Feature) {
      const id = ids.get(feature);
      if (id === undefined) throw new Error('Feature is not in this layer');
      api.measure(xy, size, topology, records.length, id, metrics, 3);
      return { areaKm2: result[0], perimKm: result[1], pp: result[2] };
    },
  };
}
