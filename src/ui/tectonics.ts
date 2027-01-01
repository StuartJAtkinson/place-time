export interface Mesh {
  timeStepsMa: number[];
  vertices: Record<string, { plate: string; positions: Record<number, [number, number] | null> }>;
  cells: Record<string, string[]>;
}

interface Kernel {
  memory: WebAssembly.Memory;
  __wasm_call_ctors(): void;
  blood_alloc(bytes: number, alignment: number): number;
  reconstruct(...args: number[]): void;
  visible(...args: number[]): number;
  pick(...args: number[]): number;
}

// One instance owns the buffers for one mesh. Allocate before taking views,
// since growing WebAssembly memory detaches existing ArrayBuffers.
export function createMesh(data: Mesh, instance: WebAssembly.Instance) {
  const api = instance.exports as unknown as Kernel;
  api.__wasm_call_ctors();
  const steps = data.timeStepsMa;
  if (!steps.length || steps.some((t, i) => !Number.isFinite(t) || (i && t <= steps[i - 1]))) {
    throw new Error('Invalid mesh times');
  }
  const vertices = Object.keys(data.vertices);
  const indices = new Map(vertices.map((id, i) => [id, i]));
  const cells = Object.keys(data.cells);
  const ringSize = cells.reduce((n, id) => n + 1 + data.cells[id].length, 0);
  function allocate(bytes: number) {
    const p = api.blood_alloc(bytes, 16) >>> 0;
    if (!p) throw new Error('Mesh allocation failed');
    return p;
  }
  const width = vertices.length * 2;
  const times = allocate(steps.length * 8);
  const frames = allocate(width * steps.length * 8);
  const points = allocate(width * 8);
  const rings = allocate(ringSize * 4);
  const results = allocate(cells.length * 4);
  const buffer = api.memory.buffer;
  new Float64Array(buffer, times, steps.length).set(steps);
  const samples = new Float64Array(buffer, frames, width * steps.length);
  vertices.forEach((id, i) => {
    const positions = data.vertices[id].positions;
    steps.forEach((t, j) => {
      const pt = positions[t];
      samples[j * width + 2 * i] = pt?.[0] ?? 999;
      samples[j * width + 2 * i + 1] = pt?.[1] ?? 0;
    });
  });
  const topology = new Uint32Array(buffer, rings, ringSize);
  let offset = 0;
  for (const id of cells) {
    topology[offset++] = data.cells[id].length;
    for (const vertex of data.cells[id]) {
      const index = indices.get(vertex);
      if (index === undefined) throw new Error('Unknown mesh vertex ' + vertex);
      topology[offset++] = index;
    }
  }
  const coords = new Float64Array(buffer, points, width);
  let age = NaN;
  return {
    maxAge: steps[steps.length - 1],
    setAge(ma: number) {
      if (age === ma) return;
      api.reconstruct(times, steps.length, frames, samples.length, ma, points, width);
      age = ma;
    },
    visible(south: number, west: number, north: number, east: number) {
      const count = api.visible(points, width, rings, ringSize, south, west, north, east, results, cells.length);
      return Array.from(new Uint32Array(buffer, results, count), i => cells[i]);
    },
    pick(lat: number, lng: number) {
      const n = api.pick(points, width, rings, ringSize, lat, lng, results, cells.length);
      return n ? cells[new Uint32Array(buffer, results, 1)[0]] : undefined;
    },
    boundary(id: string): [number, number][] | null {
      if (!data.cells[id]) return null;
      const ring: [number, number][] = [];
      for (const vertex of data.cells[id]) {
        const p = indices.get(vertex)! * 2;
        if (coords[p] === 999) return null;
        ring.push([coords[p], coords[p + 1]]);
      }
      return ring;
    },
    plate(id: string) {
      return data.vertices[data.cells[id]?.[0]]?.plate;
    },
  };
}
