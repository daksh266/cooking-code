// The front desk's view of one day: where each booking sits on the timeline, whether it is over, and
// what each table is doing at a moment. These are plain functions, with no page or 3D library
// involved, so they can be tested.
import { openingFor } from '../booking/rules/hours.js';
import { bookingAt } from '../booking/rules/tables.js';
import { addDays, toMinutes, toTime } from '../booking/rules/time.js';

const clamp = (value, low, high) => Math.min(Math.max(value, low), high);

// Where each booking sits on a timeline that runs from opening to closing, as percentages, so the page
// can draw one bar for each. "opening" is { opens, closes } in minutes, as openingFor gives it.
export function timelineBars(bookings, opening) {
  const span = opening.closes - opening.opens;
  return bookings.map((booking) => {
    const start = clamp(toMinutes(booking.start) - opening.opens, 0, span);
    const end = clamp(toMinutes(booking.start) + booking.durationMinutes - opening.opens, 0, span);
    return { booking, left: (start / span) * 100, width: ((end - start) / span) * 100 };
  });
}

// The marks along the bottom of the timeline: every full hour from opening to closing.
export function timelineHours(opening) {
  const span = opening.closes - opening.opens;
  const marks = [];
  for (let minutes = Math.ceil(opening.opens / 60) * 60; minutes <= opening.closes; minutes += 60) {
    marks.push({ time: toTime(minutes), left: ((minutes - opening.opens) / span) * 100 });
  }
  return marks;
}

// Where a time falls on the timeline as a percentage, or null if it is outside the opening hours.
export function timelinePosition(opening, time) {
  const minutes = toMinutes(time);
  if (minutes < opening.opens || minutes > opening.closes) return null;
  return ((minutes - opening.opens) / (opening.closes - opening.opens)) * 100;
}

// Whether a booking is "done", happening "now", or "upcoming", seen from "now" ({ date, time }).
export function bookingPhase(booking, now) {
  if (booking.date !== now.date) return booking.date < now.date ? 'done' : 'upcoming';
  const minutes = toMinutes(now.time);
  const start = toMinutes(booking.start);
  if (minutes < start) return 'upcoming';
  return minutes < start + booking.durationMinutes ? 'now' : 'done';
}

// What a table is doing at a moment:
//   { state: 'closed' }                       the restaurant is closed then
//   { state: 'booked', booking, until }       someone is at the table until "until"
//   { state: 'free', freeUntil }              free, until the next booking starts, or null if none
export function tableStatus({ hours, bookings, tableId, date, time }) {
  const opening = openingFor(hours, date);
  const minutes = toMinutes(time);
  if (!opening || minutes < opening.opens || minutes >= opening.closes) return { state: 'closed' };

  const booking = bookingAt(bookings, tableId, date, time);
  if (booking) return { state: 'booked', booking, until: toTime(toMinutes(booking.start) + booking.durationMinutes) };

  const next = bookings
    .filter((candidate) => candidate.tableId === tableId && candidate.date === date && toMinutes(candidate.start) > minutes)
    .sort((a, b) => toMinutes(a.start) - toMinutes(b.start))[0];
  return { state: 'free', freeUntil: next ? next.start : null };
}

// Whether the restaurant is open at "now" ({ date, time }), and if not, when it next opens:
//   { open: true, closes }          open now, until "closes"
//   { open: false, next }           closed now; next is { date, opens }, or null if it never opens
export function openStatus(hours, now) {
  const minutes = toMinutes(now.time);
  const today = openingFor(hours, now.date);
  if (today && minutes >= today.opens && minutes < today.closes) return { open: true, closes: toTime(today.closes) };

  for (let days = 0; days <= 7; days++) {
    const date = addDays(now.date, days);
    const opening = openingFor(hours, date);
    if (!opening || (days === 0 && minutes >= opening.opens)) continue;
    return { open: false, next: { date, opens: toTime(opening.opens) } };
  }
  return { open: false, next: null };
}

// How busy the restaurant is through a day: one entry for every slot from opening until the last slot
// before closing, such as { time: "19:30", booked: 2, free: 4 }. Empty on a closed day.
export function busyness({ hours, tables, bookings, date }) {
  const opening = openingFor(hours, date);
  if (!opening) return [];
  const slots = [];
  for (let minutes = opening.opens; minutes < opening.closes; minutes += hours.slotMinutes) {
    const time = toTime(minutes);
    const booked = tables.filter((table) => bookingAt(bookings, table.id, date, time)).length;
    slots.push({ time, booked, free: tables.length - booked });
  }
  return slots;
}
