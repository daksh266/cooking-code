import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, dayOf, isValidDate, isValidTime, toMinutes, toTime } from '../js/features/booking/rules/time.js';

test('isValidDate accepts real dates and rejects the rest', () => {
  assert.equal(isValidDate('2026-12-04'), true);
  assert.equal(isValidDate('2028-02-29'), true); // a leap year
  assert.equal(isValidDate('2026-02-29'), false);
  assert.equal(isValidDate('2026-02-30'), false);
  assert.equal(isValidDate('2026-13-01'), false);
  assert.equal(isValidDate('04/12/2026'), false);
  assert.equal(isValidDate(''), false);
  assert.equal(isValidDate(undefined), false);
});

test('isValidTime accepts 24-hour times only', () => {
  assert.equal(isValidTime('00:00'), true);
  assert.equal(isValidTime('18:30'), true);
  assert.equal(isValidTime('23:59'), true);
  assert.equal(isValidTime('24:00'), false);
  assert.equal(isValidTime('18:60'), false);
  assert.equal(isValidTime('6:30'), false);
  assert.equal(isValidTime('6:30 PM'), false);
  assert.equal(isValidTime(null), false);
});

test('toMinutes and toTime turn a time into minutes and back', () => {
  assert.equal(toMinutes('00:00'), 0);
  assert.equal(toMinutes('18:30'), 1110);
  assert.equal(toTime(0), '00:00');
  assert.equal(toTime(1110), '18:30');
  assert.equal(toTime(toMinutes('09:05')), '09:05');
});

test('dayOf gives the day of the week for a date', () => {
  assert.equal(dayOf('2026-12-04'), 'fri');
  assert.equal(dayOf('2026-12-06'), 'sun');
  assert.equal(dayOf('2026-12-07'), 'mon');
});

test('addDays moves a date forward or back, across months and years', () => {
  assert.equal(addDays('2026-12-04', 1), '2026-12-05');
  assert.equal(addDays('2026-12-04', -1), '2026-12-03');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29'); // a leap year
  assert.equal(addDays('2026-12-04', 0), '2026-12-04');
});
