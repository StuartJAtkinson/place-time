# Local spatial package handoff

Build this checkout with npm ci and npm run build. The package subpath place-time/spatial exports Bounds, RotatedSelection and OsmElement, cosLat metre scales, and the map feature Overpass query. RotatedSelection preserves the existing cx/cy, hw/hh and rot wire names and units; it does not change saved records. Bounds are WGS84 and do not wrap the antimeridian. boundsCells backfills intersecting cells; osmNodeCells backfills node positions only, not complete way/relation geometry or rotated footprints. UK National Grid remains map-merch's responsibility; do not replace it with cosLat.

The rescued qgis-mcp patch fixes executable discovery for generated MCP client configuration. It is not part of the spatial package.

Future evaluation: GPlates/gplately is the first candidate for plate-model-driven coordinate reconstruction; pin a model and validate known reconstruction points before indexing. WorldEngine is useful for synthetic terrain experiments, not historical palaeoclimate evidence. city2graph is a candidate for street adjacency; benchmark extraction on a small OSM fixture and aggregate edges to H3 only after graph construction. These are design notes, not runtime evaluations.
