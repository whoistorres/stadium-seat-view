import { describe, expect, it } from 'vitest';
import { stadiumConfigs } from '../src/config/index.ts';
import { generateStadium } from '../src/data/generateStadium.ts';
import { Stadium } from '../src/data/loadData.ts';
import { findTicketSeat, type TicketInput } from '../src/data/ticketLookup.ts';

const sjp = new Stadium(generateStadium(stadiumConfigs['st-james-park']));
const plain = new Stadium(generateStadium(stadiumConfigs.default));

const find = (stadium: Stadium, section: string, row: string, seat: string | number) =>
  findTicketSeat(stadium, { section, row, seat: String(seat) } satisfies TicketInput);

/** Section id, row label and seat number of a match, for comparing. */
const shown = (stadium: Stadium, m: ReturnType<typeof find>) => {
  if (!m.ok) throw new Error(m.message);
  const s = stadium.sections[m.ref.section];
  const r = s.rows[m.ref.row];
  return `${s.id} ${r.label ?? r.n} ${r.seats[m.ref.seat][0]}`;
};

const numbers = (id: string, row: string) =>
  sjp.sections[sjp.sectionIndex(id)].rows.find((r) => r.label === row)!.seats.map((t) => t[0]);

describe('finding a real ticket in the model', () => {
  it('finds a seat the model numbers the same', () => {
    const m = find(sjp, 'MSL7A', 'A', 1);
    expect(m.ok && m.how).toBe('exact');
    expect(shown(sjp, m)).toBe('MSL7A A 1');
  });

  it('reads section and row the way tickets and fan sites write them', () => {
    const seat = numbers('LSL4X', 'C')[3];
    const m = find(sjp, ' ls-l4x ', 'c', seat);
    expect(m.ok && m.how).toBe('exact');
    expect(shown(sjp, m)).toBe(`LSL4X C ${seat}`);
    expect(shown(sjp, find(sjp, 'MS L1D', 'cc', numbers('MSL1D', 'CC')[0]))).toBe(`MSL1D CC ${numbers('MSL1D', 'CC')[0]}`);
  });

  it('accepts a section without its stand prefix when only one section ends that way', () => {
    expect(shown(sjp, find(sjp, 'L4X', 'A', numbers('LSL4X', 'A')[0]))).toBe(`LSL4X A ${numbers('LSL4X', 'A')[0]}`);
  });

  it('names the candidates when a section without its prefix is ambiguous', () => {
    const m = find(sjp, 'L7E', 'A', 1);
    expect(m.ok).toBe(false);
    if (!m.ok) expect(m.message).toBe('"L7E" could be LWCL7E, MSL7E. Add the stand prefix.');
  });

  it('places a seat along the row where the real block is numbered differently', () => {
    // Real LS-L7M runs 532-566; the model numbers its row N 442-464.
    const row = numbers('LSL7M', 'N');
    const [lo, hi] = [Math.min(...row), Math.max(...row)];
    const seat = (n: number) => Number(shown(sjp, find(sjp, 'LS-L7M', 'N', n)).split(' ')[2]);
    expect(seat(532)).toBe(lo);
    expect(seat(566)).toBe(hi);
    expect(Math.abs(seat(549) - (lo + hi) / 2)).toBeLessThanOrEqual(1);
    const m = find(sjp, 'LS-L7M', 'N', 549);
    expect(m.ok && m.how).toBe('placed');
    if (m.ok) expect(m.note).toMatch(/532–566/);
  });

  it('puts the Level 7 fan photo tags at the same share of the row as in the real block', () => {
    // Block, row and seat from fan photo tags (docs/research/st-james-park.md), for the blocks with
    // real ranges. Left out because their numbers belong to another block: LWC-L7E L339, LS-L7H A380
    // and X73, LS-L7K B454, C450 and V546, LWC-L7B WC35. The ranges were read off these same tags,
    // so this checks the placing, not the ranges themselves.
    const tags: Record<string, string> = {
      MSL7F: 'F164', MSL7G: 'M178 P189 R174 V199 Y186', MSLL7F: 'A148 A157', MSLL7G: 'A185 A186', MSLL7H: 'D219',
      LWCL7A: 'N254', LWCL7B: 'H304 J285 W302 X275', LWCL7C: 'R329', LWCL7D: 'H353', LWCL7E: 'H375 L378 M388 N377 Q369 S384 S398 T378',
      LWCLL7C: 'A293', LWCLL7E: 'C339',
      LSL7F: 'M410 U424 Y407 Y408', LSL7H: 'F430 K449 K451 N441 P446 P450 R441 V454 W433 X450 Y438',
      LSL7J: 'G459 H470 J458 L454 M460 P474 R458 R477 U458 U467 V469 Y454', LSL7K: 'C507 G483 K492 L488 L506 T488',
      LSL7L: 'F517 G521 H521 L520 M517 P515 R533 T513 T525 T528 U519 X517',
      LSL7M: 'F551 G550 L532 L555 L560 N566 P543 R538 R557 R565 T542 U558 V554',
      LSLL7H: 'D368 D393', LSLL7J: 'C406 D424', LSLL7K: 'B436 C454', LSLL7L: 'B455 B460 C477 D460 E461',
    };
    for (const [id, list] of Object.entries(tags)) {
      const s = sjp.sections[sjp.sectionIndex(id)];
      const { from, to } = s.ticketSeats!;
      for (const tag of list.split(' ')) {
        const n = Number(tag.slice(1));
        expect(n, `${id} ${tag}`).toBeGreaterThanOrEqual(from);
        expect(n, `${id} ${tag}`).toBeLessThanOrEqual(to);
        const m = find(sjp, id, tag[0], n);
        if (!m.ok) throw new Error(`${id} ${tag}: ${m.message}`);
        // Measured on the ground, not by number: distance from the row's right-hand (low) end.
        const seats = s.rows[m.ref.row].seats;
        const dist = (a: number, b: number) => Math.hypot(seats[a][1] - seats[b][1], seats[a][3] - seats[b][3]);
        const right = seats.length - 1;
        const share = dist(m.ref.seat, right) / dist(0, right);
        expect(Math.abs(share - (n - from) / (to - from)), `${id} ${tag}`).toBeLessThan(0.06);
      }
    }
  });

  it('keeps neighbouring real blocks in order, without gaps, along each band', () => {
    const bands = [
      ['MSL7F', 'MSL7G', 'MSL7H', 'LWCL7A', 'LWCL7B', 'LWCL7C', 'LWCL7D', 'LWCL7E', 'LSL7F', 'LSL7H', 'LSL7J', 'LSL7K', 'LSL7L', 'LSL7M'],
      ['MSLL7F', 'MSLL7G', 'MSLL7H', 'LWCLL7A', 'LWCLL7B', 'LWCLL7C', 'LWCLL7D', 'LWCLL7E', 'LSLL7F', 'LSLL7H', 'LSLL7J', 'LSLL7K', 'LSLL7L', 'LSLL7M'],
      ['ESA', 'ESB', 'ESC', 'ESD', 'ESE', 'ESF'],
    ];
    for (const ids of bands) {
      const ranges = ids.map((id) => sjp.sections[sjp.sectionIndex(id)].ticketSeats!);
      // Two pairs of Leazes blocks share a number or two in the tags.
      ranges.slice(1).forEach((r, i) => expect(Math.abs(r.from - ranges[i].to - 1), ids[i + 1]).toBeLessThanOrEqual(3));
    }
  });

  it('says when a number is outside the real block, or the real numbers are an estimate', () => {
    const out = find(sjp, 'LS-L7M', 'N', 900);
    expect(shown(sjp, out)).toBe(`LSL7M N ${Math.max(...numbers('LSL7M', 'N'))}`);
    if (out.ok) expect(out.note).toMatch(/check the ticket/);
    const guess = find(sjp, 'LWC-L7D', 'H', 353);
    if (guess.ok) expect(guess.note).toMatch(/estimate/);
  });

  it('shows the nearest number, without claiming to know the place, where real numbers are unknown', () => {
    const m = find(sjp, 'LSL4X', 'A', 999);
    expect(m.ok && m.how).toBe('nearest');
    expect(shown(sjp, m)).toBe(`LSL4X A ${Math.max(...numbers('LSL4X', 'A'))}`);
    if (m.ok) expect(m.note).toMatch(/could be further along/);
  });

  it('refuses real seat numbers for a section that does not exist, or a range that runs backwards', () => {
    const base = stadiumConfigs.default;
    expect(() => generateStadium({ ...base, ticketSeats: { nope: { from: 1, to: 9 } } })).toThrow(/doesn't exist/);
    expect(() => generateStadium({ ...base, ticketSeats: { '101': { from: 9, to: 1 } } })).toThrow(/"from" below "to"/);
  });

  it('says why when the section, row or seat cannot be read', () => {
    const fails = [find(sjp, 'XYZ', 'A', 1), find(sjp, 'MSL7A', 'ZZZ', 1), find(sjp, 'MSL7A', 'A', 'twelve'), find(sjp, '', 'A', 1), find(sjp, 'MSL7A', '', 1)];
    for (const m of fails) expect(m.ok).toBe(false);
    if (!fails[1].ok) expect(fails[1].message).toMatch(/rows A–Y/);
  });

  it('works with numbered rows in a stadium without ticket labels', () => {
    const s = plain.sections[0];
    const r = s.rows[2];
    const label = r.label ?? String(r.n);
    expect(shown(plain, find(plain, s.id, label, r.seats[0][0]))).toBe(`${s.id} ${label} ${r.seats[0][0]}`);
  });
});
