import * as THREE from 'three';
import { bowlPieces, PIECE_SIDES, pointOnPiece } from '../data/bowlPath';
import { OPENING_WALL } from '../data/openings';
import { WALL_THICKNESS } from '../data/overhang';
import type { OpeningSpec, ShellSpec } from '../data/types';
import { QuadBuilder, type V3 } from './geo';
import { postsAndRail, RAIL_HEIGHT } from './rails';

const FLOOR: V3 = [0.42, 0.43, 0.45];
const WALL: V3 = [0.36, 0.38, 0.42];
const WALL_TOP: V3 = [0.55, 0.56, 0.58];
const MOUTH: V3 = [0.04, 0.045, 0.05];
const FRAME: V3 = [0.22, 0.24, 0.27];

/**
 * The gaps cut through the seats: floor, side walls stepping up with the rows, a back wall with
 * a dark tunnel mouth, and guard rails along the tops of the walls. The players' tunnel also
 * gets its extendable canopy out towards the pitch.
 */
export function buildOpenings(shell: ShellSpec): THREE.Group | null {
  if (!shell.openings?.length) return null;
  const qb = new QuadBuilder();
  const rails = new QuadBuilder();
  const group = new THREE.Group();
  group.name = 'openings';
  const pieces = bowlPieces(shell.shape);

  for (const o of shell.openings) {
    const pi = PIECE_SIDES.indexOf(o.side);
    const piece = pieces[pi];
    const tier = shell.stands[pi]?.tiers.find((t) => t.id === o.tier);
    if (piece.kind !== 'line' || !tier) continue;
    const len = Math.hypot(piece.x1 - piece.x0, piece.z1 - piece.z0);
    const ux = (piece.x1 - piece.x0) / len;
    const uz = (piece.z1 - piece.z0) / len;
    const toPitch: V3 = [-piece.nx, 0, -piece.nz];
    const up: V3 = [0, 1, 0];
    /** Point at offset d from the front-row line and `lat` along the stand from the centre line. */
    const at = (d: number, lat: number, y: number): V3 => {
      const p = pointOnPiece(piece, shell.shape, d, o.t);
      return [p.x + ux * lat, y, p.z + uz * lat];
    };
    const rowY = (k: number) => tier.rowY?.[k] ?? tier.frontY + k * tier.rise;
    const rowD = (k: number) => tier.frontD + k * tier.rowDepth;
    const half = o.width / 2;
    const outer = half + OPENING_WALL;
    const players = o.kind === 'players';
    const [r0, r1] = o.rows;
    const front = players ? tier.frontD - WALL_THICKNESS : rowD(r0);
    const back = rowD(r1);
    const floor = o.floorY;

    // Floor.
    qb.quad(at(front, -half, floor), at(front, half, floor), at(back, half, floor), at(back, -half, floor), up, FLOOR);

    // Side walls, stepping up with the rows beside them: inner face, top, and the riser at each step.
    const steps: Array<{ d0: number; d1: number; y: number }> = [];
    if (players) steps.push({ d0: front, d1: tier.frontD, y: tier.frontY + tier.parapet });
    for (let k = r0; k < r1; k++) steps.push({ d0: rowD(k), d1: rowD(k + 1), y: rowY(k) });
    for (const s of [-1, 1]) {
      const inner = s * half;
      const out = s * outer;
      const inward: V3 = [-s * ux, 0, -s * uz];
      let prevY = floor;
      for (const { d0, d1, y } of steps) {
        if (y > floor + 1e-3) {
          qb.quad(at(d0, inner, floor), at(d1, inner, floor), at(d1, inner, y), at(d0, inner, y), inward, WALL);
          qb.quad(at(d0, inner, y), at(d1, inner, y), at(d1, out, y), at(d0, out, y), up, WALL_TOP);
        }
        if (y > prevY + 1e-3) qb.quad(at(d0, inner, prevY), at(d0, out, prevY), at(d0, out, y), at(d0, inner, y), toPitch, WALL);
        prevY = Math.max(prevY, y);
      }
      // Guard rail along the wall top, a post at every step.
      const feet = steps.filter((st) => st.y > floor + 0.3).map((st) => at((st.d0 + st.d1) / 2, s * (half + OPENING_WALL / 2), st.y));
      if (feet.length >= 2) postsAndRail(rails, feet);
    }

    // Vomitory: the riser up from the row in front to the floor.
    if (!players && r0 > 0) {
      qb.quad(at(front, -outer, rowY(r0 - 1)), at(front, outer, rowY(r0 - 1)), at(front, outer, floor), at(front, -outer, floor), toPitch, WALL);
    }

    // Back wall up to the tread of the row behind, with the tunnel mouth in it.
    const topY = rowY(r1);
    const door = Math.min(half - 0.2, players ? 1.4 : 0.9);
    const doorTop = floor + o.doorHeight;
    qb.quad(at(back, -half, floor), at(back, -door, floor), at(back, -door, topY), at(back, -half, topY), toPitch, WALL);
    qb.quad(at(back, door, floor), at(back, half, floor), at(back, half, topY), at(back, door, topY), toPitch, WALL);
    qb.quad(at(back, -door, doorTop), at(back, door, doorTop), at(back, door, topY), at(back, -door, topY), toPitch, WALL);
    // The mouth itself: dark, a hair in front of the wall, in a slightly lighter frame.
    qb.quad(at(back - 0.01, -door - 0.1, floor), at(back - 0.01, door + 0.1, floor), at(back - 0.01, door + 0.1, doorTop + 0.1), at(back - 0.01, -door - 0.1, doorTop + 0.1), toPitch, FRAME);
    qb.quad(at(back - 0.02, -door, floor + 0.01), at(back - 0.02, door, floor + 0.01), at(back - 0.02, door, doorTop), at(back - 0.02, -door, doorTop), toPitch, MOUTH);
    // Rail across the top of the back wall, on the nosing of the row behind.
    postsAndRail(rails, [-outer, 0, outer].map((lat) => at(back + 0.08, lat, topY)));

    if (players && o.canopy) group.add(canopy(o, at(front, 0, 0), piece.nx, piece.nz));
  }

  const walls = new THREE.Mesh(qb.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
  walls.name = 'opening-walls';
  walls.receiveShadow = true;
  walls.castShadow = true;
  const railMesh = new THREE.Mesh(rails.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.6 }));
  railMesh.name = 'opening-rails';
  railMesh.castShadow = true;
  group.add(walls, railMesh);
  return group;
}

/** Extendable tunnel canopy: an arched fabric tube from the stand out towards the pitch. */
function canopy(o: OpeningSpec, base: V3, nx: number, nz: number): THREE.Mesh {
  const w = o.width / 2 + OPENING_WALL;
  const wall = o.doorHeight - w * 0.6;
  const shape = new THREE.Shape();
  shape.moveTo(-w, 0);
  shape.lineTo(-w, wall);
  shape.absellipse(0, wall, w, w * 0.6, Math.PI, 0, true);
  shape.lineTo(w, 0);
  const t = 0.06;
  const hole = new THREE.Path();
  hole.moveTo(-w + t, 0);
  hole.lineTo(w - t, 0);
  hole.lineTo(w - t, wall);
  hole.absellipse(0, wall, w - t, w * 0.6 - t, 0, Math.PI, false);
  hole.lineTo(-w + t, 0);
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: o.canopy!, bevelEnabled: false, curveSegments: 12 });
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xdfe3e8, roughness: 0.8, side: THREE.DoubleSide }));
  mesh.name = 'players-tunnel';
  mesh.position.set(base[0], base[1], base[2]);
  // Extrusion runs along local +z: point it at the pitch.
  mesh.rotation.y = Math.atan2(-nx, -nz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Top of a guard rail over an opening's wall at tread height y (for checks). */
export const railTop = (y: number) => y + RAIL_HEIGHT;
