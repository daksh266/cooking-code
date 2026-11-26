import { makeBooking, validateBooking } from '../rules/booking.js';
import { availableSlots, slotTimes } from '../rules/slots.js';
import { createBookingStore } from './booking-store.js';

// Everything the screens need, in one place. The screens call these functions and never touch
// storage or the data files themselves, so the data could move to a real server later without
// changing any screen.
//   storage     the browser's localStorage (or a stand-in in tests)
//   loadTables  an async function that gives the list of tables
//   loadHours   an async function that gives the opening hours
//   now         a function that gives the current { date, time }
//   makeId      a function that gives a new, unique booking id
export function createBookingApi({ storage, loadTables, loadHours, now, makeId }) {
  const store = createBookingStore(storage);

  async function context() {
    const [tables, hours] = await Promise.all([loadTables(), loadHours()]);
    return { tables, hours, bookings: store.load(), now: now() };
  }

  return {
    listTables: loadTables,
    getHours: loadHours,

    // The bookings for one date, earliest first.
    async listBookings(date) {
      return store
        .load()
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
      const booking = makeBooking(input, ctx, makeId());
      store.save([...ctx.bookings, booking]);
      return { ok: true, booking };
    },

    // Removes a booking. Returns true if there was one with that id.
    async cancelBooking(id) {
      const bookings = store.load();
      const remaining = bookings.filter((booking) => booking.id !== id);
      if (remaining.length === bookings.length) return false;
      store.save(remaining);
      return true;
    },
  };
}
