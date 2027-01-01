# Mesh transitions in Place-Time

## What transfers from Blender

[Blender absolute shape keys](https://docs.blender.org/manual/en/5.0/animation/shape_keys/shape_keys_panel.html) pair shapes with evaluation times. The [Mesh Cache modifier](https://docs.blender.org/manual/en/3.1/modeling/modifiers/modify/mesh_cache.html) relies on consistent vertex order when replaying external samples. Both techniques work here because the mesh stores a persistent vertex ID for each shared corner. A change of H3 resolution would change the topology. Render the two resolutions independently during such a transition to avoid matching unrelated corners.

Place-Time uses the recorded ages 0, 20, 50, 90, 130, 170, 200, 250 and 335 Ma. At 66 Ma the interpolation fraction is 16/40 between the 50 and 90 Ma samples. Each shared corner is evaluated once per age. Adjacent polygons read the same coordinate pair. Exact sample ages use their stored coordinates directly.

## Geological limits

The UK dataset uses MULLER2022. The Blood implementation follows the shorter great-circle arc between consecutive samples. This avoids a long sweep through Greenwich when crossing the date line. It approximates the path between samples. [GPlates reconstructions](https://www.gplates.org/docs/user-manual/Reconstructions/) compose finite rotations through a hierarchy of plate IDs. Independent vertex arcs can distort a rigid plate between samples. A scientific upgrade would evaluate the rotation tree or validate intermediate positions against independent reconstructions from the same model.

At an exact sample, a missing corner suppresses the cell. Between samples, one valid endpoint holds its position and two missing endpoints suppress the cell. That policy can produce a visible step at gaps. The viewer hides the mesh before 335 Ma in the geological past. Live coastline imagery uses PALEOMAP or CAO2024 and may disagree with this regional mesh. The slider previews the mesh while dragging and requests coastlines on release.

## Runtime and verification

[Anomaly Blood](https://github.com/anomalyco/blood/releases/tag/v0.0.30) compiles the time lookup, shared spherical interpolation and displaced bounding-box filtering to WebAssembly. The TypeScript adapter converts vertex IDs to integer indices once. Blood reads contiguous frame and ring buffers. The UK viewport filter assumes no ring crosses the date line. The globe uses ordinary H3 boundaries for dates from 100,000 BCE onwards, matching the lower bound of the numeric year input.

Cesium draws the lines and selected polygon. A click first asks Blood for intersecting displaced bounding boxes, then tests the candidate polygons. The displayed centre is the mean of the displaced corners. The H3 identifier continues to name the source cell. The web UI, ingestion, query CLI and QGIS exports retain their existing toolchains.

Run `npm run build:blood` with Blood 0.0.30 and LLVM 20.1.8 available, then `npm run verify:blood`. The integration test compares every cell at all nine ages against the original mesh and exercises intermediate dates, missing corners, shared IDs, visibility and the date line. It checks implementation consistency. Independent geological validation remains open.
