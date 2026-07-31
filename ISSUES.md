# Issues — Place-Time

## Open
- [ ] **No issues currently tracked** — created during the 2026-06-30 portfolio
      alignment sweep to complete the standard doc set. Log new issues here as
      found.
- [ ] **Corrupted em dash in the info panel's Geo/Political epoch lines** — `src/ui/app.ts:498,501` build `' â€” ' + description`, a mis-encoded UTF-8 em dash, and every entry in `GEOLOGICAL_EPOCHS`/`POLITICAL_EPOCHS` (`src/core/timescale.ts`) has a non-empty description, so this garbled text renders on almost every cell click. Same broken sequence also appears in code comments at `app.ts:421,456`. Replace with a real em dash (`—`) and re-save the file as UTF-8.
- [ ] **`.time-row` and `.ce-row` use different gaps for the same row layout** — `index.html`: `.time-row { gap: 0.4rem; }` vs `.ce-row { gap: 0.5rem; }`, applied together (`class="time-row ce-row"`) on a second row in the same panel. Pick one value.
- [ ] **`#time-panel`'s outer border uses a different navy than every other divider in the panel** — `index.html`: `#time-panel` border-top is `#1a1a2e`; `.era-btn` border, `#ce-input` border, and the info-panel `<hr>`/border in `src/ui/app.ts` all use `#2a2a3e`. Align the outer border to the same `#2a2a3e` token used everywhere else, unless the outer/inner distinction is deliberate.
- [ ] **Info panel close button is a bare lowercase `x` character, not a real glyph/icon** — `src/ui/app.ts:516`: `<button id="cell-info-close" ...>x</button>`. Every other bit of this panel is deliberately styled; swap for `×` (U+00D7) to match the polish level of the rest.

## Resolved
