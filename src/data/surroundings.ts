import { offsetAt, piecesNear } from './bowlPath.ts';
import type { ShellSpec, SurroundingBuilding } from './types.ts';

/** Gap kept between a nearby building and the stadium's outer walls, metres. */
export const SURROUNDINGS_GAP = 1;

/**
 * How far into the stadium's outer walls (x, z) lies, metres: positive inside the building (or
 * within `gap` of a wall), negative outside. Each stand's wall is at its own depth, so points
 * near where two stands meet are checked against the deeper of them.
 */
export function insideStadium(shell: Pick<ShellSpec, 'shape' | 'stands'>, x: number, z: number, gap = SURROUNDINGS_GAP): number {
  const near = piecesNear(shell.shape, x, z, gap);
  const outer = Math.max(0, ...near.map((pi) => shell.stands[pi]?.outerD ?? 0));
  return outer + gap - offsetAt(shell.shape, x, z);
}

/** Every point along a building's outline, at least one a metre. */
export function outlinePoints(b: SurroundingBuilding): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (const ring of b.rings) {
    const n = ring.length / 2;
    for (let i = 0; i < n; i++) {
      const ax = ring[2 * i];
      const az = ring[2 * i + 1];
      const bx = ring[(2 * i + 2) % ring.length];
      const bz = ring[(2 * i + 3) % ring.length];
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az)));
      for (let k = 0; k < steps; k++) out.push([ax + ((bx - ax) * k) / steps, az + ((bz - az) * k) / steps]);
    }
  }
  return out;
}

/**
 * The buildings that stand clear of the stadium. A real venue's map won't line up exactly with
 * the model (square corners, fitted depths), so anything that would touch its walls is dropped
 * rather than drawn through them. Checking the outline is enough, since no building is big
 * enough to wrap round the whole stadium.
 */
export function clearOfStadium(buildings: SurroundingBuilding[], shell: Pick<ShellSpec, 'shape' | 'stands'>): SurroundingBuilding[] {
  return buildings.filter((b) => {
    if (b.rings.length === 0 || b.rings[0].length < 6 || !(b.height > 0)) {
      throw new Error('stadiumConfig: exterior.surroundings needs a height above 0 and an outline of at least 3 points per building');
    }
    return outlinePoints(b).every(([x, z]) => insideStadium(shell, x, z) < 0);
  });
}
