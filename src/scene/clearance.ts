import * as THREE from 'three';

/** Lowest height the free camera may sit at above a point on the ground. */
export type Clearance = (x: number, z: number) => number;

export interface ClearanceOptions {
  /** Grid cell size, metres. */
  cell?: number;
  /** Height kept above the tallest surface below the camera. */
  margin?: number;
  /** Distance kept from the side of anything, at full height (so the near plane never cuts into a wall). */
  reach?: number;
  /**
   * How steeply the required height falls off sideways beyond that, metres per metre: the camera
   * rises in front of a roof edge or a tall stand instead of popping up when it crosses it.
   */
  slope?: number;
}

const DEFAULTS: Required<ClearanceOptions> = { cell: 0.5, margin: 3, reach: 1, slope: 3 };

/**
 * Camera clearance from the real building: the tallest surface of every triangle of the given
 * meshes, rasterised onto a grid, widened by `reach` and then sloped off by `slope`, plus
 * `margin`. So it covers whatever is built (square corners, roof ribs, screens, facades) with
 * no assumptions about the stands' shape. Under a roof the tallest surface is the roof, so the
 * free camera stays above it; seat views reach the seats along their own sightlines.
 */
export function buildClearance(objects: THREE.Object3D[], options: ClearanceOptions = {}): Clearance {
  const { cell, margin, reach, slope } = { ...DEFAULTS, ...options };
  const meshes: THREE.Mesh[] = [];
  const box = new THREE.Box3();
  for (const root of objects) {
    root.updateWorldMatrix(true, true);
    root.traverse((o) => {
      if (o instanceof THREE.Mesh) meshes.push(o);
    });
    box.expandByObject(root);
  }
  if (meshes.length === 0 || box.isEmpty()) return () => margin;

  // Far enough out for the slope to come down to plain margin at the edge of the grid.
  const pad = reach + Math.max(0, box.max.y) / slope + cell * 2;
  const x0 = box.min.x - pad;
  const z0 = box.min.z - pad;
  const nx = Math.ceil((box.max.x + pad - x0) / cell) + 1;
  const nz = Math.ceil((box.max.z + pad - z0) / cell) + 1;
  const top = new Float32Array(nx * nz).fill(-Infinity);

  // Points are in grid units across (x, z) and metres up (y).
  const mark = (gx: number, y: number, gz: number) => {
    const ix = Math.floor(gx);
    const iz = Math.floor(gz);
    if (ix < 0 || iz < 0 || ix >= nx || iz >= nz) return;
    const k = iz * nx + ix;
    if (y > top[k]) top[k] = y;
  };
  // A line from (ax, ay, az) to (bx, by, bz), a point at least every cell.
  const edge = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az, (by - ay) / cell)));
    const dx = (bx - ax) / n;
    const dy = (by - ay) / n;
    const dz = (bz - az) / n;
    for (let i = 0; i <= n; i++) mark(ax + dx * i, ay + dy * i, az + dz * i);
  };

  // Every triangle, sampled about once a cell (a missed cell is covered by `reach` from its
  // neighbours, which the same surface also marks).
  const v = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  const point = new THREE.Vector3();
  const world = new THREE.Matrix4();
  const instance = new THREE.Matrix4();
  // a is a corner of the shortest edge, so one of the two stepped edges is short and a long thin
  // row costs its length, not its length squared.
  const triangle = (a: number, b: number, c: number) => {
    const ax = v[a], ay = v[a + 1], az = v[a + 2];
    const e1x = v[b] - ax, e1y = v[b + 1] - ay, e1z = v[b + 2] - az;
    const e2x = v[c] - ax, e2y = v[c + 1] - ay, e2z = v[c + 2] - az;
    // Normal, with height in grid units like the other two axes.
    const ny = e1z * e2x - e1x * e2z;
    const nx_ = (e1y * e2z - e1z * e2y) / cell;
    const nz_ = (e1x * e2y - e1y * e2x) / cell;
    const area2 = Math.hypot(nx_, ny, nz_);
    if (area2 < 1e-9 || Math.abs(ny) < 0.05 * area2) {
      // A wall (or a sliver): its highest point over any cell is on an edge.
      edge(ax, ay, az, v[b], v[b + 1], v[b + 2]);
      edge(v[b], v[b + 1], v[b + 2], v[c], v[c + 1], v[c + 2]);
      edge(v[c], v[c + 1], v[c + 2], ax, ay, az);
      return;
    }
    const nu = Math.max(1, Math.ceil(Math.hypot(e1x, e1z)));
    const nv = Math.max(1, Math.ceil(Math.hypot(e2x, e2z)));
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      const bx = ax + e1x * u, by = ay + e1y * u, bz = az + e1z * u;
      const jmax = Math.floor((1 - u) * nv + 1e-9);
      for (let j = 0; j <= jmax; j++) {
        const w = j / nv;
        mark(bx + e2x * w, by + e2y * w, bz + e2z * w);
      }
    }
    edge(v[b], v[b + 1], v[b + 2], v[c], v[c + 1], v[c + 2]);
  };
  for (const mesh of meshes) {
    const pos = mesh.geometry.getAttribute('position');
    if (!pos) continue;
    const index = mesh.geometry.getIndex();
    const count = index ? index.count : pos.count;
    const copies = mesh instanceof THREE.InstancedMesh ? mesh.count : 1;
    for (let q = 0; q < copies; q++) {
      world.copy(mesh.matrixWorld);
      if (mesh instanceof THREE.InstancedMesh) {
        mesh.getMatrixAt(q, instance);
        world.multiply(instance);
      }
      for (let t = 0; t + 2 < count; t += 3) {
        for (let k = 0; k < 3; k++) {
          point.fromBufferAttribute(pos, index ? index.getX(t + k) : t + k).applyMatrix4(world);
          v[k * 3] = (point.x - x0) / cell;
          v[k * 3 + 1] = point.y;
          v[k * 3 + 2] = (point.z - z0) / cell;
        }
        // Squared lengths across the ground of the edges opposite corners 0, 1 and 2.
        const d0 = (v[3] - v[6]) ** 2 + (v[5] - v[8]) ** 2;
        const d1 = (v[6] - v[0]) ** 2 + (v[8] - v[2]) ** 2;
        const d2 = (v[0] - v[3]) ** 2 + (v[2] - v[5]) ** 2;
        if (d2 <= d0 && d2 <= d1) triangle(0, 3, 6);
        else if (d0 <= d1) triangle(3, 6, 0);
        else triangle(6, 0, 3);
      }
    }
  }

  // Required height: margin over open ground, margin above the tallest surface elsewhere.
  const h = new Float32Array(nx * nz);
  for (let k = 0; k < h.length; k++) h[k] = Math.max(margin, top[k] + margin);

  // Widen by `reach` (a square, row then column pass), so the camera also keeps that far from
  // the side of anything.
  const r = Math.round(reach / cell);
  if (r > 0) {
    const src = h.slice();
    for (let iz = 0; iz < nz; iz++) {
      const row = iz * nx;
      for (let ix = 0; ix < nx; ix++) {
        let m = src[row + ix];
        const lo = Math.max(0, ix - r);
        const hi = Math.min(nx - 1, ix + r);
        for (let jx = lo; jx <= hi; jx++) if (src[row + jx] > m) m = src[row + jx];
        h[row + ix] = m;
      }
    }
    src.set(h);
    for (let iz = 0; iz < nz; iz++) {
      const lo = Math.max(0, iz - r);
      const hi = Math.min(nz - 1, iz + r);
      for (let ix = 0; ix < nx; ix++) {
        let m = src[iz * nx + ix];
        for (let jz = lo; jz <= hi; jz++) if (src[jz * nx + ix] > m) m = src[jz * nx + ix];
        h[iz * nx + ix] = m;
      }
    }
  }

  // Slope it off: h(p) = max over q of h(q) - slope * |p - q|, by a two-pass chamfer sweep
  // (straight and diagonal neighbours; within a few per cent of the true distance).
  const s1 = slope * cell;
  const s2 = slope * cell * Math.SQRT2;
  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      const k = iz * nx + ix;
      let v = h[k];
      if (ix > 0) v = Math.max(v, h[k - 1] - s1);
      if (iz > 0) {
        v = Math.max(v, h[k - nx] - s1);
        if (ix > 0) v = Math.max(v, h[k - nx - 1] - s2);
        if (ix < nx - 1) v = Math.max(v, h[k - nx + 1] - s2);
      }
      h[k] = v;
    }
  }
  for (let iz = nz - 1; iz >= 0; iz--) {
    for (let ix = nx - 1; ix >= 0; ix--) {
      const k = iz * nx + ix;
      let v = h[k];
      if (ix < nx - 1) v = Math.max(v, h[k + 1] - s1);
      if (iz < nz - 1) {
        v = Math.max(v, h[k + nx] - s1);
        if (ix < nx - 1) v = Math.max(v, h[k + nx + 1] - s2);
        if (ix > 0) v = Math.max(v, h[k + nx - 1] - s2);
      }
      h[k] = v;
    }
  }

  // Blend the four nearest cell centres so the height changes smoothly as the camera moves.
  return (x, z) => {
    const fx = (x - x0) / cell;
    const fz = (z - z0) / cell;
    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    if (ix < 0 || iz < 0 || ix >= nx || iz >= nz) return margin;
    const jx = Math.min(nx - 1, Math.max(0, fx - ix < 0.5 ? ix - 1 : ix + 1));
    const jz = Math.min(nz - 1, Math.max(0, fz - iz < 0.5 ? iz - 1 : iz + 1));
    const wx = Math.abs(fx - ix - 0.5);
    const wz = Math.abs(fz - iz - 0.5);
    const v00 = h[iz * nx + ix];
    const v10 = h[iz * nx + jx];
    const v01 = h[jz * nx + ix];
    const v11 = h[jz * nx + jx];
    const smooth = v00 * (1 - wx) * (1 - wz) + v10 * wx * (1 - wz) + v01 * (1 - wx) * wz + v11 * wx * wz;
    // Neighbouring cells differ by at most the slope, so blending can read a little low next to
    // a tall cell: half a cell's worth of slope covers the usual case.
    return smooth + slope * cell * 0.5;
  };
}
