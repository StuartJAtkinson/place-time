# 10 — God's Eye View: civic spatial layer and scene design

2026-12-30 | Research reference only; no runtime integration yet.
See [suite dossier](../../Atelier/GODS-EYE-VIEW-REFERENCE.md), [video](https://youtu.be/o_FJ1NIH9yw), and local gitignored `../reference/gods-eye-view/` at commit `babef51c65f1897865b537b64eb709b80cc22f6d`.

## Fit

place-time already has the right foundation: Cesium globe, H3, time slider, GeoJSON and existing boundaries/geology. Keep `src/ui/app.ts`, `src/ingest/`, `src/core/hexalog.ts` and the `SPATIAL-CONTRACT.md`/spatial package authoritative. GEV is an interaction/renderer reference, not an additional core stack.

| Reference | Evaluation in existing app |
|---|---|
| docs/CODE-BOUNDARIES.md | Separate source acquisition, normalized records, public layer state and resource lifetime. Do not rewrite the UI just to match upstream. |
| docs/RENDERER-CONTRACT.md | Keep renderer-specific code behind the smallest practical tests; use stub/synthetic public fixtures, no external services. Upstream contract v0 is transitional, not a ready-made stable integration API. |
| src/geo/screenCluster.js + matching tests | Evaluate only for public amenities at coarse zoom; existing Cesium clustering may already be sufficient. It imports KDBush; avoid another dependency unless benchmark warrants it. |
| src/annotations/drawMarks.js and palette | Study drawing and lifecycle concepts for user-created public geographic annotations; dependencies are not in the sparse reference. |
| docs/SCENE-DOCUMENT.md | Versioned scene authoring useful for public historical boundary comparisons, not for importing arbitrary upstream scenes. |
| docs/PERFORMANCE.md | Borrow measurement approach, not the author's reported speed as a claim about this machine. |

## First useful increment

An optional static public civic layer using an existing GeoJSON loader and synthetic library/community venue points or public park polygons. Each layer can expose stable id, title, source and license URL, attribution, geometry type, valid_from/valid_to (historical validity), observed_at (source observation time), fetched_at (local retrieval time), coverage, and status. Coordinates stay WGS84/lon-lat GeoJSON; H3 indexing remains derived from the real geometry and follows the existing resolution policy. Unknown observation time is unknown, not 'now'. No automatic ingestion.

Show/hide, legend, source/freshness/coverage card, and time filter; do not remove existing controls. Continue displaying the last good snapshot with a stale badge after a failed update. A rendered scene records known public layer IDs plus source-version references, year/range, viewport, and manually entered public annotation IDs. Unknown source ids or scene versions fail closed and preserve the existing saved scene. Keep map view data independent from identity data.

Initial candidate public datasets: ONS Open Geography boundary polygons already in the app; existing local historical/geological sources; OSM public amenities under its applicable license; separately evaluate open public timetables and air-quality area observations. Source licenses and any noncommercial limits must be checked before import. No metered 3D tiles or hosted AI by default.

## Acceptance

Use only synthetic or explicitly approved non-personal public data. Existing geological/historical year query still works; existing WGS84/rotated selection package contracts unchanged. Test empty/stale layers, repeated toggles (no renderer-resource leak), invalid ranges/geometry, and no network or private fields in export. Scope is descriptive public geography and environmental context: no personal location trails, cameras, license plates, tactical/installation data or military/individual movement tracking. Do not connect to organised-commons internal membership, canvassing, address, voter or contact data.

The reference is intentionally sparse, not a runnable GEV installation. Do not execute it or automatically install dependencies. Research findings precede any separately reviewed implementation.
