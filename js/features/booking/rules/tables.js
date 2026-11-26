import { overlaps } from './overlap.js';
import { toMinutes } from './time.js';

// True if no booking on that date is using the table at that time.
export function isTableFree(bookings, tableId, date, start, durationMinutes) {
  const startMinutes = toMinutes(start);
  const endMinutes = startMinutes + durationMinutes;
  return !bookings.some(
    (booking) =>
      booking.tableId === tableId &&
      booking.date === date &&
      overlaps(
        startMinutes,
        endMinutes,
        toMinutes(booking.start),
        toMinutes(booking.start) + booking.durationMinutes,
      ),
  );
}

// The smallest free table that seats the party, so big tables stay free for big parties.
// Tables of the same size are taken in the order they are listed. Null if nothing fits.
export function findTable({ tables, bookings, date, start, durationMinutes, partySize }) {
  const candidates = tables
    .filter((table) => table.seats >= partySize)
    .filter((table) => isTableFree(bookings, table.id, date, start, durationMinutes));
  if (candidates.length === 0) return null;
  return candidates.reduce((best, table) => (table.seats < best.seats ? table : best));
}

// The booking that is using a table at a moment, or null if the table is free then. A booking uses
// its table from its start time up to, but not including, its end time.
export function bookingAt(bookings, tableId, date, time) {
  const minutes = toMinutes(time);
  return (
    bookings.find(
      (booking) =>
        booking.tableId === tableId &&
        booking.date === date &&
        toMinutes(booking.start) <= minutes &&
        minutes < toMinutes(booking.start) + booking.durationMinutes,
    ) ?? null
  );
}
