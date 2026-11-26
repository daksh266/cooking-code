import { fitsOpeningHours, openingFor } from './hours.js';
import { findTable } from './tables.js';
import { isValidDate, isValidTime, toMinutes } from './time.js';

// Checks a booking request. Returns { ok: true } or { ok: false, errors }, where each error says
// which field is wrong and what to tell the guest. "now" is passed in as { date, time }.
export function validateBooking(input, { hours, tables, bookings, now }) {
  const errors = [];
  const add = (field, message) => errors.push({ field, message });
  const biggestTable = Math.max(...tables.map((table) => table.seats));

  if (typeof input.name !== 'string' || input.name.trim() === '') {
    add('name', 'Please enter a name for the booking.');
  }

  if (!Number.isInteger(input.partySize) || input.partySize < 1) {
    add('partySize', 'Please enter how many people are coming.');
  } else if (input.partySize > biggestTable) {
    add('partySize', `We can seat parties of up to ${biggestTable}.`);
  }

  const dateOk = isValidDate(input.date);
  const timeOk = isValidTime(input.start);
  if (!dateOk) add('date', 'Please choose a date.');
  if (!timeOk) add('start', 'Please choose a time.');

  // The checks below need a real date and time, and a party size that makes sense.
  if (errors.length > 0) return { ok: false, errors };

  const inPast =
    input.date < now.date || (input.date === now.date && toMinutes(input.start) < toMinutes(now.time));
  if (inPast) {
    add('start', 'That time has already passed.');
  } else if (!openingFor(hours, input.date)) {
    add('date', 'We are closed on that day.');
  } else if (!fitsOpeningHours(hours, input.date, input.start, hours.durationMinutes)) {
    add('start', 'That time is outside our opening hours, or too close to closing.');
  } else if (
    !findTable({
      tables,
      bookings,
      date: input.date,
      start: input.start,
      durationMinutes: hours.durationMinutes,
      partySize: input.partySize,
    })
  ) {
    add('start', 'No table is free at that time. Please try another time.');
  }

  return errors.length === 0 ? { ok: true } : { ok: false, errors };
}

// Turns a valid request into a booking, with the table chosen for the guest.
export function makeBooking(input, { hours, tables, bookings }, id) {
  const table = findTable({
    tables,
    bookings,
    date: input.date,
    start: input.start,
    durationMinutes: hours.durationMinutes,
    partySize: input.partySize,
  });
  return {
    id,
    name: input.name.trim(),
    partySize: input.partySize,
    tableId: table.id,
    date: input.date,
    start: input.start,
    durationMinutes: hours.durationMinutes,
  };
}
