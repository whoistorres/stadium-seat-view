import * as THREE from 'three';
import type { BuildingUse, ShellSpec, SurroundingBuilding } from '../data/types';
import { QuadBuilder, type V3 } from './geo';

/** Wall colours by use, picked between per building so a street doesn't read as one block. */
const WALLS: Record<BuildingUse, number[]> = {
  // Brick and the odd sandstone terrace.
  homes: [0x8f5a46, 0x9c6b52, 0x7d4f40, 0xb9a07a],
  flats: [0xc9c2b6, 0xa8a39c, 0x9aa3ab, 0xd6cfc2],
  work: [0xcfd0cc, 0xb4b8bc, 0xbfb3a0, 0xa6acb2],
  shed: [0x8d9196],
};
const ROOF: Record<BuildingUse, number> = { homes: 0x4f5359, flats: 0x7a7d80, work: 0x7a7d80, shed: 0x6b6f73 };

const linear = (hex: number): V3 => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};

/** Signed area of a flat [x, z, ...] ring: positive when it runs anticlockwise seen from above with +x right and +z up the page. */
function ringArea(r: number[]): number {
  let s = 0;
  for (let i = 0; i < r.length; i += 2) s += r[i] * r[(i + 3) % r.length] - r[(i + 2) % r.length] * r[i + 1];
  return s / 2;
}

function addBuilding(qb: QuadBuilder, b: SurroundingBuilding, index: number): void {
  const palette = WALLS[b.use] ?? WALLS.work;
  // A fixed scramble of the index, so colours don't change between loads.
  const wall = linear(palette[(index * 7 + 3) % palette.length]);
  const roof = linear(ROOF[b.use] ?? ROOF.work);
  const h = b.height;
  const up: V3 = [0, 1, 0];

  b.rings.forEach((r, ri) => {
    // Walls face away from the building: out of the outer ring, into each courtyard.
    const out = (ri === 0 ? 1 : -1) * Math.sign(ringArea(r));
    for (let i = 0; i < r.length; i += 2) {
      const ax = r[i];
      const az = r[i + 1];
      const bx = r[(i + 2) % r.length];
      const bz = r[(i + 3) % r.length];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 1e-6) continue;
      const n: V3 = [(out * (bz - az)) / len, 0, (-out * (bx - ax)) / len];
      qb.quad([ax, 0, az], [bx, 0, bz], [bx, h, bz], [ax, h, az], n, wall);
    }
  });

  // Flat roof over the outer ring, with the courtyards left open.
  const toV2 = (r: number[]) => Array.from({ length: r.length / 2 }, (_, i) => new THREE.Vector2(r[2 * i], r[2 * i + 1]));
  const contour = toV2(b.rings[0]);
  const holes = b.rings.slice(1).map(toV2);
  const pts = [contour, ...holes].flat();
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, holes)) {
    qb.tri([pts[i].x, h, pts[i].y], [pts[j].x, h, pts[j].y], [pts[k].x, h, pts[k].y], up, roof);
  }
}

/** The buildings round the stadium as one mesh of flat-roofed blocks in flat colours. */
export function buildSurroundings(shell: ShellSpec): THREE.Mesh | null {
  if (!shell.surroundings?.length) return null;
  const qb = new QuadBuilder();
  shell.surroundings.forEach((b, i) => addBuilding(qb, b, i));
  const mesh = new THREE.Mesh(qb.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
  mesh.name = 'surroundings';
  // The shadow map is static and covers 150 m round the centre spot, so the nearest ones cast too.
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
