import { readFileSync } from 'node:fs';
import type { FeatureCollection } from 'geojson';
import { createCivicIndex } from './civic.js';

let module: WebAssembly.Module | undefined;

export function civicIndex(layer: FeatureCollection) {
  module ??= new WebAssembly.Module(Uint8Array.from(readFileSync(new URL('../../public/tectonics.wasm', import.meta.url))));
  return createCivicIndex(module, layer);
}
