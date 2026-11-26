import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBookingApi } from '../js/features/booking/state/booking-api.js';
import { EARLY, HOURS, TABLES } from './fixtures.mjs';

// A stand-in for the browser's storage.
function fakeStorage(initial = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = String(value);
    },
  };
}

function makeApi(storage = fakeStorage()) {
  let count = 0;
  const api = createBookingApi({
    storage,
    loadTables: async () => TABLES,
    loadHours: async () => HOURS,
    now: () => EARLY,
    makeId: () => `id-${++count}`,
  });
  return { api, storage };
}

const request = (overrides = {}) => ({ name: 'Sam', partySize: 2, date: '2026-12-04', start: '18:00', ...overrides });

test('a new booking is saved and can be listed', async () => {
  const { api } = makeApi();
  const result = await api.createBooking(request());
  assert.equal(result.ok, true);
  assert.equal(result.booking.id, 'id-1');
  assert.equal((await api.listBookings('2026-12-04')).length, 1);
});

test('bookings are kept in the storage, so they survive a refresh', async () => {
  const first = makeApi();
  await first.api.createBooking(request());
  const second = makeApi(first.storage);
  assert.equal((await second.api.listBookings('2026-12-04')).length, 1);
});

test('a bad request is not saved and reports the errors', async () => {
  const { api } = makeApi();
  const result = await api.createBooking(request({ name: '' }));
  assert.equal(result.ok, false);
  assert.equal(result.errors[0].field, 'name');
  assert.deepEqual(await api.listBookings('2026-12-04'), []);
});

test('listBookings gives one date at a time, earliest first', async () => {
  const { api } = makeApi();
  await api.createBooking(request({ start: '20:00' }));
  await api.createBooking(request({ start: '18:00' }));
  await api.createBooking(request({ date: '2026-12-05' }));
  const list = await api.listBookings('2026-12-04');
  assert.deepEqual(list.map((b) => b.start), ['18:00', '20:00']);
});

test('the same table cannot be booked twice at the same time', async () => {
  const { api } = makeApi();
  for (let i = 0; i < 4; i++) await api.createBooking(request({ partySize: 8 })); // only one table seats 8
  const list = await api.listBookings('2026-12-04');
  assert.equal(list.length, 1);
});

test('availableSlots leaves out a time once it is taken', async () => {
  const { api } = makeApi();
  const before = await api.availableSlots({ date: '2026-12-04', partySize: 8 });
  assert.equal(before.includes('18:00'), true);
  await api.createBooking(request({ partySize: 8 }));
  const after = await api.availableSlots({ date: '2026-12-04', partySize: 8 });
  assert.equal(after.includes('18:00'), false);
});

test('cancelBooking removes a booking and says whether it found one', async () => {
  const { api } = makeApi();
  const { booking } = await api.createBooking(request());
  assert.equal(await api.cancelBooking(booking.id), true);
  assert.equal(await api.cancelBooking(booking.id), false);
  assert.deepEqual(await api.listBookings('2026-12-04'), []);
});

test('damaged saved text is ignored instead of breaking the app', async () => {
  const { api } = makeApi(fakeStorage({ 'cooking-code-bookings': '{not json' }));
  assert.deepEqual(await api.listBookings('2026-12-04'), []);
  assert.equal((await api.createBooking(request())).ok, true);
});
