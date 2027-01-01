import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createMesh, type Mesh } from '../src/ui/tectonics.js';

const module = new WebAssembly.Module(Uint8Array.from(readFileSync('public/tectonics.wasm')));
const data: Mesh = JSON.parse(readFileSync('public/tectonic-mesh.json', 'utf8'));
const mesh = createMesh(data, new WebAssembly.Instance(module));
const id = '86194210fffffff';
for (const t of data.timeStepsMa) {
  mesh.setAge(t);
  const visible = new Set(mesh.visible(-90, -180, 90, 180));
  for (const [cell, vertices] of Object.entries(data.cells)) {
    const expected = vertices.map(v => data.vertices[v].positions[t]);
    const complete = expected.every(Boolean);
    assert.equal(visible.has(cell), complete, cell);
    assert.deepEqual(mesh.boundary(cell), complete ? expected : null, cell);
  }
}
const last = mesh.boundary(id);
mesh.setAge(540);
assert.deepEqual(mesh.boundary(id), last);
mesh.setAge(66);
const ring = mesh.boundary(id)!;
const [lat, lng] = ring[0];
assert(mesh.visible(lat, lng, lat, lng).includes(id));
assert(!mesh.visible(53.69, -1.31, 53.69, -1.31).includes(id));
assert.equal(mesh.plate(id), 'Eurasia');
assert.equal(mesh.pick(48.8935, -5.7264), id);
assert.equal(mesh.pick(0, 0), undefined);

const fixture = createMesh({
  timeStepsMa: [0, 20, 50],
  vertices: {
    a: { plate: 'test', positions: { 0: [0, 179], 20: [0, -179], 50: [0, -149] } },
    b: { plate: 'test', positions: { 0: null, 20: null, 50: [1, 2] } },
  },
  cells: { first: ['a'], second: ['b', 'a'] },
}, new WebAssembly.Instance(module));
fixture.setAge(10);
assert(Math.abs(Math.abs(fixture.boundary('first')![0][1]) - 180) < 1e-8);
assert.equal(fixture.boundary('second'), null);
fixture.setAge(35);
assert.deepEqual(fixture.boundary('second')![0], [1, 2]);
assert.deepEqual(fixture.boundary('second')![1], fixture.boundary('first')![0]);
assert(Math.abs(fixture.boundary('first')![0][1] + 164) < 1e-8);
console.log('Blood mesh verified across all nine frames, displaced visibility and interpolation fixtures.');
