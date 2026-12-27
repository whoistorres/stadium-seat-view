import type { SeatRef, Stadium } from '../data/loadData';
import type { Tickets } from '../data/tickets';
import type { TierId } from '../data/types';
import type { Actions } from '../state/actions';
import { sameSeat, type AppState, type AppStore } from '../state/store';
import { mountLegend } from './legend';
import { escapeHtml, rowName, sectionArea, seatNumbers, standLabel, tierLabel } from './labels';
import { describeView, viewNotes } from '../data/viewNotes';
import { findTicketSeat } from '../data/ticketLookup';

/** Screens where the panel folds away to give the view room; same as in styles.css. */
const SMALL_SCREEN = '(max-width: 820px), (max-height: 500px) and (min-width: 560px) and (orientation: landscape)';

const option = (value: string, label: string, disabled = false) => {
  const o = document.createElement('option');
  o.value = value;
  o.textContent = label;
  o.disabled = disabled;
  return o;
};

/** Dropdown seat finder, selected seat card, chosen seat and price legend. Mirrors 3D selection both ways. */
export function mountPanel(root: HTMLElement, stadium: Stadium, tickets: Tickets, store: AppStore, actions: Actions): void {
  root.innerHTML = `
    <button type="button" class="sheet-toggle" id="sheet-toggle" aria-expanded="true" aria-controls="panel-body">
      <span id="sheet-summary">Seats &amp; prices</span><span class="sheet-chevron" aria-hidden="true">▾</span>
    </button>
    <div class="panel-body" id="panel-body">
    <section class="card" aria-labelledby="ticket-h">
      <h2 id="ticket-h">Your ticket</h2>
      <form id="ticket-form" class="ticket-form" novalidate>
        <div class="ticket-fields">
          <div class="field">
            <label for="ticket-section">Section</label>
            <input id="ticket-section" name="section" list="ticket-sections" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" />
            <datalist id="ticket-sections"></datalist>
          </div>
          <div class="field">
            <label for="ticket-row">Row</label>
            <input id="ticket-row" name="row" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" />
          </div>
          <div class="field">
            <label for="ticket-seat">Seat</label>
            <input id="ticket-seat" name="seat" inputmode="numeric" autocomplete="off" />
          </div>
        </div>
        <button type="submit" class="btn btn-primary">Show my view</button>
      </form>
      <p id="ticket-msg" class="ticket-msg" aria-live="polite"></p>
    </section>

    <section class="card" aria-labelledby="find-h">
      <h2 id="find-h">Find a seat</h2>
      <div class="field">
        <label for="pick-section">Section</label>
        <select id="pick-section"></select>
      </div>
      <div class="field-row">
        <div class="field">
          <label for="pick-row">Row</label>
          <select id="pick-row" disabled></select>
        </div>
        <div class="field">
          <label for="pick-seat">Seat</label>
          <select id="pick-seat" disabled></select>
        </div>
      </div>
    </section>

    <section class="card" aria-labelledby="seat-h">
      <h2 id="seat-h">Previewing</h2>
      <div id="seat-card" aria-live="polite"></div>
    </section>

    <section class="card card-chosen" id="chosen" aria-labelledby="chosen-h" hidden>
      <h2 id="chosen-h">Your seat</h2>
      <div id="chosen-body"></div>
    </section>

    <section class="card" id="legend" aria-labelledby="price-h"></section>

    <section class="card" aria-labelledby="venue-h">
      <h2 id="venue-h">${escapeHtml(stadium.data.name)}</h2>
      <dl>
        <div class="stat-row"><dt>Sections</dt><dd>${stadium.sections.length}</dd></div>
        <div class="stat-row"><dt>Seats</dt><dd>${stadium.totalSeats.toLocaleString('en')}</dd></div>
        <div class="stat-row"><dt>Pitch</dt><dd>${stadium.data.pitch.length} × ${stadium.data.pitch.width} m</dd></div>
      </dl>
    </section>

    <details class="card help">
      <summary>Controls</summary>
      <ul>
        <li><b>Rotate:</b> drag · <b>Zoom:</b> scroll or pinch · <b>Pan:</b> right-drag or two-finger drag</li>
        <li>Click a section to zoom in, then click a seat to see its view.</li>
        <li><kbd>Esc</kbd> back to overview</li>
        <li><kbd>←</kbd> <kbd>→</kbd> next free seat · <kbd>↑</kbd> <kbd>↓</kbd> row behind / in front</li>
        <li>Seat view: drag or <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> to look, <kbd>R</kbd> recentre, scroll, pinch or <kbd>+</kbd>/<kbd>−</kbd> for field of view</li>
      </ul>
    </details>
    </div>`;

  // Mobile bottom sheet: collapse to give the 3D view the screen.
  const toggle = root.querySelector<HTMLButtonElement>('#sheet-toggle')!;
  const summary = root.querySelector<HTMLElement>('#sheet-summary')!;
  const setOpen = (open: boolean) => {
    toggle.setAttribute('aria-expanded', String(open));
    root.classList.toggle('is-collapsed', !open);
  };
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  // The seat a ticket lookup flew to, and the number on the ticket when the model has no such seat.
  let ticket: { ref: SeatRef; asked?: number } | null = null;
  store.subscribe((s, p) => {
    if (s.selectedSeat !== p.selectedSeat || s.mode !== p.mode) {
      const ref = s.selectedSeat;
      const asked = ref && ticket?.asked !== undefined && sameSeat(ref, ticket.ref) ? ` (ticket: seat ${ticket.asked})` : '';
      summary.textContent = ref
        ? (({ section, row, seat }) => `Sec ${section} · Row ${row} · Seat ${seat}${asked}`)(seatNumbers(stadium, ref)) +
          ` · ${tickets.format(tickets.price(ref))}${tickets.isSold(ref) ? ' · sold' : ''}`
        : 'Seats & prices';
    }
    // Entering a seat view on a phone: get the sheet out of the way.
    if (s.mode === 'seat' && p.mode !== 'seat' && matchMedia(SMALL_SCREEN).matches) setOpen(false);
  });

  mountLegend(root.querySelector<HTMLElement>('#legend')!, tickets, store);

  const secSel = root.querySelector<HTMLSelectElement>('#pick-section')!;
  const rowSel = root.querySelector<HTMLSelectElement>('#pick-row')!;
  const seatSel = root.querySelector<HTMLSelectElement>('#pick-seat')!;
  const card = root.querySelector<HTMLElement>('#seat-card')!;
  const chosen = root.querySelector<HTMLElement>('#chosen')!;
  const chosenBody = root.querySelector<HTMLElement>('#chosen-body')!;

  const filters = () => store.get().filters;

  // Real ticket -> model seat. The note stays while that seat is shown and clears when another is.
  const ticketForm = root.querySelector<HTMLFormElement>('#ticket-form')!;
  const ticketMsg = root.querySelector<HTMLElement>('#ticket-msg')!;
  const ticketField = (name: string) => ticketForm.querySelector<HTMLInputElement>(`[name="${name}"]`)!;
  root.querySelector('#ticket-sections')!.replaceChildren(...stadium.sections.map((s) => option(s.id, standLabel(s))));
  const showTicketMsg = (text: string, error = false) => {
    ticketMsg.textContent = text;
    ticketMsg.classList.toggle('is-error', error);
  };
  ticketForm.addEventListener('submit', (e) => {
    e.preventDefault();
    // Put a phone's keyboard away, so it doesn't cover the view.
    if (matchMedia('(pointer: coarse)').matches) (document.activeElement as HTMLElement | null)?.blur();
    const found = findTicketSeat(stadium, { section: ticketField('section').value, row: ticketField('row').value, seat: ticketField('seat').value });
    if (!found.ok) {
      ticket = null;
      showTicketMsg(found.message, true);
      return;
    }
    const exact = found.how === 'exact';
    ticket = { ref: found.ref, asked: exact ? undefined : Number(ticketField('seat').value.trim()) };
    showTicketMsg(found.note);
    actions.viewSeat(found.ref);
    // On a phone the panel folds away for the seat view, so say it over the view as well.
    if (!exact) store.set({ notice: { text: found.short, at: performance.now(), tone: 'info', ms: 6000 } });
  });
  store.subscribe((s, p) => {
    if (s.selectedSeat !== p.selectedSeat && ticket && !sameSeat(s.selectedSeat, ticket.ref)) {
      ticket = null;
      showTicketMsg('');
    }
  });

  const fillSections = () => {
    const keep = secSel.value;
    secSel.replaceChildren(option('', 'Overview (no section)'));
    // One group per tier, front tier first, whatever order the sections come in.
    const groups = new Map<TierId, HTMLOptGroupElement>();
    for (const tier of stadium.tierIds) {
      const g = document.createElement('optgroup');
      g.label = tierLabel(stadium, tier);
      groups.set(tier, g);
      secSel.append(g);
    }
    stadium.sections.forEach((s, i) => {
      const g = groups.get(s.tier)!;
      const c = tickets.category(i);
      const free = tickets.available(i);
      const inFilters = tickets.availableIn(i, filters());
      const note = free === 0 ? 'sold out' : inFilters ? `${inFilters} free` : 'outside filters';
      g.append(option(String(i), `${s.id} · ${c.id} ${tickets.formatRange(tickets.sectionRange[i])} · ${standLabel(s, ' ')} (${note})`));
    });
    secSel.value = keep;
  };

  let rowsFor = -1;
  const fillRows = (si: number) => {
    rowsFor = si;
    const hadFocus = document.activeElement === rowSel || document.activeElement === seatSel;
    rowSel.replaceChildren(option('', 'Row…'));
    seatSel.replaceChildren(option('', 'Seat…'));
    seatSel.disabled = true;
    rowSel.disabled = si < 0;
    // Disabling the focused control would drop keyboard focus to <body>; keep the user in the panel.
    if (hadFocus && rowSel.disabled) secSel.focus({ preventScroll: true });
    if (si < 0) return;
    stadium.sections[si].rows.forEach((r, ri) => {
      const free = tickets.available(si, ri);
      rowSel.append(option(String(ri), `Row ${rowName(r)} (${free} free)`));
    });
  };
  const fillSeats = (si: number, ri: number) => {
    const keep = seatSel.value;
    seatSel.replaceChildren(option('', 'Seat…'));
    seatSel.disabled = ri < 0;
    if (ri < 0) return;
    const f = filters();
    stadium.sections[si].rows[ri].seats.forEach((t, ki) => {
      const ref = { section: si, row: ri, seat: ki };
      const sold = tickets.isSold(ref);
      const ok = !sold && tickets.matches(ref, f);
      const price = tickets.format(tickets.price(ref));
      seatSel.append(option(String(ki), `Seat ${t[0]} · ${price}${sold ? ' · sold' : ok ? '' : ' · filtered'}`, !ok));
    });
    seatSel.value = keep;
  };

  secSel.addEventListener('change', () => {
    if (secSel.value === '') actions.overview();
    else actions.focusSection(Number(secSel.value));
  });
  rowSel.addEventListener('change', () => fillSeats(rowsFor, rowSel.value === '' ? -1 : Number(rowSel.value)));
  seatSel.addEventListener('change', () => {
    if (seatSel.value === '' || rowSel.value === '') return;
    actions.viewSeat({ section: rowsFor, row: Number(rowSel.value), seat: Number(seatSel.value) });
  });

  root.addEventListener('click', (e) => {
    const btn = (e.target as Element).closest<HTMLButtonElement>('[data-action]');
    if (!btn) return;
    const s = store.get();
    switch (btn.dataset.action) {
      case 'view':
        if (s.selectedSeat) actions.viewSeat(s.selectedSeat);
        break;
      case 'view-chosen':
        if (s.chosenSeat) actions.viewSeat(s.chosenSeat);
        break;
      case 'choose':
        if (s.selectedSeat && !tickets.isSold(s.selectedSeat)) store.set({ chosenSeat: s.selectedSeat });
        break;
      case 'clear-chosen':
        store.set({ chosenSeat: null });
        break;
    }
  });

  const seatFacts = (ref: SeatRef) => {
    const n = seatNumbers(stadium, ref);
    const sec = stadium.sections[ref.section];
    const c = tickets.category(ref.section);
    const sold = tickets.isSold(ref);
    return `
      <dl>
        <div class="stat-row"><dt>Section</dt><dd>${escapeHtml(n.section)}</dd></div>
        <div class="stat-row"><dt>Row</dt><dd>${escapeHtml(n.row)}</dd></div>
        <div class="stat-row"><dt>Seat</dt><dd>${n.seat}</dd></div>
        <div class="stat-row"><dt>Area</dt><dd>${escapeHtml(sectionArea(stadium, sec))}</dd></div>
        ${describeView(viewNotes(stadium, ref))
          .map(([label, text]) => `<div class="stat-row"><dt>${label}</dt><dd>${escapeHtml(text)}</dd></div>`)
          .join('')}
        <div class="stat-row"><dt>Category</dt><dd><span class="swatch swatch-sm pat-${c.pattern}" style="--c:${c.color}" aria-hidden="true">${c.id}</span> ${c.id} · ${escapeHtml(c.label)}</dd></div>
        <div class="stat-row"><dt>Price</dt><dd class="price">${tickets.format(tickets.price(ref))}</dd></div>
        <div class="stat-row"><dt>Status</dt><dd class="${sold ? 'status-sold' : 'status-free'}">${sold ? '✕ Sold' : '✓ Available'}</dd></div>
        <div class="stat-row"><dt>Seat ID</dt><dd><code>${escapeHtml(stadium.id(ref))}</code></dd></div>
      </dl>`;
  };

  const renderCard = (s: AppState) => {
    const ref = s.selectedSeat;
    if (!ref) {
      card.innerHTML = `<p class="muted">No seat yet. Click a section, then a seat, or use the menus above.</p>`;
      return;
    }
    const sold = tickets.isSold(ref);
    const isChosen = sameSeat(ref, s.chosenSeat);
    const view = s.mode === 'seat' ? '' : '<button type="button" class="btn" data-action="view">View from this seat</button>';
    const choose = sold
      ? '<button type="button" class="btn" disabled>Sold, not available</button>'
      : isChosen
        ? '<button type="button" class="btn btn-primary" disabled>✓ Selected</button>'
        : '<button type="button" class="btn btn-primary" data-action="choose">Select seat</button>';
    card.innerHTML = `${seatFacts(ref)}<div class="card-actions">${view}${choose}</div>`;
  };

  const renderChosen = (s: AppState) => {
    const ref = s.chosenSeat;
    chosen.hidden = !ref;
    if (!ref) return;
    const n = seatNumbers(stadium, ref);
    chosenBody.innerHTML = `
      <p class="chosen-line">Section <b>${escapeHtml(n.section)}</b> · Row <b>${escapeHtml(n.row)}</b> · Seat <b>${n.seat}</b>
        <span class="price">${tickets.format(tickets.price(ref))}</span></p>
      <p class="muted"><code>${escapeHtml(stadium.id(ref))}</code> is held in this session. No payment is taken in this preview.</p>
      <div class="card-actions">
        <button type="button" class="btn" data-action="view-chosen">View</button>
        <button type="button" class="btn" data-action="clear-chosen">Remove</button>
      </div>`;
  };

  const sync = (s: AppState, prev?: AppState) => {
    if (!prev || s.filters !== prev.filters) {
      fillSections();
      if (rowsFor >= 0 && rowSel.value !== '') fillSeats(rowsFor, Number(rowSel.value));
    }
    const si = s.focusedSection ?? -1;
    secSel.value = si < 0 ? '' : String(si);
    if (si !== rowsFor) fillRows(si);
    if (s.selectedSeat !== prev?.selectedSeat || s.focusedSection !== prev?.focusedSection) {
      const ref = s.selectedSeat;
      if (ref && ref.section === rowsFor) {
        rowSel.value = String(ref.row);
        fillSeats(ref.section, ref.row);
        seatSel.value = String(ref.seat);
      }
    }
    if (s.selectedSeat !== prev?.selectedSeat || s.mode !== prev?.mode || s.chosenSeat !== prev?.chosenSeat) renderCard(s);
    if (s.chosenSeat !== prev?.chosenSeat) renderChosen(s);
  };
  store.subscribe((s, p) => {
    if (
      s.focusedSection !== p.focusedSection ||
      s.selectedSeat !== p.selectedSeat ||
      s.mode !== p.mode ||
      s.chosenSeat !== p.chosenSeat ||
      s.filters !== p.filters
    ) {
      sync(s, p);
    }
  });
  sync(store.get());
}
