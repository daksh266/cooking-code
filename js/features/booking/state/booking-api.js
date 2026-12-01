import { makeBooking, validateBooking } from '../rules/booking.js';
import { addMissingReferences, makeReference } from '../rules/reference.js';
import { availableSlots, slotTimes } from '../rules/slots.js';
import { createBookingStore, createReferenceLog } from './booking-store.js';

// Everything the screens need, in one place. The screens call these functions and never touch
// storage or the data files themselves, so the data could move to a real server later without
// changing any screen.
//   storage     the browser's localStorage (or a stand-in in tests)
//   loadTables  an async function that gives the list of tables
//   loadHours   an async function that gives the opening hours
//   now         a function that gives the current { date, time }
//   makeId      a function that gives a new, unique booking id
//   random      a function that gives a number from 0 up to 1, for the booking references
export function createBookingApi({ storage, loadTables, loadHours, now, makeId, random = Math.random }) {
  const store = createBookingStore(storage);
  const references = createReferenceLog(storage);

  // The saved bookings. Any made before bookings had references get one now, and are saved again.
  // Every reference is also kept in the log, so it is never handed out again, even after a cancel.
  function loadBookings() {
    const saved = store.load();
    const bookings = addMissingReferences(saved, random, references.load());
    if (bookings !== saved) store.save(bookings);
    references.add(bookings.map((booking) => booking.ref));
    return bookings;
  }

  async function context() {
    const [tables, hours] = await Promise.all([loadTables(), loadHours()]);
    return { tables, hours, bookings: loadBookings(), now: now() };
  }

  return {
    listTables: loadTables,
    getHours: loadHours,

    // The bookings for one date, earliest first.
    async listBookings(date) {
      return loadBookings()
        .filter((booking) => booking.date === date)
        .sort((a, b) => a.start.localeCompare(b.start));
    },

    // Every start time on a date that fits the opening hours, free or not.
    async slotTimes({ date }) {
      const { hours, now: moment } = await context();
      return slotTimes({ hours, date, now: moment });
    },

    // The start times where a party of this size could be seated on a date.
    async availableSlots({ date, partySize }) {
      return availableSlots({ ...(await context()), date, partySize });
    },

    // Returns { ok: true, booking } or { ok: false, errors }.
    async createBooking(input) {
      const ctx = await context();
      const result = validateBooking(input, ctx);
      if (!result.ok) return result;
      const ref = makeReference(references.load(), random);
      const booking = { ...makeBooking(input, ctx, makeId()), ref };
      store.save([...ctx.bookings, booking]);
      references.add([ref]);
      return { ok: true, booking };
    },

    // Removes a booking. Returns true if there was one with that id.
    async cancelBooking(id) {
      const bookings = loadBookings();
      const remaining = bookings.filter((booking) => booking.id !== id);
      if (remaining.length === bookings.length) return false;
      store.save(remaining);
      return true;
    },
  };
}
