# MCP — place-time

**Design spec.** No MCP server exists yet.

- **Proposed server:** `place-time`
- **Transport:** stdio
- **Backs onto:** `src/core/` directly — not the Vite app, not the CLI

## Why this repo wants one

The whole project answers **one question shape**: *given a place and a year,
what was there?* That is already the CLI's entire surface
(`npm run query -- --place pontefract --year 1086`), and it is exactly the shape
of a tool call — small structured input, structured layered answer.

There is no ambiguity to resolve about what the tools should be, which is rare.
The repo has already decided.

## Tools

| Tool | Params | Returns | Backs onto |
|---|---|---|---|
| `query_place_time` | `place \| (lat,lng)`, `year` | the full stack: H3 cell at res 7/8, Domesday settlement, polity, constituency, ward, bedrock | `src/cli/query.ts` |
| `list_places` | — | known place slugs (`pontefract`, `castleford`, `featherstone`, `knottingley`, `normanton`, `wakefield`) | the gazetteer the CLI resolves against |
| `get_hexalog_cell` | `lat`, `lng`, `year \| timePos` | the HexaLog coordinate — cell id, resolution, edge length, area | `getHexaLogCell`, `hexAreaKm2`, `hexEdgeLengthM` |
| `cell_neighbours` | `cellId`, `timePos` | adjacent cells at that time position | `getHexaLogNeighbors` |
| `epochs_at` | `year` | geological and political epoch at that year | `geologicalEpochAtYear`, `politicalEpochAtYear` |
| `epochs_in_range` | `fromYear`, `toYear` | every epoch spanning the range | `geologicalEpochsInRange`, `politicalEpochsInRange` |
| `describe_resolution` | `timePos` | what an H3 resolution *means* at that depth in time | `describeResolution` |

`query_place_time` is the tool worth building the server for. The rest is what
makes its answers interpretable — an agent handed a res-8 cell id and a year
with no way to ask what that resolution represents will invent one.

## Resources

| URI | Contents |
|---|---|
| `placetime://timescale` | the timescale config — the year↔position mapping every other answer depends on |
| `placetime://places` | the gazetteer |

The timescale belongs as a resource rather than a tool: it is a fixed reference
table, and an agent that reads it once stops guessing at the nonlinear
year-to-position curve for the rest of the conversation.

## What must NOT be a tool

- **Every `ingest:*` script.** `ingest:geology`, `ingest:historical`,
  `ingest:boundaries`, `ingest:all` hit external open-data sources and rewrite
  `data/`. Long, rate-limited, and destructive to the corpus the query tools
  read. These are maintenance you run knowingly.
- **`generate:h3`, `optimise:grid`, `build:timescale`, `build:tectonic`.** Grid
  regeneration changes the coordinate system underneath every cached answer.
  Nothing should be able to trigger that mid-conversation.
- **`build:qgis`, `install:qgis`.** Writes project files and installs software.

The line is clean here and worth stating plainly: **this server reads `data/`,
it never writes it.** The ingest pipeline is the repo's slow, deliberate half;
the query engine is the fast, safe half. Only the second one gets tools.

## Implementation note

Wrap `src/core/`, not the CLI, and not the dev server on
**http://localhost:5175**. The CLI is an argv parser over the core functions and
the web UI is a Cesium view over the same; going through either adds a process
launch or an HTTP hop for no gain. One `@modelcontextprotocol/sdk` stdio server
importing the same modules `src/cli/query.ts` does keeps one source of truth.

## Scope caveat

The data is **Five Towns, West Yorkshire** — six known places. Say so in every
tool description. A model given a tool called `query_place_time` will otherwise
try Rome, get nothing, and report the tool as broken rather than the query as
out of area.
