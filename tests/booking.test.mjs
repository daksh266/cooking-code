import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeBooking, validateBooking } from '../js/features/booking/rules/booking.js';
import { EARLY, HOURS, TABLES, booking } from './fixtures.mjs';

const request = (overrides = {}) => ({ name: 'Sam', partySize: 2, date: '2026-12-04', start: '18:00', ...overrides });
const validate = (input, bookings = [], now = EARLY) =>
  validateBooking(input, { hours: HOURS, tables: TABLES, bookings, now });
const fieldsOf = (result) => result.errors.map((error) => error.field);

test('a good request is accepted', () => {
  assert.deepEqual(validate(request()), { ok: true });
});

test('a name is required', () => {
  assert.deepEqual(fieldsOf(validate(request({ name: '   ' }))), ['name']);
  assert.deepEqual(fieldsOf(validate(request({ name: undefined }))), ['name']);
});

test('the party size must be a whole number of 1 or more', () => {
  for (const partySize of [0, -2, 2.5, '4', undefined]) {
    assert.deepEqual(fieldsOf(validate(request({ partySize }))), ['partySize'], String(partySize));
  }
});

test('a party bigger than the biggest table is turned away with the limit', () => {
  const result = validate(request({ partySize: 9 }));
  assert.deepEqual(fieldsOf(result), ['partySize']);
  assert.match(result.errors[0].message, /up to 8/);
});

test('a missing or impossible date or time is reported', () => {
  assert.deepEqual(fieldsOf(validate(request({ date: '' }))), ['date']);
  assert.deepEqual(fieldsOf(validate(request({ date: '2026-02-30' }))), ['date']);
  assert.deepEqual(fieldsOf(validate(request({ start: '25:00' }))), ['start']);
  assert.deepEqual(fieldsOf(validate(request({ date: '', start: '' }))), ['date', 'start']);
});

test('a day that has already passed is turned away', () => {
  const result = validate(request({ date: '2026-12-04' }), [], { date: '2026-12-05', time: '09:00' });
  assert.deepEqual(fieldsOf(result), ['start']);
  assert.match(result.errors[0].message, /passed/);
});

test('a time earlier today is turned away, but the current minute is allowed', () => {
  const now = { date: '2026-12-04', time: '18:00' };
  assert.equal(validate(request({ start: '17:30' }), [], now).ok, false);
  assert.equal(validate(request({ start: '18:00' }), [], now).ok, true);
});

test('a closed day is turned away', () => {
  const result = validate(request({ date: '2026-12-07' })); // a Monday
  assert.deepEqual(fieldsOf(result), ['date']);
  assert.match(result.errors[0].message, /closed/);
});

test('a time outside opening hours is turned away', () => {
  assert.equal(validate(request({ date: '2026-12-01', start: '16:00' })).ok, false); // before opening
  assert.equal(validate(request({ date: '2026-12-01', start: '21:00' })).ok, false); // ends after closing
  assert.equal(validate(request({ date: '2026-12-01', start: '20:30' })).ok, true); // ends at closing
});

test('a request is turned away when no table is free', () => {
  const full = TABLES.map((table) => booking({ id: table.id, tableId: table.id }));
  const result = validate(request(), full);
  assert.deepEqual(fieldsOf(result), ['start']);
  assert.match(result.errors[0].message, /No table is free/);
});

test('a request is accepted when the only booking ends at the moment it starts', () => {
  const full = TABLES.map((table) => booking({ id: table.id, tableId: table.id, start: '16:30' })); // to 18:00
  assert.equal(validate(request({ start: '18:00' }), full).ok, true);
});

test('makeBooking picks the table and keeps the length from the opening hours', () => {
  const made = makeBooking(request({ name: '  Sam  ', partySize: 3 }), { hours: HOURS, tables: TABLES, bookings: [] }, 'id-1');
  assert.deepEqual(made, {
    id: 'id-1',
    name: 'Sam',
    partySize: 3,
    tableId: 'B',
    date: '2026-12-04',
    start: '18:00',
    durationMinutes: 90,
  });
});
