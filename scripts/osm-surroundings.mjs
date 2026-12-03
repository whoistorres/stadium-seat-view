#!/usr/bin/env node
/*
 * Turns OpenStreetMap buildings round St James' Park into the venue's `exterior.surroundings`
 * (src/config/venues/stJamesParkSurroundings.ts). No dependencies; run with Node 18+:
 *
 *   node scripts/osm-surroundings.mjs <overpass.json> src/config/venues/stJamesParkSurroundings.ts
 *
 * <overpass.json> is the answer to this Overpass API query (for example from
 * https://overpass-api.de/api/interpreter), saved as it comes:
 *
 *   [out:json][timeout:120];
 *   rel(1698564)->.st;
 *   .st out geom;
 *   (
 *     way(around.st:300)[building];
 *     rel(around.st:300)[building][type=multipolygon];
 *   );
 *   out geom;
 *
 * Placing them: the stadium relation's inner ring (the inner edge of the stands) is a rectangle
 * round the pitch, so its centre is the model's origin and its long side the model's X axis,
 * pointing at the Leazes End (real north). Model +Z then points at the East Stand.
 *
 * The data is © OpenStreetMap contributors, under the ODbL; so is the file this writes.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const STADIUM = 1698564;
/** Keep buildings whose middle is within this distance of the centre spot, metres. */
const RADIUS = 360;
/** Drop sheds and fragments smaller than this, square metres. */
const MIN_AREA = 12;
/** Metres per storey when OSM gives a count of levels but no height. */
const STOREY = 3.2;

const [, , input, output] = process.argv;
if (!input || !output) {
  console.error('usage: node scripts/osm-surroundings.mjs <overpass.json> <out.ts>');
  process.exit(1);
}
const data = JSON.parse(readFileSync(input, 'utf8'));
const elements = data.elements;
const stamp = (data.osm3s?.timestamp_osm_base ?? '').slice(0, 10);

// --- Where the model sits on the map ------------------------------------------------------------
const stadium = elements.find((e) => e.type === 'relation' && e.id === STADIUM && e.members);
if (!stadium) throw new Error(`relation ${STADIUM} (with geometry) is not in ${input}`);
const innerWay = stadium.members.find((m) => m.role === 'inner');
const corners = innerWay.geometry.slice(0, -1);
if (corners.length !== 4) throw new Error('expected the inner ring to be a 4-corner rectangle');
const lat0 = corners.reduce((s, p) => s + p.lat, 0) / 4;
const lon0 = corners.reduce((s, p) => s + p.lon, 0) / 4;
const R = 6378137;
const mPerLat = (Math.PI / 180) * R;
const mPerLon = mPerLat * Math.cos((lat0 * Math.PI) / 180);
/** East and north of the centre spot, metres. */
const en = (p) => [(p.lon - lon0) * mPerLon, (p.lat - lat0) * mPerLat];
// The long side of the rectangle, pointing north (to the Leazes End).
const c = corners.map(en);
const sides = [0, 1].map((i) => [c[i + 1][0] - c[i][0], c[i + 1][1] - c[i][1]]);
let [ue, un] = sides.sort((a, b) => Math.hypot(...b) - Math.hypot(...a))[0];
const len = Math.hypot(ue, un);
[ue, un] = un < 0 ? [-ue / len, -un / len] : [ue / len, un / len];
/** Model X along the pitch to the Leazes End, model Z across it to the East Stand. */
const toModel = ([e, n]) => [e * ue + n * un, e * un - n * ue];
const bearing = ((Math.atan2(ue, un) * 180) / Math.PI + 360) % 360;

// --- Buildings -------------------------------------------------------------------------------------
const USE = {
  homes: ['house', 'terrace', 'residential', 'semidetached_house', 'detached', 'bungalow'],
  flats: ['apartments', 'dormitory', 'hall_of_residence'],
  shed: ['garage', 'garages', 'shed', 'hut', 'kiosk', 'service', 'storage_tank'],
};
/** Open shelters, building sites and the stadium itself: not solid blocks. */
const SKIP = ['roof', 'carport', 'construction', 'ruins', 'stadium', 'grandstand'];
const DEFAULT_HEIGHT = { homes: 7.5, flats: 15, work: 10, shed: 3.5 };

const useOf = (b) => Object.keys(USE).find((k) => USE[k].includes(b)) ?? 'work';
const num = (v) => {
  const x = Number.parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(x) && x > 0 ? x : null;
};
function heightOf(tags, use) {
  const h = num(tags.height);
  if (h) return h;
  const levels = num(tags['building:levels']);
  if (levels) return levels * STOREY + (num(tags['roof:levels']) ?? 0) * STOREY * 0.5;
  return DEFAULT_HEIGHT[use];
}

const area = (r) => {
  let s = 0;
  for (let i = 0; i < r.length; i++) {
    const [x0, z0] = r[i];
    const [x1, z1] = r[(i + 1) % r.length];
    s += x0 * z1 - x1 * z0;
  }
  return s / 2;
};
const inside = ([x, z], r) => {
  let hit = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i];
    const [xj, zj] = r[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit;
  }
  return hit;
};
/** Drops repeated points and points within 0.2 m of the line through their neighbours. */
function simplify(ring) {
  let r = ring.filter((p, i) => i === 0 || Math.hypot(p[0] - ring[i - 1][0], p[1] - ring[i - 1][1]) > 0.05);
  if (r.length > 1 && Math.hypot(r[0][0] - r.at(-1)[0], r[0][1] - r.at(-1)[1]) < 0.05) r = r.slice(0, -1);
  for (let changed = true; changed && r.length > 3; ) {
    changed = false;
    for (let i = 0; i < r.length && r.length > 3; i++) {
      const a = r[(i - 1 + r.length) % r.length];
      const b = r[i];
      const n = r[(i + 1) % r.length];
      const L = Math.hypot(n[0] - a[0], n[1] - a[1]);
      const off = L < 1e-6 ? 0 : Math.abs((n[0] - a[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (n[1] - a[1])) / L;
      if (off < 0.2) {
        r.splice(i, 1);
        changed = true;
        i--;
      }
    }
  }
  return r;
}
/** Joins a multipolygon's member ways into closed rings. */
function joinRings(ways) {
  const open = ways.map((w) => w.map((p) => [p.lat, p.lon, p]));
  const rings = [];
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];
  while (open.length) {
    let ring = open.shift();
    while (!same(ring[0], ring.at(-1))) {
      const i = open.findIndex((w) => same(w[0], ring.at(-1)) || same(w.at(-1), ring.at(-1)));
      if (i < 0) break;
      const [w] = open.splice(i, 1);
      ring = ring.concat((same(w[0], ring.at(-1)) ? w : [...w].reverse()).slice(1));
    }
    if (same(ring[0], ring.at(-1))) rings.push(ring.map((q) => q[2]));
  }
  return rings;
}

const toRing = (geom) => simplify(geom.map((p) => toModel(en(p))));
const footprints = [];
for (const e of elements) {
  const tags = e.tags ?? {};
  if (!tags.building || SKIP.includes(tags.building) || e.id === STADIUM) continue;
  if (e.type === 'way') {
    footprints.push({ tags, outer: toRing(e.geometry), holes: [] });
  } else if (e.type === 'relation') {
    const outers = joinRings(e.members.filter((m) => m.type === 'way' && m.role === 'outer').map((m) => m.geometry)).map(toRing);
    const inners = joinRings(e.members.filter((m) => m.type === 'way' && m.role === 'inner').map((m) => m.geometry)).map(toRing);
    for (const outer of outers) footprints.push({ tags, outer, holes: inners.filter((h) => h.length >= 3 && inside(h[0], outer)) });
  }
}

const round = (v) => Math.round(v * 10) / 10 || 0;
const flat = (r) => r.flatMap(([x, z]) => [round(x), round(z)]);
const seen = new Set();
const out = [];
for (const { tags, outer, holes } of footprints) {
  if (outer.length < 3 || Math.abs(area(outer)) < MIN_AREA) continue;
  const mid = outer.reduce((s, p) => [s[0] + p[0] / outer.length, s[1] + p[1] / outer.length], [0, 0]);
  if (Math.hypot(...mid) > RADIUS) continue;
  const key = flat(outer).join(',');
  if (seen.has(key)) continue;
  seen.add(key);
  const use = useOf(tags.building);
  out.push({ use, height: round(heightOf(tags, use)), rings: [outer, ...holes].map(flat) });
}
// Stable order: by distance from the centre spot.
const dist = (b) => Math.hypot(b.rings[0][0], b.rings[0][1]);
out.sort((a, b) => dist(a) - dist(b));

const lines = out.map((b) => `  { use: '${b.use}', height: ${b.height}, rings: [${b.rings.map((r) => `[${r.join(', ')}]`).join(', ')}] },`);
const ts = `import type { SurroundingBuilding } from '../../data/types';

/*
 * Buildings round St James' Park, for context in the overview.
 *
 * Contains information from OpenStreetMap, © OpenStreetMap contributors, available under the Open
 * Database License (ODbL) 1.0: https://www.openstreetmap.org/copyright. This file is a derived
 * database under the ODbL, not under the project's MIT licence.
 *
 * Generated by scripts/osm-surroundings.mjs from OSM data of ${stamp}: every building within
 * ${RADIUS} m of the centre spot, as flat [x, z, ...] outlines in model metres (outer ring first,
 * then any courtyards). Origin: the centre of the stadium's inner edge in OSM (${lat0.toFixed(6)},
 * ${lon0.toFixed(6)}); model +X points along the pitch to the Leazes End, bearing ${bearing.toFixed(1)}°.
 * Heights are OSM's height tag, else ${STOREY} m a storey from building:levels, else a guess by
 * building type (homes ${DEFAULT_HEIGHT.homes} m, flats ${DEFAULT_HEIGHT.flats} m, other ${DEFAULT_HEIGHT.work} m, sheds ${DEFAULT_HEIGHT.shed} m).
 * Edit by re-running the script, not by hand.
 */
export const stJamesParkSurroundings: SurroundingBuilding[] = [
${lines.join('\n')}
];
`;
writeFileSync(output, ts);
const tagged = footprints.filter((f) => num(f.tags.height) || num(f.tags['building:levels'])).length;
console.log(`${out.length} buildings (${tagged} of ${footprints.length} footprints with a height or levels), bearing ${bearing.toFixed(2)}°, origin ${lat0.toFixed(6)}, ${lon0.toFixed(6)}`);
