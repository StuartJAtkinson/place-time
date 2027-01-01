# Local spatial package handoff

Build this checkout with npm ci and npm run build. The package subpath place-time/spatial exports Bounds, RotatedSelection and OsmElement, cosLat metre scales, and the map feature Overpass query. RotatedSelection preserves the existing cx/cy, hw/hh and rot wire names and units; it does not change saved records. Bounds are WGS84 and do not wrap the antimeridian. boundsCells backfills intersecting cells; osmNodeCells backfills node positions only, not complete way/relation geometry or rotated footprints. UK National Grid remains map-merch's responsibility; do not replace it with cosLat.

The rescued qgis-mcp patch fixes executable discovery for generated MCP client configuration. It is not part of the spatial package.

Future evaluation: GPlates/gplately is the first candidate for plate-model-driven coordinate reconstruction; pin a model and validate known reconstruction points before indexing. WorldEngine is useful for synthetic terrain experiments, not historical palaeoclimate evidence. city2graph is a candidate for street adjacency; benchmark extraction on a small OSM fixture and aggregate edges to H3 only after graph construction. These are design notes, not runtime evaluations.

## Shared civic queries

From the checkout, run `npm ci` and `npm run pack:civic`. Install the resulting `dist/place-time-0.1.0.tgz` in the consuming project. The archive includes compiled JavaScript, declarations and the Blood WebAssembly module. The caller provides its own GeoJSON. No server, map tiles, Cesium runtime or Place-Time datasets are required.

### Node

```js
import { civicIndex } from 'place-time/civic/node';

const areas = civicIndex(publishedAreas);
const matches = areas.query(-1.31, 53.69, 2024);
const measurements = matches.map(area => areas.measure(area));
```

### Browser with Vite

```js
import { createCivicIndex } from 'place-time/civic';
import kernelUrl from 'place-time/kernel.wasm?url';

const module = await WebAssembly.compile(await (await fetch(kernelUrl)).arrayBuffer());
const areas = createCivicIndex(module, publishedAreas);
const matches = areas.query(-1.31, 53.69, 2024);
```

Build an index once per immutable layer version and reuse it across actions. Rebuild when the source or its visibility changes. Every query returns matching original feature objects in source order. Pass these objects back to the same index for approximate area in square kilometres, perimeter in kilometres and Polsby–Popper compactness. Drop the index to release its WebAssembly instance.

The index reads WGS84 longitude then latitude, Polygon and MultiPolygon exteriors and holes. Split date-line crossings before indexing. Point and line features are ignored. The integer year is inclusive of both endpoints. `FromYear` and `ToYear` take precedence over `validFrom` and `validTo`. Missing endpoints are open. Dates stored as strings require conversion before indexing. Shared edges use a half-open ray test. The result alone cannot adjudicate disputed boundaries.

For a God’s Eye View style client or organised-commons, supply published organisation or service-area polygons and keep source IDs, licences and geography vintage on their properties. Renderers can resolve the returned IDs against their own scene state. The host applies its existing permissions and handles collaboration. Geometric overlap alone establishes neither membership nor authority.

### Measuring calls

`npm run verify:civic` compares all hits against a reference TypeScript scan for 100 deterministic points across the Wakefield ward layer. It reports setup after parsing and median time per query over nine warm batches. The index includes bounding-box rejection, so the comparison measures the complete algorithms. It excludes loading, network requests, rendering and concurrent users.
