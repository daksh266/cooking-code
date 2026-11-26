import assert from 'node:assert/strict';
import { test } from 'node:test';
import { availableSlots, slotTimes } from '../js/features/booking/rules/slots.js';
import { EARLY, HOURS, TABLES, booking } from './fixtures.mjs';

const TUESDAY = '2026-12-01'; // open 17:00-22:00, so the last start is 20:30
const slots = (overrides = {}) =>
  availableSlots({ hours: HOURS, tables: TABLES, bookings: [], date: TUESDAY, partySize: 2, now: EARLY, ...overrides });

test('lists every slot from opening to the last start that ends by closing time', () => {
  assert.deepEqual(slots(), ['17:00', '17:30', '18:00', '18:30', '19:00', '19:30', '20:00', '20:30']);
});

test('gives no slots on a closed day', () => {
  assert.deepEqual(slots({ date: '2026-12-07' }), []);
});

test('gives no slots for a date in the past', () => {
  assert.deepEqual(slots({ now: { date: '2026-12-02', time: '09:00' } }), []);
});

test('on today, leaves out times that have already passed', () => {
  const now = { date: TUESDAY, time: '18:10' };
  assert.deepEqual(slots({ now }), ['18:30', '19:00', '19:30', '20:00', '20:30']);
});

test('on today, a slot that starts at exactly the current time is still offered', () => {
  const now = { date: TUESDAY, time: '18:00' };
  assert.equal(slots({ now })[0], '18:00');
});

test('leaves out times when every big enough table is taken', () => {
  // Only table D seats 8, and it is busy from 18:00 to 19:30.
  const bookings = [booking({ tableId: 'D', date: TUESDAY, start: '18:00' })];
  const result = slots({ bookings, partySize: 8 });
  assert.equal(result.includes('18:00'), false);
  assert.equal(result.includes('19:00'), false);
  assert.equal(result.includes('19:30'), true); // free again the moment the booking ends
  assert.equal(result.includes('16:30'), false); // before opening, never offered
  assert.equal(result.includes('17:00'), false); // would run into the 18:00 booking
});

test('gives no slots for a party bigger than the biggest table', () => {
  assert.deepEqual(slots({ partySize: 9 }), []);
});

test('slotTimes lists every start that fits the hours, even when every table is taken', () => {
  const full = TABLES.map((table, index) => booking({ id: `b${index}`, tableId: table.id, date: TUESDAY, start: '17:00', durationMinutes: 300 }));
  assert.deepEqual(slots({ bookings: full }), []);
  assert.deepEqual(slotTimes({ hours: HOURS, date: TUESDAY, now: EARLY }), ['17:00', '17:30', '18:00', '18:30', '19:00', '19:30', '20:00', '20:30']);
});

test('slotTimes leaves out times that have passed, closed days, and past dates', () => {
  assert.deepEqual(slotTimes({ hours: HOURS, date: TUESDAY, now: { date: TUESDAY, time: '19:10' } }), ['19:30', '20:00', '20:30']);
  assert.deepEqual(slotTimes({ hours: HOURS, date: '2026-12-07', now: EARLY }), []);
  assert.deepEqual(slotTimes({ hours: HOURS, date: TUESDAY, now: { date: '2026-12-02', time: '09:00' } }), []);
});
