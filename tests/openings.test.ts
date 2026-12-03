import { describe, expect, it } from 'vitest';
import { stadiumConfigs } from '../src/config/index.ts';
import { bowlPieces, PIECE_SIDES, pointOnPiece } from '../src/data/bowlPath.ts';
import { generateStadium } from '../src/data/generateStadium.ts';
import { openingEdge } from '../src/data/openings.ts';
import type { StadiumConfig } from '../src/data/types.ts';
import { findAisles } from '../src/scene/aisles.ts';
import { buildOpenings } from '../src/scene/openings.ts';
import { buildHandrails } from '../src/scene/rails.ts';

const base = stadiumConfigs['default'];
const seatCount = (cfg: StadiumConfig) => generateStadium(cfg).sections.reduce((n, s) => n + s.rows.reduce((m, r) => m + r.seats.length, 0), 0);
const withLower = (patch: object): StadiumConfig => ({ ...base, tiers: base.tiers.map((t, i) => (i === 0 ? { ...t, ...patch } : t)) });

describe('gaps through the seats', () => {
  const data = generateStadium(base);
  const shell = data.shell!;
  const openings = shell.openings!;

  it('puts the players\' tunnel at halfway in front of the dugouts', () => {
    const players = openings.filter((o) => o.kind === 'players');
    expect(players).toHaveLength(1);
    const o = players[0];
    expect(o.side).toBe('N');
    expect(o.rows[0]).toBe(0);
    const p = pointOnPiece(bowlPieces(shell.shape)[PIECE_SIDES.indexOf('N')], shell.shape, 0, o.t);
    expect(p.x).toBeCloseTo(0, 3);
    // The row behind the tunnel clears its roof.
    expect(shell.stands[PIECE_SIDES.indexOf('N')]!.tiers[0].rowY![o.rows[1]]).toBeGreaterThan(o.doorHeight);
    expect(o.canopy).toBeGreaterThan(0);
  });

  it('puts vomitories on every other aisle of the straight stands, not under the players\' tunnel', () => {
    const voms = openings.filter((o) => o.kind === 'vomitory');
    // 8 blocks a side (aisles 2, 4, 6; halfway on the north side is the tunnel), 4 an end (aisle 2).
    expect(voms.map((o) => `${o.side}${o.t}`).sort()).toEqual(['E0.5', 'N0.25', 'N0.75', 'S0.25', 'S0.5', 'S0.75', 'W0.5']);
    for (const o of voms) {
      expect(o.rows[0]).toBe(8);
      expect(o.floorY).toBeGreaterThan(0);
    }
  });

  it('leaves no seat inside an opening, and keeps the rows either side', () => {
    for (const s of data.sections) {
      s.rows.forEach((row, k) => {
        for (const seat of row.seats) expect(openingEdge(shell, s.side, s.tier, (s.rowOffset ?? 0) + k, seat[1], seat[3])).toBeGreaterThan(0);
      });
    }
    // Every row still has seats: the openings take the ends of blocks, never a whole row.
    for (const s of data.sections) for (const row of s.rows) expect(row.seats.length).toBeGreaterThan(0);
  });

  it('can be switched off', () => {
    const plain = seatCount({ ...base, tiers: base.tiers.map(({ vomitories: _, ...t }) => t), details: { ...base.details, playersTunnel: false } });
    const none = generateStadium({ ...base, tiers: base.tiers.map(({ vomitories: _, ...t }) => t), details: { ...base.details, playersTunnel: false } });
    expect(none.shell!.openings).toBeUndefined();
    expect(plain).toBeGreaterThan(seatCount(base));
  });

  it('refuses vomitories that do not fit', () => {
    expect(() => generateStadium(withLower({ vomitories: { row: 22 } }))).toThrow(/bring it forward/);
    expect(() => generateStadium(withLower({ vomitories: { row: 1 } }))).toThrow(/vomitories/);
    expect(() => generateStadium(withLower({ vomitories: { row: 9, every: 0 } }))).toThrow(/vomitories/);
    expect(() => generateStadium(withLower({ vomitories: { row: 9, width: 10 } }))).toThrow(/vomitories/);
  });

  it('stops the aisle stairs at a vomitory and starts them again behind it', () => {
    const aisles = findAisles(data);
    const cut = aisles.filter((a) => !a.top);
    expect(cut).toHaveLength(7);
    for (const a of cut) expect(a.points).toHaveLength(8);
    // The run behind each vomitory starts at the row behind it.
    const behind = aisles.filter((a) => a.top && a.section.tier === 1 && a.points.length === 24 - 14);
    expect(behind.length).toBeGreaterThanOrEqual(7);
  });

  it('builds walls, rails and the canopy', () => {
    const g = buildOpenings(shell)!;
    expect(g.getObjectByName('opening-walls')).toBeTruthy();
    expect(g.getObjectByName('opening-rails')).toBeTruthy();
    expect(g.getObjectByName('players-tunnel')).toBeTruthy();
  });
});

describe('aisle handrails', () => {
  // Mixed stands: some aisles shallow, some steep.
  const data = generateStadium(stadiumConfigs['four-stands']);
  const aisles = findAisles(data);
  const slope = (a: (typeof aisles)[number]) => {
    const p0 = a.points[0];
    const p1 = a.points[a.points.length - 1];
    return (p1.y - p0.y) / Math.hypot(p1.x - p0.x, p1.z - p0.z);
  };
  const steep = Math.tan((25 * Math.PI) / 180);

  it('go only down aisles steeper than 25 degrees', () => {
    const shallow = aisles.filter((a) => slope(a) < steep);
    const steepOnes = aisles.filter((a) => slope(a) >= steep);
    expect(shallow.length).toBeGreaterThan(0);
    expect(steepOnes.length).toBeGreaterThan(0);
    expect(buildHandrails(data, shallow)).toBeNull();
    expect(buildHandrails(data, steepOnes)).not.toBeNull();
  });

  it('stand on the treads, a metre high', () => {
    const mesh = buildHandrails(data, aisles)!;
    mesh.geometry.computeBoundingBox();
    const top = Math.max(...aisles.flatMap((a) => a.points.map((p) => p.y)));
    expect(mesh.geometry.boundingBox!.max.y).toBeLessThan(top + 1.1);
  });
});
