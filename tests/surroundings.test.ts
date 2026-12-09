import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { stadiumConfigs } from '../src/config/index.ts';
import { stJamesParkSurroundings } from '../src/config/venues/stJamesParkSurroundings.ts';
import { generateStadium } from '../src/data/generateStadium.ts';
import { insideStadium, outlinePoints } from '../src/data/surroundings.ts';
import type { ShellSpec, StadiumConfig, SurroundingBuilding } from '../src/data/types.ts';
import { buildClearance } from '../src/scene/clearance.ts';
import { buildSurroundings } from '../src/scene/surroundings.ts';

const sjp = stadiumConfigs['st-james-park'];
const base = stadiumConfigs['default'];
const block = (x: number, z: number, w: number, height: number, extra: Partial<SurroundingBuilding> = {}): SurroundingBuilding => ({
  use: 'work',
  height,
  rings: [[x - w, z - w, x + w, z - w, x + w, z + w, x - w, z + w]],
  ...extra,
});
const withAround = (surroundings: SurroundingBuilding[]): StadiumConfig => ({ ...base, exterior: { ...base.exterior, surroundings } });

describe('buildings round the stadium', () => {
  it("shows only the stadium at St James' Park", () => {
    expect(generateStadium(sjp).shell!.surroundings).toBeUndefined();
  });

  it("places St James' Park's OSM buildings clear of its walls when turned on", () => {
    const given = stJamesParkSurroundings;
    const shell = generateStadium({ ...sjp, exterior: { ...sjp.exterior, surroundings: given } }).shell!;
    const kept = shell.surroundings!;
    expect(kept.length).toBeGreaterThan(100);
    // At most the odd one is dropped, where the model's fitted depths stick out past the real walls.
    expect(given.length - kept.length).toBeLessThanOrEqual(3);
    for (const b of kept) for (const [x, z] of outlinePoints(b)) expect(insideStadium(shell, x, z)).toBeLessThan(0);
    // Leazes Terrace stands right behind the East Stand (model +z): something within 15 m of its wall.
    const east = shell.stands[0]!.outerD + shell.shape.sz + shell.shape.r0;
    expect(kept.some((b) => outlinePoints(b).some(([x, z]) => Math.abs(x) < 40 && z > east && z < east + 15))).toBe(true);
  });

  it('drops a building that would stand in the stadium and keeps one clear of it', () => {
    const shell = generateStadium(withAround([block(0, 0, 10, 12), block(400, 0, 10, 12), block(0, -200, 10, 12)])).shell!;
    expect(shell.surroundings!.map((b) => b.rings[0][0])).toEqual([390, -10]);
  });

  it('leaves them out unless the config lists some', () => {
    expect(generateStadium(base).shell!.surroundings).toBeUndefined();
    expect(generateStadium(withAround([block(0, 0, 10, 12)])).shell!.surroundings).toBeUndefined();
    expect(() => generateStadium(withAround([block(400, 0, 10, 0)]))).toThrow(/surroundings/);
  });
});

describe('surroundings mesh', () => {
  const shell = (surroundings: SurroundingBuilding[]): ShellSpec => ({ ...generateStadium(base).shell!, surroundings });

  it('builds flat-roofed blocks at their heights, walls facing out', () => {
    const mesh = buildSurroundings(shell([block(300, 0, 10, 12), block(-300, 50, 5, 30)]))!;
    expect(mesh.name).toBe('surroundings');
    mesh.geometry.computeBoundingBox();
    expect(mesh.geometry.boundingBox!.max.y).toBeCloseTo(30);
    expect(mesh.geometry.boundingBox!.min.y).toBeCloseTo(0);
    // Every wall's normal points away from its building's middle, and agrees with its winding.
    const pos = mesh.geometry.getAttribute('position');
    const nor = mesh.geometry.getAttribute('normal');
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    for (let i = 0; i < pos.count; i += 3) {
      a.fromBufferAttribute(pos, i);
      b.fromBufferAttribute(pos, i + 1);
      c.fromBufferAttribute(pos, i + 2);
      const n = new THREE.Vector3().fromBufferAttribute(nor, i);
      const face = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize();
      expect(face.dot(n)).toBeGreaterThan(0.99);
      if (Math.abs(n.y) < 0.5) {
        const mid = a.x > 0 ? new THREE.Vector3(300, 0, 0) : new THREE.Vector3(-300, 0, 50);
        expect(n.dot(a.clone().add(b).add(c).divideScalar(3).sub(mid))).toBeGreaterThan(0);
      } else {
        expect(n.y).toBeCloseTo(1);
      }
    }
  });

  it('leaves courtyards open, whichever way the rings run', () => {
    const ring = [-20, -20, 20, -20, 20, 20, -20, 20];
    const court = [-5, -5, -5, 5, 5, 5, 5, -5];
    for (const outer of [ring, [...ring.slice(6), ...ring.slice(4, 6), ...ring.slice(2, 4), ...ring.slice(0, 2)]]) {
      const mesh = buildSurroundings(shell([{ use: 'homes', height: 9, rings: [outer.map((v) => v + 300), court.map((v) => v + 300)] }]))!;
      const pos = mesh.geometry.getAttribute('position');
      const nor = mesh.geometry.getAttribute('normal');
      let roof = 0;
      for (let i = 0; i < pos.count; i += 3) {
        if (nor.getY(i) < 0.5) {
          // Courtyard walls face into the courtyard.
          const mx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3 - 300;
          const mz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3 - 300;
          if (Math.max(Math.abs(mx), Math.abs(mz)) < 6) expect(nor.getX(i) * mx + nor.getZ(i) * mz).toBeLessThan(0);
          continue;
        }
        const a = new THREE.Vector3().fromBufferAttribute(pos, i);
        const b = new THREE.Vector3().fromBufferAttribute(pos, i + 1);
        const c = new THREE.Vector3().fromBufferAttribute(pos, i + 2);
        roof += new THREE.Vector3().crossVectors(b.sub(a), c.sub(a)).length() / 2;
      }
      expect(roof).toBeCloseTo(40 * 40 - 10 * 10, 3);
    }
  });

  it('keeps the free camera above them', () => {
    const mesh = buildSurroundings(shell([block(300, 0, 10, 40)]))!;
    const clear = buildClearance([mesh], { cell: 2 });
    expect(clear(300, 0)).toBeGreaterThan(40);
    expect(clear(0, 0)).toBeLessThan(5);
  });
});
