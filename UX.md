# UX conventions — Place-Time

Reference only. Values are what `index.html` and `src/ui/app.ts` actually use.

## Colour
| Role | Value |
|---|---|
| Accent: selection, active era button, hover, slider, year readout, Cell Info heading, selected globe cell | `#e94560` |
| Page / globe background | `#060608` |
| Panel background | `rgba(6,6,12,0.88)` time panel, `rgba(6,6,12,0.93)` info panel |
| Dividers and control borders | `#2a2a3e` |
| Body text | `#ccc` |
| Idle button text, close button | `#888` |
| Field labels, era group labels | `#555` |
| Placeholder / secondary values (`loading...`, ratings) | `#444` |
| Input background | `#111` |
| Hex wireframe | white at 0.75 alpha |

Only one accent colour exists, and it means "selected / current" everywhere. Don't add a second one.

## Type and spacing
- Font: `system-ui, sans-serif`.
- Sizes: `0.6rem` group labels (uppercase, `0.08em` tracking), `0.65rem` era buttons, hint text and H3 IDs, `0.72rem` body text and inputs, `0.8rem` panel heading, `0.9rem` bold year readout.
- Row gap: `0.4rem`. Gap between info-panel fields: `0.3rem` (`0.5rem` before the polities block).
- Corner radius: `3px` for controls, `6px` for the floating panel.

## Controls and terms
- Era buttons share one shape: `Name` on the first line, `<small>Date</small>` on the second. Dates use `Ga`/`Ma`/`ka`, `BCE`, `CE`, or a bare year for 1000+ CE.
- Era buttons sit in two groups, labelled `Deep time` and `History`, with a 1px `#2a2a3e` rule between them.
- The time panel is docked to the bottom. The Cell Info panel floats top-right (`3.5rem` / `1rem`) and closes with `×` (U+00D7).
- Key hints sit top-centre: `CLICK a cell · ESC deselect · G home`.
- Info panel fields are a `#555` label above the value: `H3 ID`, `Centroid`, `Era`, `Plate`, `Geo epoch`, `Political epoch`, `Constituency`, `PP compactness`, `H3 res N`, `Cliopatria polities`.
