import { toMinutes, toTime } from '../../features/booking/rules/time.js';
import { guestLook, toCss } from '../palette.js';
import { formatDate, formatTime, plural } from '../format.js';
import { el } from './dom.js';

const PHASE_LABELS = { now: 'At the table now', done: 'Finished' };

// One dot for every seat at the table, coloured in for each guest, in the same shirts as the 3D guests.
export function seatDots(seats, guests) {
  return el(
    'span',
    { class: 'seat-dots', 'aria-hidden': 'true' },
    ...Array.from({ length: seats }, (_, index) =>
      el('span', { class: index < guests ? 'seat-dot is-taken' : 'seat-dot', style: index < guests ? `--shirt:${toCss(guestLook(index).shirt)}` : false }),
    ),
  );
}

// A booking drawn as a reservation ticket: the time on a stub, then the name, the party, and the table.
//   phase    "upcoming", "now", or "done", which adds a label and fades finished bookings
//   heading  the tag for the name, so it fits the headings around it
//   actions  an element to put at the end, such as a Cancel button
//   showDate true to say the date too, for when the ticket is not in a list for one day
export function ticket({ booking, table, phase = 'upcoming', heading = 'h3', actions = null, showDate = false }) {
  const until = toTime(toMinutes(booking.start) + booking.durationMinutes);
  const [clock, half] = formatTime(booking.start).split(' ');
  return el(
    'article',
    { class: 'ticket', 'data-phase': phase },
    el(
      'div',
      { class: 'ticket-stub' },
      el('span', { class: 'ticket-time' }, clock, el('small', {}, ` ${half}`)),
      el('span', { class: 'ticket-until' }, `to ${formatTime(until)}`),
    ),
    el(
      'div',
      { class: 'ticket-body' },
      el(heading, { class: 'ticket-name' }, booking.name),
      el(
        'p',
        { class: 'ticket-meta' },
        showDate ? el('span', {}, formatDate(booking.date)) : null,
        seatDots(table.seats, booking.partySize),
        el('span', {}, plural(booking.partySize, 'guest')),
        el('span', { class: 'ticket-table' }, table.name),
        booking.ref ? el('span', { class: 'ticket-ref' }, el('span', { class: 'visually-hidden' }, 'Reference '), booking.ref) : null,
        PHASE_LABELS[phase] ? el('span', { class: `pill ${phase === 'now' ? '' : 'closed'}` }, PHASE_LABELS[phase]) : null,
      ),
    ),
    actions ? el('div', { class: 'ticket-actions' }, actions) : null,
  );
}
