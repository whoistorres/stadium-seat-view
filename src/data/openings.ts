import { bowlPieces, PIECE_SIDES, pieceLength, pointOnPiece, type LinePiece, type Piece } from './bowlPath.ts';
import { WALL_THICKNESS } from './overhang.ts';
import type { BowlShape, OpeningSpec, ShellSpec, Side, StadiumConfig, TierLayout } from './types.ts';

/** Side walls of an opening, metres. */
export const OPENING_WALL = 0.2;
/** Slab over a tunnel mouth: the rows above it start this far above the top of the mouth. */
const SLAB = 0.35;
const PLAYERS_WIDTH = 3.2;
const PLAYERS_DOOR = 2.6;
const VOMITORY_WIDTH = 2.2;
const VOMITORY_DOOR = 2.2;

/** What planOpenings needs to know of a stand (ResolvedStand fits). */
interface StandPlan {
  tiers: Array<{ id: number; vomitories?: { row: number; every?: number; width?: number } | null }>;
  bands: Array<Array<{ rows: number; count: number }>>;
}

const round = (v: number, places: number) => {
  const f = 10 ** places;
  return Math.round(v * f) / f;
};

/**
 * Where the gaps through the seats go. The players' tunnel: at halfway in the stand behind the
 * dugouts, through the front rows of its first tier until the rows above clear the tunnel.
 * Vomitories: at every `every`-th aisle between blocks of each straight stand whose tier asks
 * for them, from `row` back until the rows above clear the mouth. Both sit on an aisle, so they
 * take the ends of the blocks beside it.
 */
export function planOpenings(
  cfg: StadiumConfig,
  stands: Array<StandPlan | null>,
  layouts: Array<Array<TierLayout & { rowY: number[] }> | null>,
  pieces: Piece[],
  shape: BowlShape,
): OpeningSpec[] {
  const out: OpeningSpec[] = [];

  const dugoutSide = cfg.details?.dugouts === undefined ? 'N' : cfg.details.dugouts;
  if (dugoutSide && (cfg.details?.playersTunnel ?? true)) {
    const pi = PIECE_SIDES.indexOf(dugoutSide);
    const piece = pieces[pi];
    const st = stands[pi];
    const first = layouts[pi]?.[0];
    if (piece.kind === 'line' && st && first) {
      const end = first.rowY.findIndex((y) => y >= PLAYERS_DOOR + SLAB);
      // At halfway (x = 0), wherever the bowl's centre is.
      const t = (0 - piece.x0) / (piece.x1 - piece.x0);
      if (end > 0 && t > 0 && t < 1) {
        const wall = pointOnPiece(piece, shape, first.frontD - WALL_THICKNESS, t);
        const touch = Math.sign(wall.z) * (cfg.pitch.width / 2);
        // Out to a metre short of the touchline, at most 6 m.
        const canopy = Math.max(0, Math.min(6, Math.abs(wall.z - touch) - 1));
        out.push({
          kind: 'players',
          side: dugoutSide,
          tier: st.tiers[0].id,
          t: round(t, 5),
          width: PLAYERS_WIDTH,
          rows: [0, end],
          floorY: 0,
          doorHeight: PLAYERS_DOOR,
          canopy: round(canopy, 2),
        });
      }
    }
  }

  pieces.forEach((piece, pi) => {
    const st = stands[pi];
    const ls = layouts[pi];
    if (!st || !ls) return;
    st.tiers.forEach((tier, ti) => {
      const v = tier.vomitories;
      if (!v) return;
      const where = `stand ${piece.side}, tier ${tier.id}`;
      // Corners are left alone: their rows turn, so a straight passage would not fit.
      if (piece.kind !== 'line') return;
      const layout = ls[ti];
      const start = v.row - 1;
      const floor = layout.rowY[start];
      const end = layout.rowY.findIndex((y, k) => k > start && y >= floor + VOMITORY_DOOR + SLAB);
      if (end < 0) {
        throw new Error(
          `stadiumConfig: ${where} "vomitories.row" ${v.row} leaves too few rows behind to walk under ` +
            `(needs ${VOMITORY_DOOR + SLAB} m above row ${v.row}); bring it forward`,
        );
      }
      // The aisles of the band of blocks the mouth comes up in.
      let bandStart = 0;
      const band = st.bands[ti].find((b) => {
        bandStart += b.rows;
        return start < bandStart;
      })!;
      const every = v.every ?? 2;
      for (let i = every; i < band.count; i += every) {
        const t = i / band.count;
        // The players' tunnel already breaks this aisle.
        if (out.some((o) => o.kind === 'players' && o.side === piece.side && o.tier === tier.id && Math.abs(o.t - t) < 0.02)) continue;
        out.push({
          kind: 'vomitory',
          side: piece.side,
          tier: tier.id,
          t: round(t, 5),
          width: v.width ?? VOMITORY_WIDTH,
          rows: [start, end],
          floorY: floor,
          doorHeight: VOMITORY_DOOR,
        });
      }
    });
  });
  return out;
}

/** Distance along a straight piece's path (its x0, z0 end = 0) of a point. */
function along(piece: LinePiece, x: number, z: number): number {
  const len = Math.hypot(piece.x1 - piece.x0, piece.z1 - piece.z0);
  return ((x - piece.x0) * (piece.x1 - piece.x0) + (z - piece.z0) * (piece.z1 - piece.z0)) / len;
}

/** Half the width an opening takes out of the rows, side walls included. */
export const openingHalf = (o: OpeningSpec) => o.width / 2 + OPENING_WALL;

/**
 * Signed distance along the stand from a point to the nearest edge of an opening that takes
 * this row (positive = outside it), or Infinity when no opening takes this row here.
 */
export function openingEdge(shell: ShellSpec | null | undefined, side: Side, tier: number, row: number, x: number, z: number): number {
  let best = Infinity;
  if (!shell?.openings) return best;
  for (const o of shell.openings) {
    if (o.side !== side || o.tier !== tier || row < o.rows[0] || row >= o.rows[1]) continue;
    const piece = bowlPieces(shell.shape)[PIECE_SIDES.indexOf(side)];
    if (piece.kind !== 'line') continue;
    const centre = o.t * pieceLength(piece, shell.shape, 0);
    best = Math.min(best, Math.abs(along(piece, x, z) - centre) - openingHalf(o));
  }
  return best;
}
