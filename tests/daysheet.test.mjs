import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bookingPhase, busyness, openStatus, tableStatus, timelineBars, timelineHours, timelinePosition } from '../js/features/daysheet/daysheet.js';
import { booking, HOURS, TABLES } from './fixtures.mjs';

const EVENING = { opens: 17 * 60, closes: 22 * 60 }; // 17:00 to 22:00, five hours
const FRIDAY = '2026-12-04'; // open 12:00 to 23:00
const MONDAY = '2026-12-07'; // closed

test('a booking bar starts and spans the right share of the evening', () => {
  const [bar] = timelineBars([booking({ start: '18:00', durationMinutes: 90 })], EVENING);
  assert.equal(bar.left, 20);
  assert.equal(bar.width, 30);
});

test('a booking that runs past closing is cut off at the edge', () => {
  const [bar] = timelineBars([booking({ start: '21:00', durationMinutes: 120 })], EVENING);
  assert.equal(bar.left, 80);
  assert.equal(bar.width, 20);
});

test('the timeline has a mark for every full hour', () => {
  assert.deepEqual(timelineHours(EVENING).map((mark) => mark.time), ['17:00', '18:00', '19:00', '20:00', '21:00', '22:00']);
  assert.equal(timelineHours(EVENING)[5].left, 100);
  assert.deepEqual(timelineHours({ opens: 17 * 60 + 30, closes: 19 * 60 }).map((mark) => mark.time), ['18:00', '19:00']);
});

test('a time is placed on the timeline, or left off when outside the hours', () => {
  assert.equal(timelinePosition(EVENING, '19:30'), 50);
  assert.equal(timelinePosition(EVENING, '16:59'), null);
  assert.equal(timelinePosition(EVENING, '22:01'), null);
});

test('a booking is upcoming, happening now, or done', () => {
  const dinner = booking({ date: FRIDAY, start: '18:00', durationMinutes: 90 });
  assert.equal(bookingPhase(dinner, { date: FRIDAY, time: '17:59' }), 'upcoming');
  assert.equal(bookingPhase(dinner, { date: FRIDAY, time: '18:00' }), 'now');
  assert.equal(bookingPhase(dinner, { date: FRIDAY, time: '19:29' }), 'now');
  assert.equal(bookingPhase(dinner, { date: FRIDAY, time: '19:30' }), 'done');
  assert.equal(bookingPhase(dinner, { date: '2026-12-03', time: '23:00' }), 'upcoming');
  assert.equal(bookingPhase(dinner, { date: '2026-12-05', time: '09:00' }), 'done');
});

test('every table is closed when the restaurant is', () => {
  const status = (date, time) => tableStatus({ hours: HOURS, bookings: [], tableId: 'A', date, time }).state;
  assert.equal(status(MONDAY, '19:00'), 'closed');
  assert.equal(status(FRIDAY, '11:59'), 'closed');
  assert.equal(status(FRIDAY, '23:00'), 'closed');
  assert.equal(status(FRIDAY, '12:00'), 'free');
});

test('a booked table says who is there and until when', () => {
  const sam = booking({ date: FRIDAY, start: '18:00', tableId: 'A' });
  const status = tableStatus({ hours: HOURS, bookings: [sam], tableId: 'A', date: FRIDAY, time: '18:45' });
  assert.equal(status.state, 'booked');
  assert.equal(status.booking, sam);
  assert.equal(status.until, '19:30');
});

test('a free table says when its next booking starts', () => {
  const bookings = [
    booking({ id: 'late', date: FRIDAY, start: '21:00', tableId: 'A' }),
    booking({ id: 'soon', date: FRIDAY, start: '19:30', tableId: 'A' }),
    booking({ id: 'other', date: FRIDAY, start: '18:30', tableId: 'B' }),
  ];
  assert.deepEqual(tableStatus({ hours: HOURS, bookings, tableId: 'A', date: FRIDAY, time: '18:00' }), { state: 'free', freeUntil: '19:30' });
  assert.deepEqual(tableStatus({ hours: HOURS, bookings, tableId: 'A', date: FRIDAY, time: '22:40' }), { state: 'free', freeUntil: null });
});

test('the restaurant says when it is open, and when it opens next if not', () => {
  assert.deepEqual(openStatus(HOURS, { date: FRIDAY, time: '19:00' }), { open: true, closes: '23:00' });
  assert.deepEqual(openStatus(HOURS, { date: FRIDAY, time: '09:00' }), { open: false, next: { date: FRIDAY, opens: '12:00' } });
  // Sunday night after closing: Monday is closed, so the next opening is Tuesday evening.
  assert.deepEqual(openStatus(HOURS, { date: '2026-12-06', time: '21:30' }), { open: false, next: { date: '2026-12-08', opens: '17:00' } });
  assert.deepEqual(openStatus({ ...HOURS, days: {} }, { date: FRIDAY, time: '12:00' }), { open: false, next: null });
});

test('busyness counts the booked tables in every slot of the day', () => {
  const bookings = [
    booking({ id: 'one', date: '2026-12-01', start: '18:00', tableId: 'A' }),
    booking({ id: 'two', date: '2026-12-01', start: '19:00', tableId: 'B' }),
  ];
  const day = busyness({ hours: HOURS, tables: TABLES, bookings, date: '2026-12-01' }); // open 17:00 to 22:00
  assert.deepEqual(day.map((slot) => slot.time), ['17:00', '17:30', '18:00', '18:30', '19:00', '19:30', '20:00', '20:30', '21:00', '21:30']);
  assert.deepEqual(day.map((slot) => slot.booked), [0, 0, 1, 1, 2, 1, 1, 0, 0, 0]);
  assert.equal(day[4].free, TABLES.length - 2);
  assert.deepEqual(busyness({ hours: HOURS, tables: TABLES, bookings, date: '2026-12-07' }), []);
});
