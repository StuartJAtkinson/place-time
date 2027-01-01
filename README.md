# Place-Time: Hexagonal Geological to Political Spatial Index

> A queryable spatial index stacking geological → historical → political layers across time, indexed by H3 hexagonal tessellation. Focus area: Five Towns, West Yorkshire.

**Status:** Working proof-of-concept — Phases 0–4 complete, era imagery active  
**Stack:** Blood (WebAssembly) / TypeScript / Node.js / H3-js / Cesium / QGIS<br>
**Budget:** £0 (all open data sources)

---

## Shared civic queries

Run `npm run pack:civic` to produce an installable package under `dist/`. The package exposes the Blood polygon index for Node and browser clients, including map renderers that supply their own published GeoJSON. See [the spatial contract](SPATIAL-CONTRACT.md) for examples. Run `npm run verify:civic` for correctness checks and a local repeated-query benchmark.

## Tectonic mesh

Run `npm run dev` and drag **UK mesh** to follow Five Towns through 0–335 million years. **Find Five Towns** recentres the view after an era jump. The regional model has nine sampled ages. Intermediate positions are approximate. Coastlines refresh on release and use a separate model.

The browser loads the checked-in WebAssembly module. To rebuild it, put Blood 0.0.30, Clang and wasm-ld on PATH and run `npm run build:blood` followed by `npm run verify:blood`. The latter checks the compiled module against the full mesh. See [mesh transitions](research/11-mesh-transitions.md) for the model limits and migration scope.

## What It Does

Given a place and a year, return everything that was happening there — from the bedrock geology to the Norman polity to the modern ward boundary. The CLI query `--place pontefract --year 1086` returns:

- H3 cell at res 7 and 8
- Domesday settlement (Tanshelf → Barkston hundred)
- Cliopatria polity (Norman England, 1085–1093)
- Modern constituency (Normanton, Pontefract and Castleford)
- Ward (Pontefract North)
- BGS bedrock (Yorkshire Coal Measures)

---

## Quick Start

```bash
npm install

# Query the CLI
npm run query -- --place pontefract --year 1086
npm run query -- --place castleford --year 2024
npm run query -- --lat 53.693 --lng -1.310 --year 1350

# Web UI (time slider + layer toggles + click-to-query)
npm run dev   # → http://localhost:5175

# Re-ingest data from sources
npm run ingest:all

# Regenerate H3 grids
npx tsx scripts/phase1-grid-calibration.ts

# Check every Five Towns settlement falls inside the grid
npm run verify:coverage

# Regenerate QGIS project file
npm run build:qgis
```

Known places: `pontefract`, `castleford`, `featherstone`, `knottingley`, `normanton`, `wakefield`

---

## Data Layers

| Layer | Features | Source | License |
|-------|----------|--------|---------|
| Tectonic Plates | 54 | fraxen/tectonicplates | ODC-BY |
| Geological Provinces (BGS) | 49 | BGS OGC API 1:625k bedrock | OGL |
| Five Towns H3 Grid (Res 7) | 187 | Generated (~8.6km edge) | — |
| Five Towns H3 Grid (Res 8) | 1307 | Generated (~4.3km edge) | — |
| Domesday Settlements 1086 | 10 | Palmer/Hull dataset | ODbL |
| Yorkshire Settlements (OSM) | 420 | Overpass API | ODbL |
| Cliopatria UK Polities | 799 | Seshat/Cliopatria (161–2024 CE) | CC-BY-NC |
| West Yorkshire | 1 | ONS Open Geography | OGL |
| Wakefield Metropolitan District | 1 | ONS Open Geography | OGL |
| Westminster Constituencies | 2 | ONS (2022 boundaries) | OGL |
| Wakefield Wards (2023) | 21 | ONS | OGL |

All data in `data/` as GeoJSON. Human-readable label fields: `PCON22NM`, `WD23NM`, `Name` (Cliopatria), `domesdayName`/`modernName`, `name` (OSM), `name`+`rockDescription` (geology), `settlement` (H3).

---

## QGIS

Load all 11 layers in one click:

**Layer > Add from Layer Definition File > `export/place-time-five-towns.qlr`**

The QLR uses paths relative to the `export/` directory (`../data/...`) so it works after cloning to any location.

---

## Architecture

```
H3 hex grid (res 7 + 8, Yorkshire bounding box)
    ↓
Ingestion pipeline (src/ingest/)
    ├── geology.ts      → BGS OGC API + fraxen/tectonicplates
    ├── historical.ts   → Palmer/Hull Domesday + Overpass + Cliopatria
    └── boundaries.ts   → ONS ArcGIS REST (MDC, county, constituencies, wards)
    ↓
GeoJSON bundles (data/)
    ↓
├── CLI query (src/cli/query.ts)          point-in-polygon, temporal filter
├── Web UI  (src/ui/app.ts + index.html)  Cesium globe, time slider, click-to-query
└── QGIS export (export/*.qlr)            layer definition files
```

**HexaLog space** (`src/core/hexalog.ts`): dual-logarithmic time×space grid — Big Bang at res 0 (~5M km²), year 2000 at res 15 (~1m). The H3 resolution scales with the time position so spatial precision matches temporal precision.

**Embedding pipeline** (`src/core/hexalog.ts` `EmbeddingSearchPipeline`): Ollama local model for boundary discovery queries. Scaffolded — requires building a vector index from the GeoJSON bundles.

---

## Five Towns Focus

West Yorkshire cluster sitting at the intersection of:

- **Geological**: Yorkshire Coal Measures, Permian Zechstein, Carboniferous strata
- **Domesday (1086)**: Tanshelf (Pontefract), Leoperce (Castleford), Fernesforde (Featherstone), Chenulvelai (Knottingley), Normentone (Normanton) — Barkston, Osgoldcross and Agbrigg hundreds
- **Medieval**: Honor of Pontefract, monastic holdings, wapentake divisions
- **Modern**: Two Westminster constituencies — *Normanton, Pontefract and Castleford* and *Hemsworth* — illustrating how the 2022 boundary review re-drew the electoral map

Polsby-Popper compactness is implemented: Hemsworth 0.3021 (149.8 km²), NPC 0.2258 (86.3 km²). Historical comparison vs pre-1880 county lines is the remaining piece.

---

## Era Imagery

The Cesium globe switches map layer automatically based on the current year:

| Era | Source | Notes |
|-----|--------|-------|
| > 1800 Ma (pre-CAO2024) | Blank blue globe | No reliable reconstruction data |
| 1800–750 Ma | GPlates / CAO2024 | Archean + Proterozoic coastline reconstruction |
| 750–1 Ma | GPlates / PALEOMAP | Phanerozoic — Cambrian through Quaternary |
| 10 ka – 1800 CE | ESRI World Physical | Physical terrain, no modern cultural features |
| 1800 CE+ | OpenStreetMap | Modern roads, cities |

GPlates returns an equirectangular PNG (green land, white ocean). White pixels are made transparent via `ImageryLayer.colorToAlpha` and the globe base colour is set to `#1a4f7a` (ocean blue), giving a clean green-land / blue-sea block style. Tectonic plate outlines (orange) are overlaid for geological eras (< −10 000 years). Layers are cached after first fetch.

---

## Known Issues / Next Steps

1. **Gerrymandering analysis** — Polsby-Popper implemented for Five Towns (Hemsworth 0.3021, NPC 0.2258); historical comparison vs pre-1880 county lines still to do
2. **Embedding pipeline** — `EmbeddingSearchPipeline.searchSource()` is a placeholder; needs a real vector index
3. **OpenDomesday API offline** — full Yorkshire Domesday: https://hydra.hull.ac.uk/resources/hull:domesdayDisplaySet
4. **Cliopatria license** — CC-BY-NC; commercial use requires alternatives or negotiation

---

## Agent access

[`MCP.md`](MCP.md) specs an MCP server over the query engine — the same
place+year question the CLI answers, plus the timescale an agent needs to read
the answer. Not built yet; the document also records which scripts must stay out
of it (every `ingest:*` and grid-regeneration step).

---

## Links

- H3 (Uber): https://github.com/uber/h3
- BGS OGC API: https://ogcapi.bgs.ac.uk/
- Cliopatria: https://github.com/Seshat-Global-History-Databank/cliopatria
- fraxen/tectonicplates: https://github.com/fraxen/tectonicplates
- ONS Open Geography: https://geoportal.statistics.gov.uk/

---

*Independent project. Not affiliated with any data provider.*
