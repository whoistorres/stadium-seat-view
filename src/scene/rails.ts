import * as THREE from 'three';
import type { StadiumData } from '../data/types';
import type { Aisle } from './aisles';
import { QuadBuilder, type V3 } from './geo';

export const RAIL: V3 = [0.78, 0.8, 0.83];
/** Top of a handrail above the tread or nosing it stands on. */
export const RAIL_HEIGHT = 1.0;
const TUBE = 0.05;

/** A square tube from a to b, `size` across, as six quads. */
export function tube(qb: QuadBuilder, a: V3, b: V3, size = TUBE, color: V3 = RAIL): void {
  const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = dir.length();
  if (len < 1e-6) return;
  dir.divideScalar(len);
  const side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0));
  if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
  side.normalize().multiplyScalar(size / 2);
  const up = new THREE.Vector3().crossVectors(side, dir).normalize().multiplyScalar(size / 2);
  const corner = (p: V3, s: number, u: number): V3 => [p[0] + side.x * s + up.x * u, p[1] + side.y * s + up.y * u, p[2] + side.z * s + up.z * u];
  const n = (v: THREE.Vector3, k: number): V3 => [(v.x * k) / (size / 2), (v.y * k) / (size / 2), (v.z * k) / (size / 2)];
  qb.quad(corner(a, 1, 1), corner(b, 1, 1), corner(b, 1, -1), corner(a, 1, -1), n(side, 1), color);
  qb.quad(corner(a, -1, 1), corner(b, -1, 1), corner(b, -1, -1), corner(a, -1, -1), n(side, -1), color);
  qb.quad(corner(a, 1, 1), corner(b, 1, 1), corner(b, -1, 1), corner(a, -1, 1), n(up, 1), color);
  qb.quad(corner(a, 1, -1), corner(b, 1, -1), corner(b, -1, -1), corner(a, -1, -1), n(up, -1), color);
  const d: V3 = [dir.x, dir.y, dir.z];
  qb.quad(corner(b, 1, 1), corner(b, -1, 1), corner(b, -1, -1), corner(b, 1, -1), d, color);
  qb.quad(corner(a, 1, 1), corner(a, -1, 1), corner(a, -1, -1), corner(a, 1, -1), [-d[0], -d[1], -d[2]], color);
}

/** A rail along a line of posts: a post at each point and a top rail joining their tops. */
export function postsAndRail(qb: QuadBuilder, feet: V3[], height = RAIL_HEIGHT): void {
  const tops = feet.map((p): V3 => [p[0], p[1] + height, p[2]]);
  feet.forEach((p, i) => tube(qb, p, tops[i]));
  for (let i = 0; i + 1 < tops.length; i++) tube(qb, tops[i], tops[i + 1]);
}

/** Gangways steeper than this get a handrail down the middle (UK Green Guide practice). */
const STEEP = Math.tan((25 * Math.PI) / 180);
/** Rows per stretch of handrail, and the rows left open between stretches to step into the rows. */
const RUN = 4;
const GAP = 1;

/**
 * Handrails down the middle of steep aisles: stretches of a few rows with a gap between, so fans
 * can still step across into the rows. Each post stands on the tread just behind its nosing.
 */
export function buildHandrails(data: StadiumData, aisles: Aisle[]): THREE.Mesh | null {
  const qb = new QuadBuilder();
  for (const { section, points } of aisles) {
    if (points.length < 2) continue;
    const first = points[0];
    const last = points[points.length - 1];
    const run = Math.hypot(last.x - first.x, last.z - first.z);
    if (run < 1e-3 || (last.y - first.y) / run < STEEP) continue;
    // On the tread, a little behind the nosing (the half step is behind that).
    const back = data.seat.inset - section.rowDepth * 0.2;
    const feet: V3[] = points.map((p) => [p.x + p.fx * back, p.y, p.z + p.fz * back]);
    for (let k = 0; k < feet.length; k += RUN + GAP) {
      const stretch = feet.slice(k, k + RUN);
      if (stretch.length >= 2) postsAndRail(qb, stretch);
    }
  }
  const geo = qb.build();
  if (!geo.getAttribute('position').count) return null;
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.6 }));
  mesh.name = 'handrails';
  mesh.castShadow = true;
  return mesh;
}
