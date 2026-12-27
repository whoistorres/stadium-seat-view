import type { SeatRef, Stadium } from './loadData';

/** What a fan types from their ticket. */
export interface TicketInput {
  section: string;
  row: string;
  seat: string;
}

export type TicketMatch =
  | {
      ok: true;
      ref: SeatRef;
      /**
       * 'exact': the model has this very seat. 'placed': the model numbers the block differently,
       * so the seat is placed by the block's real numbers. 'nearest': the number is missing and
       * the block's real numbers aren't known, so this is only the nearest number in the row.
       */
      how: 'exact' | 'placed' | 'nearest';
      /** What is shown and how far to trust it. */
      note: string;
      /** The same in a few words, to show over the view. */
      short: string;
    }
  | { ok: false; message: string };

/** Upper case, with spaces, hyphens, dots and slashes dropped: "lwc-L7 e" -> "LWCL7E". */
const normalise = (text: string) => text.toUpperCase().replace(/[\s\-./]+/g, '');

/** How many candidates to name when a section is ambiguous. */
const MAX_NAMED = 6;

function findSection(stadium: Stadium, input: string): { index: number } | { message: string } {
  const wanted = normalise(input);
  if (!wanted) return { message: 'Enter the section (block) from your ticket.' };
  const ids = stadium.sections.map((s) => normalise(s.id));
  const exact = ids.indexOf(wanted);
  if (exact >= 0) return { index: exact };
  // Ticket sites and fans often leave off the stand prefix ("L7E" for "LWCL7E").
  // Within one stand keep the shortest prefix, so "L7E" means MSL7E rather than MSLL7E.
  const all = ids.flatMap((id, i) => (id.endsWith(wanted) ? [i] : []));
  const shortest = new Map<string, number>();
  for (const i of all) {
    const side = stadium.sections[i].side;
    shortest.set(side, Math.min(shortest.get(side) ?? Infinity, ids[i].length));
  }
  const ends = all.filter((i) => ids[i].length === shortest.get(stadium.sections[i].side));
  if (ends.length === 1) return { index: ends[0] };
  if (ends.length > 1) {
    const names = ends.slice(0, MAX_NAMED).map((i) => stadium.sections[i].id);
    const more = ends.length > MAX_NAMED ? ` and ${ends.length - MAX_NAMED} more` : '';
    return { message: `"${input.trim()}" could be ${names.join(', ')}${more}. Add the stand prefix.` };
  }
  return { message: `No section "${input.trim()}" in this stadium.` };
}

/** Row labels of a section as a short range for messages, e.g. "A–Y". */
function rowRange(stadium: Stadium, section: number): string {
  const rows = stadium.sections[section].rows;
  const name = (k: number) => rows[k].label ?? String(rows[k].n);
  return rows.length === 1 ? name(0) : `${name(0)}–${name(rows.length - 1)}`;
}

/**
 * The model seat for a real ticket: its section (block), row and seat number.
 *
 * Section names match without case, spaces or hyphens, and without the stand prefix when only
 * one section ends that way. Rows match their ticket label (or number).
 *
 * Seats: where the block's real numbers are known (Section.ticketSeats), the seat is placed in
 * proportion along the row, lowest real number at the model's lowest. That holds even when the
 * model happens to have a seat of the same number, since it would be in a different place.
 * Otherwise the seat with that number, or failing that the nearest number in the row. The nearest
 * number says nothing about which end of the block the real seat is at: when a whole block's
 * numbers are shifted, every ticket lands on the same end seat. The note says so.
 */
export function findTicketSeat(stadium: Stadium, input: TicketInput): TicketMatch {
  const sec = findSection(stadium, input.section);
  if ('message' in sec) return { ok: false, message: sec.message };
  const section = sec.index;
  const s = stadium.sections[section];

  const rowText = normalise(input.row);
  if (!rowText) return { ok: false, message: 'Enter the row from your ticket.' };
  let row = s.rows.findIndex((r) => normalise(r.label ?? String(r.n)) === rowText);
  if (row < 0 && /^\d+$/.test(rowText) && s.rows.every((r) => r.label === undefined)) {
    row = s.rows.findIndex((r) => r.n === Number(rowText));
  }
  if (row < 0) return { ok: false, message: `Section ${s.id} has no row ${input.row.trim()} in this model (rows ${rowRange(stadium, section)}).` };

  const seatText = input.seat.trim();
  if (!/^\d+$/.test(seatText)) return { ok: false, message: 'Enter the seat number from your ticket.' };
  const number = Number(seatText);
  const seats = s.rows[row].seats;
  if (seats.length === 0) return { ok: false, message: `Row ${input.row.trim()} of section ${s.id} has no seats in this model.` };

  const numbers = seats.map((t) => t[0]);
  const lo = Math.min(...numbers);
  const hi = Math.max(...numbers);
  const real = s.ticketSeats;
  const along = real ? Math.min(1, Math.max(0, (number - real.from) / (real.to - real.from))) : 0;
  const target = real ? lo + along * (hi - lo) : number;
  let best = 0;
  seats.forEach((t, i) => {
    if (Math.abs(t[0] - target) < Math.abs(seats[best][0] - target)) best = i;
  });
  const ref = { section, row, seat: best };
  const shown = seats[best][0];
  const rowName = s.rows[row].label ?? String(s.rows[row].n);

  if (shown === number) {
    const text = `Showing section ${s.id}, row ${rowName}, seat ${shown}.`;
    return { ok: true, ref, how: 'exact', note: text, short: text };
  }
  if (real) {
    const range = `${real.estimated ? 'roughly' : 'about'} ${real.from}–${real.to}${real.estimated ? ' (an estimate)' : ''}`;
    if (number < real.from || number > real.to) {
      return {
        ok: true,
        ref,
        how: 'placed',
        note: `Real seats in ${s.id} run ${range}, so seat ${number} looks out of range: check the ticket. Showing the end of the row nearest to it, seat ${shown} in this model.`,
        short: `Seat ${number} looks out of range for ${s.id}: showing the end of the row`,
      };
    }
    return {
      ok: true,
      ref,
      how: 'placed',
      note: `Real seats in ${s.id} run ${range}. Seat ${number} is about here in the row, which this model numbers seat ${shown}.`,
      short: `Seat ${number} is about here: this model numbers it ${shown}`,
    };
  }
  return {
    ok: true,
    ref,
    how: 'nearest',
    note:
      `This model numbers row ${rowName} of ${s.id} ${lo}–${hi}, so it has no seat ${number}. Showing seat ${shown}, the nearest number. ` +
      'Your real seat is in this block and row, but could be further along it.',
    short: `No seat ${number} in this model: showing seat ${shown}, the nearest number in row ${rowName}`,
  };
}
