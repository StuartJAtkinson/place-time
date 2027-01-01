import * as Cesium from 'cesium';
import {
  polygonToCells, cellToBoundary, cellToLatLng,
  latLngToCell, getRes0Cells, cellToChildren,
} from 'h3-js';
import { COLUMN_TOP_M, hexAreaKm2 } from '../core/hexalog.js';
import { constituencyCompactness } from '../core/compactness.js';
import { yearToPosition, geologicalEpochAtPosition, politicalEpochAtPosition, DEFAULT_CONFIG } from '../core/timescale.js';

import { createMesh, type Mesh } from './tectonics.js';

let mesh: ReturnType<typeof createMesh> | undefined;
const ageSlider = document.querySelector<HTMLInputElement>('#mesh-age')!;
const meshStatus = document.querySelector<HTMLOutputElement>('#mesh-status')!;
const focusButton = document.querySelector<HTMLButtonElement>('#mesh-focus')!;

function geological(): boolean {
  return currentYear < -100_000;
}

function boundaryFor(id: string): [number, number][] | null {
  return geological() ? mesh?.boundary(id) ?? null : cellToBoundary(id);
}

Cesium.Ion.defaultAccessToken = '';

const GRID_RESOLUTION = 6;

function resolutionForYear(year: number): number | null {
  return year < -4_540_000_000 ? null : GRID_RESOLUTION;
}

// ---------------------------------------------------------------------------
// Viewer
// ---------------------------------------------------------------------------
const viewer = new Cesium.Viewer('cesiumContainer', {
  imageryProvider: false as unknown as Cesium.ImageryProvider,
  terrainProvider: new Cesium.EllipsoidTerrainProvider(),
  baseLayerPicker: false as unknown as boolean,
  geocoder: false as unknown as boolean,
  homeButton: false as unknown as boolean,
  sceneModePicker: false as unknown as boolean,
  navigationHelpButton: false as unknown as boolean,
  animation: false as unknown as boolean,
  timeline: false as unknown as boolean,
  fullscreenButton: false as unknown as boolean,
  selectionIndicator: false as unknown as boolean,
  infoBox: false as unknown as boolean,
} as unknown as Cesium.Viewer.ConstructorOptions);

// ---------------------------------------------------------------------------
// Era-based imagery
//
// Geological eras  → GPlates Web Service GeoJSON (reconstructed coastlines, vector)
//   Loaded as a GeoJsonDataSource with ArcType.NONE (no subdivision, no crash).
//   Globe baseColor is set to ocean blue; land polygons sit on top.
//   Model selection:
//     CAO2024   covers 0–1800 Ma  (Archean / deep Proterozoic)
//     PALEOMAP  covers 0–750 Ma   (Phanerozoic — better for Cambrian+)
//
// Historical eras  → ESRI World Physical (terrain, no modern labels)
// Modern (≥1800 CE)→ OpenStreetMap
// ---------------------------------------------------------------------------
const OCEAN_BLUE = Cesium.Color.fromCssColorString('#1a4f7a');
const GLOBE_DARK = Cesium.Color.fromCssColorString('#060608');

function gplatesConfigForYear(year: number): { ageMa: number; model: string } | null {
  if (year >= -10_000) return null;                         // recent — use raster tile
  const ageMa = Math.max(1, Math.round(-year / 1_000_000));
  if (ageMa > 1800) return null;                            // older than CAO2024 range
  return { ageMa, model: ageMa > 750 ? 'CAO2024' : 'PALEOMAP' };
}

// Geological eras: GeoJSON vector DataSource (infinitely scalable, no raster blur).
// ArcType.GEODESIC avoids the computeRhumbLineSubdivision crash (RHUMB is the
// GeoJsonDataSource default). Outline is disabled so PolygonOutlineGeometry
// (which rejects GEODESIC for complex shapes) is never instantiated.
// Historical / modern: raster imagery tiles (ESRI Physical or OSM).
const _dsCache = new Map<string, Cesium.GeoJsonDataSource>();
let _activeDs: Cesium.GeoJsonDataSource | null = null;
let _activeLayer: Cesium.ImageryLayer | null = null;
let _activeKey = '';

async function updateImageryForYear(year: number): Promise<void> {
  const gp = gplatesConfigForYear(year);
  const key = gp ? `gp:${gp.ageMa}:${gp.model}` : year < 1800 ? 'esri' : 'osm';

  if (key === _activeKey) return;
  _activeKey = key;  // set before any await — deduplicates rapid era changes

  // Clear previous state
  if (_activeDs) { _activeDs.show = false; _activeDs = null; }
  if (_activeLayer) { viewer.imageryLayers.remove(_activeLayer, true); _activeLayer = null; }

  if (gp) {
    // ── Geological: vector land polygons on a blue globe ──────────────────
    viewer.scene.globe.baseColor = OCEAN_BLUE;

    if (_dsCache.has(key)) {
      _activeDs = _dsCache.get(key)!;
      _activeDs.show = true;
      return;
    }

    const url = `https://gws.gplates.org/reconstruct/coastlines` +
      `?time=${gp.ageMa}&model=${gp.model}`;
    try {
      const ds = await Cesium.GeoJsonDataSource.load(url, {
        fill: Cesium.Color.fromCssColorString('#2d8a4e').withAlpha(0.95),
        stroke: Cesium.Color.fromCssColorString('#2d8a4e'),
        strokeWidth: 0.5,
        clampToGround: false,
      } as any);

      if (_activeKey !== key) return;  // superseded while fetching

      // GEODESIC avoids the computeRhumbLineSubdivision crash (RHUMB is the default
      // and is what was failing). Outline is disabled so PolygonOutlineGeometry is
      // never constructed — it has stricter arcType validation.
      for (const entity of ds.entities.values) {
        if (entity.polygon) {
          (entity.polygon as any).arcType =
            new Cesium.ConstantProperty(Cesium.ArcType.GEODESIC);
          (entity.polygon as any).outline =
            new Cesium.ConstantProperty(false);
        }
      }

      viewer.dataSources.add(ds);
      _dsCache.set(key, ds);
      _activeDs = ds;

    } catch { /* network failure — leave blue globe empty */ }

  } else {
    // ── Raster: ESRI Physical (pre-1800) or OSM (modern) ─────────────────
    viewer.scene.globe.baseColor = GLOBE_DARK;
    _activeLayer = viewer.imageryLayers.addImageryProvider(
      key === 'osm'
        ? new Cesium.UrlTemplateImageryProvider({
            url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
            credit: '© OpenStreetMap contributors',
            maximumLevel: 19,
          })
        : new Cesium.UrlTemplateImageryProvider({
            url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Physical_Map/MapServer/tile/{z}/{y}/{x}',
            credit: 'Esri, Natural Earth, USGS',
            maximumLevel: 8,
          })
    );
  }
}


viewer.scene.globe.translucency.enabled = true;
viewer.scene.globe.translucency.frontFaceAlpha = 1.0;
viewer.scene.globe.translucency.backFaceAlpha = 1.0;
viewer.scene.backgroundColor = Cesium.Color.fromCssColorString('#060608');

viewer.camera.constrainedAxis = Cesium.Cartesian3.UNIT_Z;
viewer.scene.screenSpaceCameraController.maximumZoomDistance = 1e9;
viewer.scene.screenSpaceCameraController.minimumZoomDistance = 100;

// Pitch hard limits: no shallower than 20° from horizontal, no past nadir.
// Must restore position too — tilt pivots around a focal point so position
// changes alongside pitch, and clamping angle alone leaves the camera displaced.
const PITCH_MAX = -(Math.PI * 20) / 180; // 20° below horizontal
const PITCH_MIN = -Math.PI / 2;
let _validCam = {
  position: viewer.camera.position.clone(),
  heading:  viewer.camera.heading,
  pitch:    viewer.camera.pitch,
};
viewer.scene.postRender.addEventListener(() => {
  const p = viewer.camera.pitch;
  if (p > PITCH_MAX || p < PITCH_MIN) {
    viewer.camera.setView({
      destination: _validCam.position.clone(),
      orientation: { heading: _validCam.heading, pitch: _validCam.pitch, roll: 0 },
    });
  } else {
    _validCam = { position: viewer.camera.position.clone(), heading: viewer.camera.heading, pitch: p };
  }
});

viewer.camera.setView({
  destination: Cesium.Cartesian3.fromDegrees(-1.31, 53.4, 150_000),
  orientation: { heading: 0, pitch: Cesium.Math.toRadians(-50), roll: 0 },
});
// Re-seed _validCam from the actual post-setView position (initial pitch -50° is valid).
_validCam = { position: viewer.camera.position.clone(), heading: viewer.camera.heading, pitch: viewer.camera.pitch };

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const WIRE_COLOR = Cesium.Color.WHITE.withAlpha(0.75);
const WIRE_WIDTH = 1.6;
const WIRE_HEIGHT = 100;
const MAX_CELLS = 3_000;
const EARTH_FORMED = -4_540_000_000;

const H3_CELL_AREA_KM2: Partial<Record<number, number>> = {
  0: 4_310_000, 1: 609_882, 2: 86_745, 3: 12_392,
  4: 1_770, 5: 253, 6: 36, 7: 5.16, 8: 0.74,
};

// ---------------------------------------------------------------------------
// Dynamic H3 Grid
// ---------------------------------------------------------------------------
class DynamicHexGrid {
  private readonly scene: Cesium.Scene;
  private readonly lines: Cesium.PolylineCollection;
  private readonly displayed = new Map<string, Cesium.Polyline>();
  private currentRes = -1;
  private displayedYear = NaN;

  constructor(scene: Cesium.Scene) {
    this.scene = scene;
    this.lines = scene.primitives.add(new Cesium.PolylineCollection());
  }

  clear(): void {
    this.lines.removeAll();
    this.displayed.clear();
    this.currentRes = -1;
  }

  update(resolution: number): void {
    const visible = this.computeVisible(resolution);
    const visSet = new Set(visible);

    for (const [id, line] of this.displayed) {
      if (!visSet.has(id)) {
        this.lines.remove(line);
        this.displayed.delete(id);
      }
    }

    for (const id of visible) {
      const existing = this.displayed.get(id);
      if (existing && this.displayedYear !== currentYear) {
        const next = this.cellPositions(id);
        if (next) existing.positions = next;
      } else if (!existing) {
        const positions = this.cellPositions(id);
        if (!positions) continue;
        const line = this.lines.add({
          positions,
          material: Cesium.Material.fromType('Color', { color: WIRE_COLOR }),
          width: WIRE_WIDTH,
          followSurface: true,
        });
        this.displayed.set(id, line);
      }
    }

    this.currentRes = resolution;
    this.displayedYear = currentYear;
  }

  private cellPositions(id: string): Cesium.Cartesian3[] | null {
    const boundary = boundaryFor(id);
    if (!boundary) return null;
    const pts = boundary.map(([lat, lng]) => Cesium.Cartesian3.fromDegrees(lng, lat, WIRE_HEIGHT));
    pts.push(pts[0]);
    return pts;
  }

  private computeVisible(resolution: number): string[] {
    if (geological()) {
      if (!mesh || -currentYear / 1e6 > mesh.maxAge) return [];
      const polygon = this.viewportPolygon();
      if (polygon.length < 4) return [];
      const lat = polygon.map(p => p[0]), lng = polygon.map(p => p[1]);
      const ids = mesh.visible(Math.min(...lat), Math.min(...lng), Math.max(...lat), Math.max(...lng));
      meshStatus.value = ids.length > MAX_CELLS ? 'Zoom in for mesh' : ids.length + ' UK cells';
      return ids.length > MAX_CELLS ? [] : ids;
    }
    if (resolution <= 2) {
      const res0 = getRes0Cells();
      return resolution === 0 ? [...res0] : res0.flatMap(r0 => cellToChildren(r0, resolution));
    }

    const polygon = this.viewportPolygon();
    if (polygon.length < 4) {
      if (resolution <= 3) {
        const res0 = getRes0Cells();
        return res0.flatMap(r0 => cellToChildren(r0, resolution));
      }
      return [];
    }

    try {
      // Bound the actual viewport before asking H3 to allocate the grid.
      const lat = polygon.map(p => p[0]), lng = polygon.map(p => p[1]);
      const km2 = (Math.max(...lat) - Math.min(...lat)) * (Math.max(...lng) - Math.min(...lng)) * 111.32 ** 2;
      if (km2 > MAX_CELLS * (H3_CELL_AREA_KM2[resolution] ?? 36) * 2) return [];
      const cells = polygonToCells(polygon, resolution);
      return cells.length <= MAX_CELLS ? cells : [];
    } catch {
      return [];
    }
  }

  private viewportPolygon(): [number, number][] {
    const canvas = this.scene.canvas;
    const w = canvas.clientWidth, h = canvas.clientHeight;

    const samples: [number, number][] = [
      [0, 0], [w * .25, 0], [w * .5, 0], [w * .75, 0], [w, 0],
      [w, h * .25], [w, h * .5], [w, h * .75], [w, h],
      [w * .75, h], [w * .5, h], [w * .25, h], [0, h],
      [0, h * .75], [0, h * .5], [0, h * .25],
    ];

    const latLngs: [number, number][] = [];
    for (const [sx, sy] of samples) {
      const ray = this.scene.camera.getPickRay(new Cesium.Cartesian2(sx, sy));
      if (!ray) continue;
      const hit = this.scene.globe.pick(ray, this.scene);
      if (!hit) continue;
      const c = Cesium.Cartographic.fromCartesian(hit);
      latLngs.push([Cesium.Math.toDegrees(c.latitude), Cesium.Math.toDegrees(c.longitude)]);
    }
    return latLngs;
  }
}

const hexGrid = new DynamicHexGrid(viewer.scene);

// ---------------------------------------------------------------------------
// Throttled camera update
// ---------------------------------------------------------------------------
let updateTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleGridUpdate(): void {
  if (updateTimer) return;
  updateTimer = setTimeout(() => {
    updateTimer = null;
    const res = resolutionForYear(currentYear);
    if (res === null) hexGrid.clear();
    else hexGrid.update(res);
  }, 120);
}

viewer.camera.changed.addEventListener(scheduleGridUpdate);
viewer.scene.postRender.addEventListener(() => {
  if (hexGrid['currentRes'] === -1) scheduleGridUpdate();
});

// ---------------------------------------------------------------------------
// Selected cell prism
// ---------------------------------------------------------------------------
// Brand accent, matching index.html's #e94560 (era-btn active, slider, year
// readout, Cell Info heading). Selection used to be pure red here and the brand
// accent everywhere else, so "selected" meant two different colours.
const ACCENT = Cesium.Color.fromCssColorString('#e94560');

let selectedPrism: Cesium.Entity | null = null;
let selectedCellId: string | null = null;

function selectCellById(id: string): void {
  if (selectedPrism) { viewer.entities.remove(selectedPrism); selectedPrism = null; }
  selectedCellId = id;

  const boundary = boundaryFor(id);
  if (!boundary) return;
  const positions = boundary.map(([lat, lng]) => Cesium.Cartesian3.fromDegrees(lng, lat));

  selectedPrism = viewer.entities.add({
    polygon: {
      hierarchy: new Cesium.PolygonHierarchy(positions),
      material: new Cesium.ColorMaterialProperty(
        ACCENT.withAlpha(0.15)
      ) as unknown as Cesium.MaterialProperty,
      outline: true,
      outlineColor: ACCENT.withAlpha(0.9),
      outlineWidth: 2.5,
      height: 0,
      extrudedHeight: COLUMN_TOP_M,
    } as unknown as Cesium.PolygonGraphics,
  });
}

function deselect(): void {
  if (selectedPrism) { viewer.entities.remove(selectedPrism); selectedPrism = null; }
  selectedCellId = null;
  hideInfoPanel();
}

// ---------------------------------------------------------------------------
// GeoJSON helpers — browser fetch (async, no Node.js deps)
// ---------------------------------------------------------------------------
const geoJsonCache = new Map<string, GeoJSON.FeatureCollection>();

async function loadGeoJsonCached(relPath: string): Promise<GeoJSON.FeatureCollection | null> {
  if (geoJsonCache.has(relPath)) return geoJsonCache.get(relPath)!;
  try {
    const res = await fetch('/' + relPath);
    if (!res.ok) return null;
    const data = await res.json() as GeoJSON.FeatureCollection;
    geoJsonCache.set(relPath, data);
    return data;
  } catch { return null; }
}

function pointInRing(px: number, py: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1];
    const xj = ring[j][0], yj = ring[j][1];
    const intersect = ((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInGeometry(lng: number, lat: number, geometry: GeoJSON.Geometry): boolean {
  try {
    if (geometry.type === 'Polygon') return pointInRing(lng, lat, geometry.coordinates[0] as number[][]);
    if (geometry.type === 'MultiPolygon') return (geometry.coordinates as number[][][][]).some(poly => pointInRing(lng, lat, poly[0]));
  } catch {}
  return false;
}

// ---------------------------------------------------------------------------
// Info panel — async so it can fetch Cliopatria + constituencies
// ---------------------------------------------------------------------------
let infoPanel: HTMLDivElement | null = null;

function hideInfoPanel(): void {
  if (infoPanel) { infoPanel.remove(); infoPanel = null; }
}

async function showInfoPanel(cellId: string): Promise<void> {
  hideInfoPanel();

  const res = resolutionForYear(currentYear) ?? GRID_RESOLUTION;
  const ring = geological() ? mesh?.boundary(cellId) : null;
  const [cellLat, cellLng] = ring ? centre(ring) : cellToLatLng(cellId);
  const areaKm2 = hexAreaKm2(res).toFixed(2);

  const plateName = mesh?.plate(cellId) ?? 'unknown';

  const timePos = yearToPosition(DEFAULT_CONFIG, currentYear);
  const geoEpoch = geologicalEpochAtPosition(timePos);
  const polEpoch = politicalEpochAtPosition(timePos);

  // Async load constituencies for compactness
  const constituencies = geological() ? null : await loadGeoJsonCached('data/boundaries/constituencies-five-towns.geojson');
  if (selectedCellId !== cellId) return;
  let ppLine = '';
  if (constituencies) {
    const pcon = constituencies.features.find(f =>
      f.geometry && pointInGeometry(cellLng, cellLat, f.geometry as GeoJSON.Geometry)
    );
    if (pcon) {
      const { pp } = constituencyCompactness(pcon);
      const pconName = pcon.properties?.PCON22NM ?? pcon.properties?.PCON23NM ?? '';
      const rating = pp < 0.2 ? 'fragmented' : pp < 0.4 ? 'moderate' : 'compact';
      ppLine = `<div style="margin-top:0.3rem"><span style="color:#555">Constituency</span><br>${pconName}<br><span style="color:#555">PP compactness</span> ${pp.toFixed(4)} <span style="color:#444">(${rating})</span></div>`;
    }
  }

  const geoLine = geoEpoch
    ? `<div style="margin-top:0.3rem"><span style="color:#555">Geo epoch</span><br>${geoEpoch.name}${geoEpoch.description ? ' — ' + geoEpoch.description : ''}</div>`
    : '';
  const polLine = polEpoch
    ? `<div style="margin-top:0.3rem"><span style="color:#555">Political epoch</span><br>${polEpoch.name}${polEpoch.description ? ' — ' + polEpoch.description : ''}</div>`
    : '';

  infoPanel = document.createElement('div');
  infoPanel.id = 'cell-info';
  infoPanel.style.cssText = `
    position:absolute;top:3.5rem;right:1rem;width:240px;
    background:rgba(6,6,12,0.93);border:1px solid #2a2a3e;
    border-radius:6px;padding:0.75rem;font-family:system-ui,sans-serif;
    color:#ccc;font-size:0.72rem;line-height:1.5;z-index:10;
    box-shadow:0 4px 24px rgba(0,0,0,0.5);max-height:80vh;overflow-y:auto;
  `;
  infoPanel.innerHTML = `
    <div style="overflow:hidden">
      <strong style="color:#e94560;font-size:0.8rem">Cell Info</strong>
      <button id="cell-info-close" style="float:right;background:none;border:none;color:#888;font-size:1rem;cursor:pointer;padding:0;line-height:1;">×</button>
    </div>
    <hr style="border:none;border-top:1px solid #2a2a3e;margin:0.5rem 0">
    <div><span style="color:#555">H3 ID</span><br><span style="word-break:break-all;font-size:0.65rem">${cellId}</span></div>
    <div style="margin-top:0.3rem"><span style="color:#555">${ring ? 'Reconstructed centre' : 'Centroid'}</span><br>${Math.abs(cellLat).toFixed(4)}${cellLat < 0 ? 'S' : 'N'}, ${Math.abs(cellLng).toFixed(4)}${cellLng < 0 ? 'W' : 'E'}</div>
    <div style="margin-top:0.3rem"><span style="color:#555">Era</span><br>${formatYear(currentYear)}</div>
    <div style="margin-top:0.3rem"><span style="color:#555">Plate</span><br>${plateName}</div>
    ${geoLine}
    ${polLine}
    ${ppLine}
    <div style="margin-top:0.3rem"><span style="color:#555">H3 res ${res}</span><br><span style="color:#555">~${areaKm2} km2 per cell</span></div>
    <div id="cell-info-polities" style="margin-top:0.5rem"><span style="color:#555">Cliopatria polities</span><br><em style="color:#444">loading...</em></div>
  `;
  infoPanel.querySelector('#cell-info-close')?.addEventListener('click', deselect);
  document.body.appendChild(infoPanel);

  if (geological()) {
    infoPanel.querySelector('#cell-info-polities')?.remove();
    return;
  }
  // Async load Cliopatria
  const cliopatria = await loadGeoJsonCached('data/historical/cliopatria-uk.geojson');
  const polityDiv = document.getElementById('cell-info-polities');
  if (cellId !== selectedCellId || !polityDiv || !infoPanel) return;

  if (!cliopatria) {
    polityDiv.innerHTML = `<span style="color:#555">Cliopatria polities</span><br><em style="color:#444">unavailable</em>`;
    return;
  }

  const activePolities: string[] = [];
  for (const f of cliopatria.features) {
    if (!f.geometry) continue;
    const from = f.properties?.FromYear ?? f.properties?.validFrom;
    const to = f.properties?.ToYear ?? f.properties?.validTo;
    if ((from != null && from > currentYear) || (to != null && to < currentYear)) continue;
    if (pointInGeometry(cellLng, cellLat, f.geometry as GeoJSON.Geometry)) {
      const name = f.properties?.Name ?? f.properties?.name ?? '(unnamed)';
      activePolities.push(`${name} (${from ?? '?'} - ${to ?? '?'})`);
    }
  }

  if (activePolities.length > 0) {
    polityDiv.innerHTML = `<span style="color:#555">Cliopatria polities</span><br>${activePolities.map(p => '&bull; ' + p).join('<br>')}`;
  } else if (currentYear >= -3400 && currentYear <= 2024) {
    polityDiv.innerHTML = `<span style="color:#555">Cliopatria polities</span><br><em style="color:#444">none at this date</em>`;
  } else {
    polityDiv.innerHTML = `<span style="color:#555">Cliopatria polities</span><br><em style="color:#444">n/a (prehistoric)</em>`;
  }
}

// ---------------------------------------------------------------------------
// Click handler
// ---------------------------------------------------------------------------
viewer.screenSpaceEventHandler.setInputAction(
  (event: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
    const pickedObj = viewer.scene.pick(event.position);
    if (Cesium.defined(pickedObj) && pickedObj.id === selectedPrism) {
      deselect(); return;
    }

    const ray = viewer.camera.getPickRay(event.position);
    if (!ray) { deselect(); return; }
    const hit = viewer.scene.globe.pick(ray, viewer.scene);
    if (!hit) { deselect(); return; }

    const carto = Cesium.Cartographic.fromCartesian(hit);
    const lat = Cesium.Math.toDegrees(carto.latitude);
    const lng = Cesium.Math.toDegrees(carto.longitude);

    const res = resolutionForYear(currentYear);
    if (res === null || (geological() && focusButton.disabled)) { deselect(); return; }

    const cellId = geological()
      ? mesh?.visible(lat, lng, lat, lng).find(id => pointInRing(lat, lng, mesh!.boundary(id)!))
      : latLngToCell(lat, lng, res);
    if (!cellId) { deselect(); return; }
    if (cellId === selectedCellId) { deselect(); return; }

    selectCellById(cellId);
    showInfoPanel(cellId);
  },
  Cesium.ScreenSpaceEventType.LEFT_CLICK
);

// ---------------------------------------------------------------------------
// Time state
// ---------------------------------------------------------------------------
let currentYear = 0;

function formatYear(y: number): string {
  if (y <= -1_000_000_000) return `${(-y / 1e9).toFixed(2)} Ga`;
  if (y <= -1_000_000) return `${(-y / 1e6).toFixed(1)} Ma`;
  if (y <= -10_000) return `${(-y / 1e3).toFixed(0)} ka`;
  if (y < 0) return `${Math.abs(y).toLocaleString()} BCE`;
  if (y === 0) return '0 CE';
  return `${y} CE`;
}

const yearDisplay = document.getElementById('year-display') as HTMLSpanElement;
const ceSlider = document.getElementById('ce-slider') as HTMLInputElement;
const ceInput = document.getElementById('ce-input') as HTMLInputElement;

function setYear(y: number, preview = false): void {
  currentYear = y;
  const age = Math.max(0, -y / 1e6);
  if (mesh) {
    ageSlider.value = String(age);
    focusButton.disabled = age > mesh.maxAge;
    ageSlider.setAttribute("aria-valuetext", ageSlider.value + " million years ago");
    meshStatus.value = focusButton.disabled ? 'Outside 0–335 Ma' : '0–335 Ma';
    if (!focusButton.disabled) mesh.setAge(geological() ? age : 0);
  }
  yearDisplay.textContent = formatYear(y);
  if (y >= 0 && y <= 2024) ceSlider.value = String(y);
  ceInput.value = y >= Number(ceInput.min) && y <= Number(ceInput.max) ? String(y) : "";

  const preEarth = y < EARTH_FORMED;
  if (viewer.scene.skyBox) viewer.scene.skyBox.show = !preEarth;
  if (viewer.scene.globe) viewer.scene.globe.show = !preEarth;
  viewer.scene.backgroundColor = preEarth ? Cesium.Color.BLACK : Cesium.Color.fromCssColorString('#060608');

  viewer.scene.globe.translucency.enabled = preEarth;

  if (!preEarth && !preview) updateImageryForYear(y).catch(() => {});

  deselect();

  if (preview) focusFiveTowns();
  if (updateTimer) { clearTimeout(updateTimer); updateTimer = null; }
  const res = resolutionForYear(y);
  if (res !== null) hexGrid.update(res);
  else hexGrid.clear();

  document.querySelectorAll<HTMLButtonElement>('.era-btn[data-year]').forEach(btn => {
    btn.classList.toggle('active', parseInt(btn.dataset.year ?? '999') === y);
  });
}

document.querySelectorAll<HTMLButtonElement>('.era-btn[data-year]').forEach(btn => {
  btn.addEventListener('click', () => setYear(parseInt(btn.dataset.year!)));
});
ceSlider.addEventListener('input', () => {
  const y = parseInt(ceSlider.value);
  ceInput.value = String(y);
  setYear(y);
});
ceInput.addEventListener('change', () => {
  const y = parseInt(ceInput.value);
  if (!isNaN(y)) { if (y >= 0 && y <= 2024) ceSlider.value = String(y); setYear(y); }
});

// Local UK cells have no date-line crossings.
function centre(ring: [number, number][]): [number, number] {
  const [lat, lng] = ring.reduce(([a, b], [y, x]) => [a + y, b + x], [0, 0]);
  return [lat / ring.length, lng / ring.length];
}

function focusFiveTowns(): void {
  const ring = mesh?.boundary(latLngToCell(53.69, -1.31, GRID_RESOLUTION));
  if (!ring) return;
  const [lat, lng] = centre(ring);
  viewer.camera.setView({
    destination: Cesium.Cartesian3.fromDegrees(lng, lat, 100_000),
    orientation: { heading: 0, pitch: -Math.PI / 2, roll: 0 },
  });
  scheduleGridUpdate();
}

focusButton.addEventListener('click', focusFiveTowns);
let previewFrame = 0;
ageSlider.addEventListener('input', () => {
  cancelAnimationFrame(previewFrame);
  previewFrame = requestAnimationFrame(() => setYear(-Number(ageSlider.value) * 1e6, true));
});
ageSlider.addEventListener('change', () => {
  cancelAnimationFrame(previewFrame);
  setYear(-Number(ageSlider.value) * 1e6, true);
  updateImageryForYear(currentYear).catch(console.error);
});

setYear(0);

Promise.all([
  fetch('/tectonic-mesh.json').then(r => r.json() as Promise<Mesh>),
  fetch('/tectonics.wasm').then(r => r.arrayBuffer()).then(bytes => WebAssembly.instantiate(bytes)),
]).then(([data, wasm]) => {
  mesh = createMesh(data, wasm.instance);
  ageSlider.max = String(mesh.maxAge);
  ageSlider.disabled = false;
  setYear(currentYear);
}).catch(error => {
  meshStatus.value = 'UK mesh unavailable';
  console.error('Failed to load tectonic mesh', error);
});

// ---------------------------------------------------------------------------
// Keyboard
// ---------------------------------------------------------------------------
window.addEventListener('keydown', e => {
  if (e.key === 'g' || e.key === 'G') {
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(-1.31, 53.4, 150_000),
      orientation: { heading: 0, pitch: Cesium.Math.toRadians(-50), roll: 0 },
      duration: 2,
    });
  }
  if (e.key === 'Escape') deselect();
});