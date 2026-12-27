import { bowlPieces, PIECE_SIDES, pieceLength, pointOnPiece, type Piece } from './bowlPath.ts';
import { openingHalf, planOpenings } from './openings.ts';
import { overhangY, standOverhangs, WALL_THICKNESS } from './overhang.ts';
import { clearOfStadium } from './surroundings.ts';
import type {
  BowlShape,
  CrowdColours,
  DugoutSpec,
  FacadeStyle,
  RoofConfig,
  RoofSpec,
  Row,
  RowLabels,
  ScoreboardConfig,
  ScoreboardSpec,
  SeatNumbering,
  SeatTuple,
  Section,
  ShellSpec,
  StadiumConfig,
  StadiumData,
  StandShell,
  Side,
  StandTier,
  TierConfig,
  TierLayout,
  Vomitories,
} from './types';

const round = (v: number, places: number) => {
  const f = 10 ** places;
  return Math.round(v * f) / f;
};

/** Front-row gap for each straight stand: its own override, else the pitch-wide run-off. */
function runoffs(cfg: StadiumConfig): { S: number; N: number; E: number; W: number } {
  const st = cfg.stands ?? {};
  return {
    S: st.S?.runoff ?? cfg.pitch.runoffSide,
    N: st.N?.runoff ?? cfg.pitch.runoffSide,
    E: st.E?.runoff ?? cfg.pitch.runoffEnd,
    W: st.W?.runoff ?? cfg.pitch.runoffEnd,
  };
}

const CORNERS = ['SE', 'NE', 'NW', 'SW'] as const;

/** Corners built square: a corner stand's own `corner`, else the bowl-wide `corners`. */
function squareCorners(cfg: StadiumConfig): Array<(typeof CORNERS)[number]> {
  return CORNERS.filter((side) => (cfg.stands?.[side]?.corner ?? cfg.bowl.corners ?? 'round') === 'square');
}

export function bowlShape(cfg: StadiumConfig): BowlShape {
  const r = runoffs(cfg);
  const halfL = cfg.pitch.length / 2;
  const halfW = cfg.pitch.width / 2;
  const xE = halfL + r.E;
  const xW = -(halfL + r.W);
  const zS = halfW + r.S;
  const zN = -(halfW + r.N);
  const hx = (xE - xW) / 2;
  const hz = (zS - zN) / 2;
  const r0 = Math.min(cfg.bowl.cornerRadius, hx, hz);
  const shape: BowlShape = { sx: hx - r0, sz: hz - r0, r0 };
  // Only written when the bowl is off-centre, so symmetric stadiums keep their old JSON.
  const cx = round((xE + xW) / 2, 3);
  const cz = round((zS + zN) / 2, 3);
  if (cx !== 0) shape.cx = cx;
  if (cz !== 0) shape.cz = cz;
  const square = squareCorners(cfg);
  if (square.length) shape.squareCorners = square;
  return shape;
}

/**
 * Closest the front row gets to the pitch. Along the straights that is the run-off; at a
 * rounded corner the arc swings in towards the corner flag, so a large corner radius can
 * bring the front row much closer there. A square corner stays further away than either stand.
 */
export function nearestPitchGap(cfg: StadiumConfig): number {
  return Math.min(...Object.values(pieceGaps(cfg)));
}

/** Closest each piece of the bowl's front row gets to the pitch (Infinity for a square corner). */
function pieceGaps(cfg: StadiumConfig): Record<Side, number> {
  const r = runoffs(cfg);
  const { r0, squareCorners: square = [] } = bowlShape(cfg);
  const corner = (side: (typeof CORNERS)[number], end: number, touch: number) => {
    if (square.includes(side)) return Infinity;
    // The arc's centre sits (end - r0, touch - r0) beyond the corner flag. When the radius is
    // at least both run-offs the centre is over the pitch and the arc's nearest point lies on
    // the line from the centre through the flag.
    if (r0 >= end && r0 >= touch) return r0 - Math.hypot(r0 - end, r0 - touch);
    // A smaller radius leaves the centre off the pitch: find the arc's nearest point to the
    // pitch rectangle along the quarter circle (half-degree steps, ends included).
    let gap = Infinity;
    for (let i = 0; i <= 180; i++) {
      const a = (i / 180) * (Math.PI / 2);
      gap = Math.min(gap, Math.hypot(Math.max(0, end - r0 + r0 * Math.cos(a)), Math.max(0, touch - r0 + r0 * Math.sin(a))));
    }
    return gap;
  };
  return {
    S: r.S, N: r.N, E: r.E, W: r.W,
    SE: corner('SE', r.E, r.S), NE: corner('NE', r.E, r.N), NW: corner('NW', r.W, r.N), SW: corner('SW', r.W, r.S),
  };
}

/**
 * Distance each piece's rake is designed for. 'shared' (default): the nearest gap anywhere,
 * so stands with the same tier settings get the same cross-section and join seamlessly.
 * 'stand': each straight stand its own touchline or goal line; a corner the nearer of its two
 * neighbours (or its own gap, if closer), so it joins that neighbour seamlessly.
 */
export function sightlineFocal(cfg: StadiumConfig, side: Side): number {
  const gaps = pieceGaps(cfg);
  if ((cfg.bowl.sightlines ?? 'shared') === 'shared') return Math.min(...Object.values(gaps));
  if (side.length === 1) return gaps[side];
  return Math.min(gaps[side], gaps[side[0] as Side], gaps[side[1] as Side]);
}

/** Steepest rake allowed by common stadium safety guidance. */
const MAX_RAKE_DEG = 35;

/**
 * Tier envelopes and the floor height of every row, for one stand's stack of tiers.
 *
 * With `cValue` set, each riser is sized so the sightline from that row to the nearest
 * touchline passes at least C above the eyes of the row in front (the standard sightline
 * design method). That makes rakes slightly parabolic: steeper further back. `rakeDeg`
 * is the minimum and MAX_RAKE_DEG the cap. The focal distance is the stadium-wide nearest
 * gap, so stands that share tier settings also share a cross-section and meet cleanly.
 */
export function tierLayouts(
  cfg: StadiumConfig,
  tiers: TierConfig[] = cfg.tiers,
  focal = nearestPitchGap(cfg),
): Array<TierLayout & { rowY: number[] }> {
  const out: Array<TierLayout & { rowY: number[] }> = [];
  let prevBackD = 0;
  let prevTopY = 0;
  for (const t of tiers) {
    const minRise = t.rowDepth * Math.tan((t.rakeDeg * Math.PI) / 180);
    const maxRise = t.rowDepth * Math.tan((MAX_RAKE_DEG * Math.PI) / 180);
    const c = (t.cValue ?? 0) / 1000;
    const frontD = prevBackD + t.setback;
    const frontY = prevTopY + t.lift;
    const backD = frontD + t.rows * t.rowDepth;

    const rowY = [frontY];
    for (let k = 1; k < t.rows; k++) {
      let rise = minRise;
      if (c > 0) {
        // C = D(N + R)/(D + T) - R, solved for the riser N. R and D belong to the row in front.
        const R = rowY[k - 1] + cfg.eyeHeight;
        const D = focal + frontD + (k - 1) * t.rowDepth + cfg.bowl.seatInset;
        rise = Math.max(minRise, ((R + c) * (D + t.rowDepth)) / D - R);
      }
      rowY.push(rowY[k - 1] + Math.min(maxRise, rise));
    }
    const topY = rowY[rowY.length - 1];
    const rise = t.rows > 1 ? (topY - frontY) / (t.rows - 1) : minRise;
    out.push({ id: t.id, name: t.name, frontD, frontY, backD, topY, rise, rowDepth: t.rowDepth, parapet: t.parapet, rowY });
    prevBackD = backD;
    prevTopY = topY;
  }
  return out;
}

function roofSpec(roof: RoofConfig, shellDepth: number, top: TierLayout): RoofSpec | null {
  if (!roof.enabled) return null;
  const slope = Math.tan((roof.slopeDeg * Math.PI) / 180);
  const baseY = top.topY + roof.clearance;
  const outerD = top.backD + shellDepth;
  const innerD = Math.max(1, top.backD - roof.cantilever);
  return {
    outerD,
    innerD,
    outerY: baseY - shellDepth * slope,
    innerY: baseY + (top.backD - innerD) * slope,
    thickness: roof.thickness,
  };
}

/** A stand with every override applied: what the generator actually builds for one piece. */
export interface ResolvedStand {
  name?: string;
  tiers: TierConfig[];
  /** Sections across each tier, parallel to `tiers`. */
  sections: number[];
  /** Block names across each tier, parallel to `tiers`; undefined = numbered. */
  blocks: Array<string[] | undefined>;
  /** Bands of sections in each tier, front to back, parallel to `tiers`. One band unless split. */
  bands: Array<Array<{ rows: number; count: number; blocks?: string[]; rowLabels?: RowLabels }>>;
  roof: RoofConfig;
  shellDepth: number;
  facade: FacadeStyle;
}

function withoutUndefined<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;
}

/** Applies `cfg.stands` to each piece of the bowl. null = no stand on that piece. */
export function resolveStands(cfg: StadiumConfig, pieces: Piece[] = bowlPieces(bowlShape(cfg))): Array<ResolvedStand | null> {
  return pieces.map((piece) => {
    const o = cfg.stands?.[piece.side];
    if (o === null) return null;
    const list: StandTier[] = o?.tiers ?? cfg.tiers.map((t) => ({ id: t.id }));
    if (list.length === 0) return null;
    const tiers = list.map(({ sections: _sections, blocks: _blocks, bands: _bands, ...geometry }) => {
      const base = cfg.tiers.find((t) => t.id === geometry.id);
      if (!base) throw new Error(`stadiumConfig: stand ${piece.side} uses tier ${geometry.id}, which is not in "tiers"`);
      return { ...base, ...withoutUndefined(geometry) };
    });
    const sections = list.map((t) =>
      t.bands ? t.bands.reduce((n, b) => n + b.blocks.length, 0) : (t.blocks?.length ?? t.sections ?? o?.sections ?? cfg.bowl.sectionsPerZone[piece.zone]),
    );
    return {
      name: o?.name,
      tiers,
      sections,
      blocks: list.map((t) => t.blocks),
      bands: list.map((t, i) =>
        t.bands
          ? t.bands.map((b) => ({ rows: b.rows, count: b.blocks.length, blocks: b.blocks, rowLabels: b.rowLabels }))
          : [{ rows: tiers[i].rows, count: sections[i], blocks: t.blocks }],
      ),
      roof: o?.roof === undefined ? cfg.roof : (o.roof ?? { ...cfg.roof, enabled: false }),
      shellDepth: o?.shellDepth ?? cfg.shellDepth,
      facade: o?.facade ?? cfg.exterior?.facade ?? 'concrete',
    };
  });
}

/** Catches tier mistakes in a config with a message that says what to fix. */
function checkTiers(cfg: StadiumConfig): void {
  if (cfg.tiers.length === 0) throw new Error('stadiumConfig: "tiers" needs at least one tier');
  const ids = new Set<number>();
  for (const t of cfg.tiers) {
    if (!Number.isInteger(t.id) || t.id < 1) throw new Error(`stadiumConfig: tier id ${t.id} must be a positive whole number`);
    if (ids.has(t.id)) throw new Error(`stadiumConfig: tier id ${t.id} is used twice in "tiers"`);
    ids.add(t.id);
  }
  for (const t of cfg.tiers) checkRowLabels(t.rowLabels, t.rows, `tier ${t.id}`);
  const checkFirst = (n: SeatNumbering | undefined, where: string) => {
    if (n?.first !== undefined && (!Number.isInteger(n.first) || n.first < 1)) {
      throw new Error(`stadiumConfig: ${where} "seatNumbers.first" must be a whole number of at least 1`);
    }
  };
  for (const t of cfg.tiers) checkFirst(t.seatNumbers, `tier ${t.id}`);
  const checkVomitories = (v: Vomitories | null | undefined, rows: number, where: string) => {
    if (!v) return;
    if (!Number.isInteger(v.row) || v.row < 2 || v.row >= rows) {
      throw new Error(`stadiumConfig: ${where} "vomitories.row" must be a whole number from 2 to ${rows - 1}`);
    }
    if (v.every !== undefined && (!Number.isInteger(v.every) || v.every < 1)) throw new Error(`stadiumConfig: ${where} "vomitories.every" must be a whole number of at least 1`);
    if (v.width !== undefined && !(v.width >= 0.9 && v.width <= 6)) throw new Error(`stadiumConfig: ${where} "vomitories.width" must be from 0.9 to 6 m`);
  };
  for (const t of cfg.tiers) checkVomitories(t.vomitories, t.rows, `tier ${t.id}`);
  for (const [side, stand] of Object.entries(cfg.stands ?? {})) {
    for (const t of stand?.tiers ?? []) checkVomitories(t.vomitories, t.rows ?? cfg.tiers.find((c) => c.id === t.id)?.rows ?? 0, `stand ${side}, tier ${t.id}`);
  }
  for (const t of cfg.tiers) {
    if (t.seatNumbers?.continueFrom) throw new Error(`stadiumConfig: tier ${t.id} "seatNumbers.continueFrom" belongs on a stand's tier, not in "tiers"`);
  }
  for (const [side, stand] of Object.entries(cfg.stands ?? {})) for (const t of stand?.tiers ?? []) checkFirst(t.seatNumbers, `stand ${side}, tier ${t.id}`);
  for (const [side, stand] of Object.entries(cfg.stands ?? {})) {
    for (const t of stand?.tiers ?? []) {
      const where = `stand ${side}, tier ${t.id}`;
      if (t.blocks) {
        if (t.blocks.length === 0) throw new Error(`stadiumConfig: ${where} has an empty "blocks" list; leave it out to number the sections`);
        if (t.sections !== undefined && t.sections !== t.blocks.length) {
          throw new Error(`stadiumConfig: ${where} has ${t.blocks.length} blocks but "sections: ${t.sections}"; drop "sections"`);
        }
        for (const b of t.blocks) {
          if (!/^[^\s-]+$/.test(b)) throw new Error(`stadiumConfig: ${where} block "${b}" must be one word with no hyphens`);
        }
      }
      if (t.bands) {
        if (t.blocks || t.sections !== undefined) throw new Error(`stadiumConfig: ${where} has "bands"; drop "blocks" and "sections"`);
        if (t.bands.length === 0) throw new Error(`stadiumConfig: ${where} has an empty "bands" list`);
        const rows = t.rows ?? cfg.tiers.find((c) => c.id === t.id)?.rows ?? 0;
        let sum = 0;
        t.bands.forEach((b, i) => {
          if (!Number.isInteger(b.rows) || b.rows < 1) throw new Error(`stadiumConfig: ${where}, band ${i + 1} needs a whole number of rows`);
          if (!b.blocks?.length) throw new Error(`stadiumConfig: ${where}, band ${i + 1} needs at least one block`);
          for (const name of b.blocks) {
            if (!/^[^\s-]+$/.test(name)) throw new Error(`stadiumConfig: ${where} block "${name}" must be one word with no hyphens`);
          }
          checkRowLabels(b.rowLabels, b.rows, `${where}, band ${i + 1}`);
          sum += b.rows;
        });
        if (sum !== rows) throw new Error(`stadiumConfig: ${where} has bands of ${sum} rows in all, but the tier has ${rows}`);
      }
      if (t.rowLabels !== undefined) {
        const base = cfg.tiers.find((c) => c.id === t.id);
        checkRowLabels(t.rowLabels, t.rows ?? base?.rows ?? 0, where);
      }
    }
    const list = stand?.tiers?.map((t) => t.id) ?? [];
    list.forEach((id, i) => {
      if (i > 0 && id <= list[i - 1]) {
        throw new Error(`stadiumConfig: stand ${side} lists tiers ${list.join(', ')}; list each tier once, front to back (rising ids)`);
      }
    });
  }
}

function checkRowLabels(labels: RowLabels | undefined, rows: number, where: string): void {
  if (!Array.isArray(labels)) return;
  if (labels.length < rows) throw new Error(`stadiumConfig: ${where} has ${rows} rows but only ${labels.length} "rowLabels"`);
  if (new Set(labels).size !== labels.length) throw new Error(`stadiumConfig: ${where} repeats a row label in "rowLabels"`);
}

/**
 * Renumbers the seats of one tier in one stand (its sections given left to right). Seats stay
 * in left-to-right order in the data; only their numbers change. No rule = 1, 2, 3... per block.
 */
function numberSeats(secs: Section[], rule: SeatNumbering | undefined): void {
  if (!rule || secs.length === 0) return;
  const first = rule.first ?? 1;
  const fromRight = rule.from === 'right';
  const groups = (k: number) => ((rule.across ?? 'block') === 'stand' ? [secs.flatMap((s) => s.rows[k].seats)] : secs.map((s) => s.rows[k].seats));
  for (let k = 0; k < secs[0].rows.length; k++) {
    for (const seats of groups(k)) seats.forEach((t, i) => (t[0] = first + (fromRight ? seats.length - 1 - i : i)));
  }
}

/**
 * Seat numbers that carry on from a neighbouring stand (SeatNumbering.continueFrom): adds the
 * highest number in the matching row of that stand to every seat. Stands are done in order, so
 * a chain (Milburn -> corner -> Leazes) keeps running on.
 */
function continueSeatNumbers(sections: Section[], stands: Array<ResolvedStand | null>, pieces: Piece[]): void {
  // Bands of one stand's tier, front to back, each as its sections left to right.
  const bandsOf = (side: Side, tier: number): Section[][] => {
    const byOffset = new Map<number, Section[]>();
    for (const s of sections) {
      if (s.side !== side || s.tier !== tier) continue;
      const k = s.rowOffset ?? 0;
      if (!byOffset.has(k)) byOffset.set(k, []);
      byOffset.get(k)!.push(s);
    }
    return [...byOffset.keys()].sort((a, b) => a - b).map((k) => byOffset.get(k)!);
  };
  const done = new Set<string>();
  const active = new Set<string>();
  const run = (side: Side, tier: number): void => {
    const key = `${side}/${tier}`;
    if (done.has(key)) return;
    if (active.has(key)) throw new Error(`stadiumConfig: stand ${side}, tier ${tier} "seatNumbers.continueFrom" goes round in a circle`);
    active.add(key);
    const pi = pieces.findIndex((p) => p.side === side);
    const rule = stands[pi]?.tiers.find((t) => t.id === tier)?.seatNumbers;
    const from = rule?.continueFrom;
    if (from) {
      const where = `stand ${side}, tier ${tier}`;
      if (rule.first !== undefined) throw new Error(`stadiumConfig: ${where} has "seatNumbers.first" and "continueFrom"; drop "first"`);
      if (from === side) throw new Error(`stadiumConfig: ${where} "seatNumbers.continueFrom" names its own stand`);
      const source = bandsOf(from, tier);
      if (source.length === 0) throw new Error(`stadiumConfig: ${where} "seatNumbers.continueFrom: ${from}", but stand ${from} has no tier ${tier}`);
      run(from, tier);
      const mine = bandsOf(side, tier);
      for (let b = 1; b <= Math.min(mine.length, source.length); b++) {
        const target = mine[mine.length - b];
        const src = source[source.length - b];
        const srcRows = src[0].rows.length;
        for (let k = 0; k < target[0].rows.length; k++) {
          const sk = Math.min(k, srcRows - 1);
          let offset = 0;
          for (const s of src) for (const t of s.rows[sk].seats) offset = Math.max(offset, t[0]);
          for (const s of target) for (const t of s.rows[k].seats) t[0] += offset;
        }
      }
    }
    active.delete(key);
    done.add(key);
  };
  stands.forEach((st, pi) => st?.tiers.forEach((t) => t.seatNumbers?.continueFrom && run(pieces[pi].side, t.id)));
}

/** Clear height needed between the back row's tread and an overhanging tier's underside. */
const MIN_HEADROOM = 2.4;

/** An overhanging tier must leave headroom over the rows beneath and some of the tier open. */
function checkOverhangs(tiers: TierLayout[], side: string): void {
  for (const o of standOverhangs(tiers)) {
    const below = tiers[o.below];
    const upper = tiers[o.below + 1];
    if (o.innerD <= below.frontD) {
      throw new Error(`stadiumConfig: stand ${side}, tier ${upper.id} overhangs all of tier ${below.id}; make its "setback" less negative`);
    }
    // Every row under the overhang, measured at the back of its tread (where the underside is
    // highest above it only if the rows rise faster than the underside does).
    let clear = Infinity;
    const rows = Math.round((below.backD - below.frontD) / below.rowDepth);
    for (let k = 0; k < rows; k++) {
      const back = below.frontD + (k + 1) * below.rowDepth;
      if (back <= o.innerD) continue;
      const y = below.rowY?.[k] ?? below.frontY + k * below.rise;
      clear = Math.min(clear, overhangY(o, back) - y, overhangY(o, back - below.rowDepth) - y);
    }
    if (clear < MIN_HEADROOM) {
      throw new Error(
        `stadiumConfig: stand ${side}, tier ${upper.id} hangs over tier ${below.id} with only ${clear.toFixed(1)} m ` +
          `above the rows beneath it (needs ${MIN_HEADROOM} m); raise its "lift" by ${(MIN_HEADROOM - clear + 0.05).toFixed(1)} m or more`,
      );
    }
  }
}

/** Label of row k (0 = front), or undefined when rows are plain numbers. */
export function rowLabel(labels: RowLabels | undefined, k: number): string | undefined {
  if (Array.isArray(labels)) return labels[k];
  if (labels !== 'letters') return undefined;
  // A..Z, then AA, BB, ... ZZ, then AAA...
  return String.fromCharCode(65 + (k % 26)).repeat(Math.floor(k / 26) + 1);
}

/** Pure function: same config in, same seats (and seat IDs) out. */
/**
 * Big screens on the front of a stand's roof, a little back from its edge, or on the back wall of
 * a stand without one. Default: the middle of each end stand that exists.
 */
function scoreboards(cfg: StadiumConfig, shell: ShellSpec, pieces: Piece[]): ScoreboardSpec[] {
  const list: ScoreboardConfig[] =
    cfg.details?.scoreboards ??
    (['E', 'W'] as const).filter((s) => shell.stands[PIECE_SIDES.indexOf(s)]).map((stand) => ({ stand }));
  return list.map((b, i) => {
    const where = `details.scoreboards[${i}]`;
    const pi = PIECE_SIDES.indexOf(b.stand);
    const stand = pi >= 0 ? shell.stands[pi] : null;
    if (!stand) throw new Error(`stadiumConfig: ${where} is on "${b.stand}", where there is no stand`);
    const at = b.at ?? 0.5;
    const width = b.width ?? 14;
    const height = b.height ?? 6;
    if (!(at >= 0 && at <= 1)) throw new Error(`stadiumConfig: ${where} "at" must be between 0 and 1`);
    if (!(width > 0 && height > 0)) throw new Error(`stadiumConfig: ${where} needs a positive width and height`);
    const roof = stand.roof;
    const top = stand.tiers[stand.tiers.length - 1];
    let d: number;
    let y: number;
    if (roof) {
      d = Math.min(roof.innerD + 1.5, (roof.innerD + roof.outerD) / 2);
      const t = (roof.outerD - d) / (roof.outerD - roof.innerD);
      y = roof.outerY + t * (roof.innerY - roof.outerY) + roof.thickness;
    } else {
      d = top.backD + 0.4;
      y = top.topY + 3;
    }
    const p = pointOnPiece(pieces[pi], shell.shape, d, at);
    return { x: round(p.x, 3), y: round(y, 3), z: round(p.z, 3), yaw: round(Math.atan2(-p.nx, -p.nz), 4), width, height };
  });
}

/**
 * The two team dugouts, either side of the halfway line, backing onto the advertising boards
 * (4 m from the touchline) or the stand's front wall if that is closer. None when there isn't
 * room for a 1.2 m deep shelter at least 1.2 m clear of the touchline.
 */
function dugouts(cfg: StadiumConfig, shell: ShellSpec, pieces: Piece[]): DugoutSpec[] {
  const side = cfg.details?.dugouts === undefined ? 'N' : cfg.details.dugouts;
  if (side === null) return [];
  if (side !== 'N' && side !== 'S') throw new Error(`stadiumConfig: "details.dugouts" must be 'N', 'S' or null`);
  const sign = side === 'N' ? -1 : 1;
  const touch = (sign * cfg.pitch.width) / 2;
  const wall = pointOnPiece(pieces[PIECE_SIDES.indexOf(side)], shell.shape, -WALL_THICKNESS, 0.5);
  const back = Math.min(4, Math.abs(wall.z - touch) - 0.3);
  const depth = Math.min(2.2, back - 1.2);
  if (depth < 1.2) return [];
  const z = round(touch + sign * (back - depth / 2), 3);
  const yaw = side === 'N' ? 0 : round(Math.PI, 4);
  return [-8, 8].map((x) => ({ x, y: 0, z, yaw, length: 11, depth: round(depth, 3), height: 2 }));
}

export function generateStadium(cfg: StadiumConfig): StadiumData {
  checkTiers(cfg);
  const shape = bowlShape(cfg);
  const pieces = bowlPieces(shape);
  const stands = resolveStands(cfg, pieces);
  const { seatSpacing, aisleWidth, seatInset } = cfg.bowl;

  // Stands with the same tier settings share one cross-section (and so meet without a step).
  const cache = new Map<string, Array<TierLayout & { rowY: number[] }>>();
  const layouts = stands.map((st, pi) => {
    if (!st) return null;
    const focal = sightlineFocal(cfg, pieces[pi].side);
    const key = JSON.stringify([st.tiers, focal]);
    if (!cache.has(key)) cache.set(key, tierLayouts(cfg, st.tiers, focal));
    return cache.get(key)!;
  });

  layouts.forEach((ls, pi) => ls && checkOverhangs(ls, pieces[pi].side));
  // Gaps through the seats (players' tunnel, tunnel mouths): their seats are left out below.
  const openings = planOpenings(cfg, stands, layouts, pieces, shape);

  // Tier by tier, then round the bowl: section numbers run on within a tier and skip
  // pieces that do not have that tier, and sections that have a block name.
  const sections: Section[] = [];
  for (const tier of cfg.tiers) {
    let sectionNumber = tier.firstSection;
    pieces.forEach((piece, pi) => {
      const st = stands[pi];
      const ti = st ? st.tiers.findIndex((t) => t.id === tier.id) : -1;
      if (!st || ti < 0) return;
      const t = st.tiers[ti];
      const layout = layouts[pi]![ti];
      const square = piece.kind === 'arc' && !!piece.square;
      const holes = openings.filter((o) => o.side === piece.side && o.tier === tier.id);
      let rowStart = 0;
      // Bands of blocks front to back; a tier that isn't split is one band.
      for (const band of st.bands[ti]) {
        const { count, blocks: names } = band;
        const firstSection = sections.length;
        // A square corner is two straight legs; sections never wrap round the turn, so the
        // aisle between the legs' blocks runs up the diagonal. The first leg takes the odd one.
        // A lone block covers both legs, with an aisle up the diagonal through it.
        const legs = square && count > 1 ? [Math.ceil(count / 2), Math.floor(count / 2)] : [count];
        const legCount = square ? 2 : 1;
        for (let s = 0; s < count; s++) {
          // Slices this section covers: [leg, index within the leg, slices in that leg].
          const leg = s < legs[0] ? 0 : 1;
          const parts: Array<[number, number, number]> =
            square && count === 1 ? [[0, 0, 1], [1, 0, 1]] : [[leg, s - (leg ? legs[0] : 0), legs[leg]]];
          const rows: Row[] = [];
          for (let k = 0; k < band.rows; k++) {
            const row = rowStart + k;
            const d = layout.frontD + row * t.rowDepth + seatInset;
            const y = layout.rowY[row];
            const total = pieceLength(piece, shape, d);
            const legLength = total / legCount;
            // Stretches of this row (distance along it) that an opening takes, seats' own width included.
            const cuts = holes
              .filter((o) => row >= o.rows[0] && row < o.rows[1])
              .map((o) => [o.t * total, openingHalf(o) + seatSpacing / 2] as const);
            const seats: SeatTuple[] = [];
            for (const [pl, inLeg, perLeg] of parts) {
              const slice = legLength / perLeg;
              const n = Math.max(1, Math.floor((slice - aisleWidth) / seatSpacing));
              // Centre the block in its slice; whatever is left over widens the aisles.
              const first = pl * legLength + inLeg * slice + (slice - (n - 1) * seatSpacing) / 2;
              for (let i = 0; i < n; i++) {
                const at = first + i * seatSpacing;
                if (cuts.some(([c, half]) => Math.abs(at - c) < half)) continue;
                const p = pointOnPiece(piece, shape, d, at / total);
                const yaw = Math.atan2(-p.nx, -p.nz);
                seats.push([seats.length + 1, round(p.x, 2), round(y, 2), round(p.z, 2), round(yaw, 4)]);
              }
            }
            const label = rowLabel(band.rowLabels ?? t.rowLabels, k);
            rows.push(label === undefined ? { n: k + 1, seats } : { n: k + 1, label, seats });
          }
          sections.push({
            id: names ? names[s] : String(sectionNumber++),
            tier: tier.id,
            zone: piece.zone,
            side: piece.side,
            ...(st.name ? { stand: st.name } : {}),
            rowDepth: t.rowDepth,
            ...(rowStart ? { rowOffset: rowStart } : {}),
            rows,
          });
        }
        numberSeats(sections.slice(firstSection), t.seatNumbers);
        rowStart += band.rows;
      }
    });
  }

  continueSeatNumbers(sections, stands, pieces);

  const seen = new Map<string, TierConfig['id']>();
  for (const sec of sections) {
    const other = seen.get(sec.id);
    if (other !== undefined) {
      throw new Error(
        `stadiumConfig: section ${sec.id} is used twice (tiers ${other} and ${sec.tier}); ` +
          `rename a block, or move a tier's "firstSection" so the numbers no longer overlap`,
      );
    }
    seen.set(sec.id, sec.tier);
  }

  for (const [id, seats] of Object.entries(cfg.ticketSeats ?? {})) {
    const sec = sections.find((s) => s.id === id);
    if (!sec) throw new Error(`stadiumConfig: "ticketSeats" names section ${id}, which doesn't exist`);
    if (!Number.isInteger(seats.from) || !Number.isInteger(seats.to) || seats.from < 1 || seats.to <= seats.from) {
      throw new Error(`stadiumConfig: "ticketSeats" for section ${id} needs whole numbers with "from" below "to"`);
    }
    sec.ticketSeats = { ...seats };
  }

  const shell: ShellSpec = {
    shape,
    stands: pieces.map((piece, pi): StandShell | null => {
      const st = stands[pi];
      const ls = layouts[pi];
      if (!st || !ls) return null;
      const top = ls[ls.length - 1];
      return {
        side: piece.side,
        tiers: ls.map((l) => ({
          ...l,
          frontD: round(l.frontD, 3),
          frontY: round(l.frontY, 3),
          backD: round(l.backD, 3),
          topY: round(l.topY, 3),
          rise: round(l.rise, 4),
          rowY: l.rowY.map((y) => round(y, 2)),
        })),
        outerD: round(top.backD + st.shellDepth, 3),
        roof: roofSpec(st.roof, st.shellDepth, top),
        // Written only when it differs from the default, so plain stadiums keep their old JSON.
        ...(st.facade !== 'concrete' ? { facade: st.facade } : {}),
      };
    }),
    ...(cfg.exterior?.apron !== undefined ? { apron: cfg.exterior.apron } : {}),
  };
  const boards = scoreboards(cfg, shell, pieces);
  const benches = dugouts(cfg, shell, pieces);
  if (boards.length) shell.scoreboards = boards;
  if (benches.length) shell.dugouts = benches;
  if (openings.length) shell.openings = openings;
  const around = cfg.exterior?.surroundings ? clearOfStadium(cfg.exterior.surroundings, shell) : [];
  if (around.length) shell.surroundings = around;

  const crowd = cfg.crowd ? checkCrowd(cfg.crowd, sections) : undefined;

  return {
    version: 2,
    name: cfg.name,
    tiers: [...cfg.tiers].sort((a, b) => a.id - b.id).map((t) => ({ id: t.id, name: t.name })),
    pitch: { length: cfg.pitch.length, width: cfg.pitch.width },
    seat: { spacing: seatSpacing, inset: seatInset, aisle: aisleWidth, eyeHeight: cfg.eyeHeight },
    shell,
    sections,
    ...(crowd ? { crowd } : {}),
  };
}

const KIT = /^#[0-9a-f]{6}(\/#[0-9a-f]{6})?$/i;

/** Checks the crowd colours against the generated sections and returns a clean copy. */
function checkCrowd(c: CrowdColours, sections: Section[]): CrowdColours {
  const kits = (list: unknown, key: string) => {
    if (!Array.isArray(list) || list.length === 0 || !list.every((k) => typeof k === 'string' && KIT.test(k))) {
      throw new Error(`stadiumConfig: "crowd.${key}" must be a list of colours like '#c8102e', or '#111111/#f2f2f2' for stripes`);
    }
    return [...list] as string[];
  };
  const out: CrowdColours = { home: kits(c.home, 'home') };
  if (c.away !== undefined) out.away = kits(c.away, 'away');
  if (c.awaySections !== undefined) {
    if (!out.away) throw new Error('stadiumConfig: "crowd.awaySections" needs "crowd.away" colours');
    const ids = new Set(sections.map((s) => s.id));
    const missing = c.awaySections.filter((id) => !ids.has(id));
    if (missing.length) throw new Error(`stadiumConfig: "crowd.awaySections" names sections that don't exist: ${missing.join(', ')}`);
    out.awaySections = [...c.awaySections];
  }
  return out;
}
