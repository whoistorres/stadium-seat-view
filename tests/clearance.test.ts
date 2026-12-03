import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { stadiumConfigs } from '../src/config/index.ts';
import { generateStadium } from '../src/data/generateStadium.ts';
import { buildClearance } from '../src/scene/clearance.ts';
import { buildAisles, findAisles } from '../src/scene/aisles.ts';
import { buildDetails } from '../src/scene/details.ts';
import { buildOpenings } from '../src/scene/openings.ts';
import { buildHandrails } from '../src/scene/rails.ts';
import { buildRoof } from '../src/scene/roof.ts';
import { buildShell, buildSteps } from '../src/scene/stands.ts';

/** A box with its base on the ground (or at `base`), centred on (x, z). */
function box(w: number, h: number, d: number, x = 0, z = 0, base = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d));
  m.position.set(x, base + h / 2, z);
  return m;
}

describe('camera clearance from the built model', () => {
  it('keeps the margin over open ground and over an empty scene', () => {
    expect(buildClearance([])(0, 0)).toBe(3);
    const c = buildClearance([box(10, 20, 10)]);
    expect(c(80, 0)).toBeCloseTo(3, 0);
    expect(c(80, 0)).toBeGreaterThanOrEqual(3);
  });

  it('stays the margin above a block, and keeps its reach from the block\'s side', () => {
    const c = buildClearance([box(10, 20, 10)]);
    expect(c(0, 0)).toBeGreaterThanOrEqual(23);
    expect(c(0, 0)).toBeLessThan(24);
    // Half a metre out from the side: still above the top, within the 1 m reach.
    expect(c(5.5, 0)).toBeGreaterThanOrEqual(22.5);
    expect(c(0, -5.5)).toBeGreaterThanOrEqual(22.5);
  });

  it('slopes down away from a block instead of dropping at its edge', () => {
    const c = buildClearance([box(10, 20, 10)]);
    // 5 m from the side: 23 m less 3 m per metre beyond the 1 m reach, about 11 m.
    expect(c(10, 0)).toBeGreaterThan(10);
    expect(c(10, 0)).toBeLessThan(13);
    for (let x = 5; x < 20; x += 0.25) expect(c(x, 0) - c(x + 0.25, 0)).toBeLessThan(3 * 0.25 + 0.5);
  });

  it('never lets the camera under something overhead', () => {
    // A roof-like slab 20 m up on thin legs, open underneath.
    const slab = box(30, 0.5, 30, 0, 0, 20);
    const c = buildClearance([slab, box(0.3, 20, 0.3, -15, -15), box(0.3, 20, 0.3, 15, 15)]);
    expect(c(0, 0)).toBeGreaterThanOrEqual(23.5);
    expect(c(10, -10)).toBeGreaterThanOrEqual(23.5);
  });

  it('counts every copy of an instanced mesh', () => {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshBasicMaterial(), 2);
    mesh.setMatrixAt(0, new THREE.Matrix4().makeTranslation(-30, 1, 0));
    mesh.setMatrixAt(1, new THREE.Matrix4().makeTranslation(30, 11, 0));
    const c = buildClearance([mesh]);
    expect(c(-30, 0)).toBeGreaterThanOrEqual(5);
    expect(c(30, 0)).toBeGreaterThanOrEqual(15);
  });

  it('clears every corner of the St James\' Park model, and its sides', () => {
    // The screens draw their face on a canvas; only their shape matters here.
    const g = globalThis as { document?: unknown };
    g.document ??= { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }) }) };
    const data = generateStadium(stadiumConfigs['st-james-park']);
    const shell = data.shell!;
    const parts: Array<THREE.Object3D | null> = [buildSteps(data), buildAisles(data), buildShell(shell), buildDetails(shell), buildOpenings(shell), buildHandrails(data, findAisles(data)), buildRoof(shell)?.group ?? null];
    const built = parts.filter((o): o is THREE.Object3D => !!o);
    const c = buildClearance(built);
    const p = new THREE.Vector3();
    let checked = 0;
    let worst = Infinity;
    for (const root of built) {
      root.updateWorldMatrix(true, true);
      root.traverse((o) => {
        if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh) return;
        const pos = o.geometry.getAttribute('position');
        for (let i = 0; i < pos.count; i += 7) {
          p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
          for (const [dx, dz] of [[0, 0], [0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]]) worst = Math.min(worst, c(p.x + dx, p.z + dz) - p.y);
          checked++;
        }
      });
    }
    expect(checked).toBeGreaterThan(1000);
    expect(worst).toBeGreaterThan(2.5);
  });
});
