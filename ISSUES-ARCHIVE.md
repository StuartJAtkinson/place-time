# Archive — atelier-harness

## Archived

_Flushed from ISSUES.md on 2026-12-19:_

- [x] **Cell Info centroid hard-codes `N`/`W`** — `src/ui/app.ts:525` prints `${cellLat}N, ${Math.abs(cellLng)}W`, so any cell east of Greenwich (the UK grid runs to 5.05°E; clicks anywhere resolve via `latLngToCell`) shows its longitude as West, and southern-hemisphere latitudes show as North. Pick `E`/`W` and `N`/`S` from the sign. *(found 2026-10-12)* — auto-continue *(resolved 2026-10-12)*
- [x] **Globe highlight used pure red while the rest of the UI used the brand accent** - `src/ui/app.ts` now builds an `ACCENT` colour from `#e94560` and uses it for both the selected cell's fill and outline, so "selected" is one colour across the era buttons, slider, year readout, Cell Info heading and the globe. The legibility argument for pure red was checked against the real terrain palette (pale greens, tans, sea blues) rather than assumed; the accent reads clearly on all of them. *(resolved 2026-08-24)*
- [x] **Three era buttons broke the `Name / Date` label pattern** - `0 CE` and `1900` had no name, `Today` had no date, and all three sat visibly shorter than the other 16. Now `Common Era / 0 CE`, `Victorian / 1900` and `Today / 2024`; all 19 buttons share one shape. *(resolved 2026-08-24)*
- [x] **Corrupted em dash in the info panel's Geo/Political epoch lines** — four literal `â€”` sequences in `src/ui/app.ts` (two rendered, two in comments) replaced with real em dashes. `src/core/timescale.ts` was clean; `app.ts` was the only file in the repo carrying mojibake. Verified in the browser. *(resolved 2026-08-23)*
- [x] **`.time-row` and `.ce-row` use different gaps for the same row layout** — `.ce-row` takes `.time-row`'s `0.4rem`; they are applied to the same element, so the base class wins. *(resolved 2026-08-23)*
- [x] **`#time-panel`'s outer border uses a different navy than every other divider in the panel** — the sole `#1a1a2e` is now `#2a2a3e`, matching `.era-btn`, `#ce-input`, the info-panel border and its `<hr>`. *(resolved 2026-08-23)*
- [x] **Info panel close button is a bare lowercase `x` character** — now `×` (U+00D7). *(resolved 2026-08-23)*
- [x] **"No issues currently tracked" placeholder** — deleted; the file has real history now. *(resolved 2026-08-23)*
