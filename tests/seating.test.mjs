import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chairStates, describeSeating, tableForParty } from '../js/features/tablepreview/seating.js';
import { TABLES } from './fixtures.mjs'; // seats 2, 4, 4, and 8

test('a party is given the smallest table that seats them', () => {
  assert.equal(tableForParty(TABLES, 1).seats, 2);
  assert.equal(tableForParty(TABLES, 2).seats, 2);
  assert.equal(tableForParty(TABLES, 3).seats, 4);
  assert.equal(tableForParty(TABLES, 5).seats, 8);
  assert.equal(tableForParty(TABLES, 8).seats, 8);
});

test('tables of the same size are taken in the order they are listed', () => {
  assert.equal(tableForParty(TABLES, 4).id, 'B');
});

test('a party bigger than every table gets no table', () => {
  assert.equal(tableForParty(TABLES, 9), null);
});

test('the first chairs are taken and the rest are spare', () => {
  assert.deepEqual(chairStates(4, 3), ['taken', 'taken', 'taken', 'spare']);
  assert.deepEqual(chairStates(2, 2), ['taken', 'taken']);
  assert.deepEqual(chairStates(8, 5).filter((state) => state === 'spare').length, 3);
});

test('describeSeating says what the table looks like', () => {
  assert.equal(describeSeating(TABLES, 4), 'A table for 4 people. Every chair is taken.');
  assert.equal(describeSeating(TABLES, 3), 'A table for 3 people. It seats 4, so one chair is spare.');
  assert.equal(describeSeating(TABLES, 5), 'A table for 5 people. It seats 8, so 3 chairs are spare.');
  assert.equal(describeSeating(TABLES, 1), 'A table for 1 person. It seats 2, so one chair is spare.');
});

test('describeSeating handles a party that is too big or not filled in', () => {
  assert.equal(describeSeating(TABLES, 9), 'We can seat parties of up to 8.');
  assert.equal(describeSeating(TABLES, 0), 'Choose how many people are coming.');
  assert.equal(describeSeating(TABLES, NaN), 'Choose how many people are coming.');
});
