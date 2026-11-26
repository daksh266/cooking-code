import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bookingAt, findTable, isTableFree } from '../js/features/booking/rules/tables.js';
import { TABLES, booking } from './fixtures.mjs';

const FRIDAY = '2026-12-04';
const find = (bookings, overrides = {}) =>
  findTable({ tables: TABLES, bookings, date: FRIDAY, start: '18:00', durationMinutes: 90, partySize: 2, ...overrides });

test('a table with no bookings is free', () => {
  assert.equal(isTableFree([], 'A', FRIDAY, '18:00', 90), true);
});

test('a table is not free when a booking overlaps', () => {
  const bookings = [booking({ tableId: 'A', start: '18:00' })];
  assert.equal(isTableFree(bookings, 'A', FRIDAY, '19:00', 90), false);
  assert.equal(isTableFree(bookings, 'A', FRIDAY, '17:00', 90), false);
});

test('a table is free right after a booking ends and right before one starts', () => {
  const bookings = [booking({ tableId: 'A', start: '18:00' })]; // 18:00-19:30
  assert.equal(isTableFree(bookings, 'A', FRIDAY, '19:30', 90), true);
  assert.equal(isTableFree(bookings, 'A', FRIDAY, '16:30', 90), true);
});

test('bookings for other tables or other dates do not matter', () => {
  const bookings = [booking({ tableId: 'B' }), booking({ tableId: 'A', date: '2026-12-05' })];
  assert.equal(isTableFree(bookings, 'A', FRIDAY, '18:00', 90), true);
});

test('findTable gives the smallest table that seats the party', () => {
  assert.equal(find([], { partySize: 2 }).id, 'A');
  assert.equal(find([], { partySize: 3 }).id, 'B');
  assert.equal(find([], { partySize: 5 }).id, 'D');
});

test('findTable takes tables of the same size in the order they are listed', () => {
  assert.equal(find([booking({ tableId: 'A' })], { partySize: 3 }).id, 'B');
  assert.equal(find([booking({ tableId: 'B' })], { partySize: 3 }).id, 'C');
});

test('findTable moves up to a bigger table when the small ones are taken', () => {
  const bookings = [booking({ tableId: 'A' })];
  assert.equal(find(bookings, { partySize: 2 }).id, 'B');
});

test('findTable gives null when no table fits', () => {
  assert.equal(find([], { partySize: 9 }), null);
  const bookings = ['A', 'B', 'C', 'D'].map((tableId) => booking({ id: tableId, tableId }));
  assert.equal(find(bookings), null);
});

test('bookingAt gives the booking that is using a table at a moment', () => {
  const bookings = [booking({ tableId: 'A', start: '18:00' })]; // 18:00 to 19:30
  assert.equal(bookingAt(bookings, 'A', FRIDAY, '18:00').id, 'b1'); // the start counts
  assert.equal(bookingAt(bookings, 'A', FRIDAY, '19:29').id, 'b1');
  assert.equal(bookingAt(bookings, 'A', FRIDAY, '19:30'), null); // the end does not
  assert.equal(bookingAt(bookings, 'A', FRIDAY, '17:59'), null);
  assert.equal(bookingAt(bookings, 'B', FRIDAY, '18:30'), null); // another table
  assert.equal(bookingAt(bookings, 'A', '2026-12-05', '18:30'), null); // another date
});
