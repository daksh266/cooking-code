import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addMissingReferences, makeReference, REFERENCE_PATTERN } from '../js/features/booking/rules/reference.js';

// A stand-in for Math.random that gives these numbers in turn, then starts again.
function sequence(...numbers) {
  let index = 0;
  return () => numbers[index++ % numbers.length];
}

test('a reference looks like CC- and four letters or numbers', () => {
  assert.match(makeReference([]), REFERENCE_PATTERN);
  assert.equal(makeReference([], () => 0), 'CC-2222');
});

test('a reference never uses letters that look alike', () => {
  for (let count = 0; count < 500; count++) {
    assert.doesNotMatch(makeReference([]).slice(3), /[01OIL]/);
  }
});

test('a reference is never one that is already taken', () => {
  // The first try gives CC-2222, which is taken, so it tries again.
  const random = sequence(0, 0, 0, 0, 0.99, 0.99, 0.99, 0.99);
  assert.equal(makeReference(['CC-2222'], random), 'CC-ZZZZ');
});

test('a broken random number source stops with an error instead of looping for ever', () => {
  assert.throws(() => makeReference(['CC-2222'], () => 0), /free booking reference/);
});

test('bookings that already have references are left as they are', () => {
  const bookings = [{ id: 'a', ref: 'CC-AAAA' }];
  assert.equal(addMissingReferences(bookings), bookings);
});

test('older bookings without a reference are each given a different one', () => {
  const bookings = [{ id: 'a', ref: 'CC-2222' }, { id: 'b' }, { id: 'c' }];
  const fixed = addMissingReferences(bookings);
  assert.equal(fixed[0].ref, 'CC-2222');
  assert.match(fixed[1].ref, REFERENCE_PATTERN);
  assert.match(fixed[2].ref, REFERENCE_PATTERN);
  assert.equal(new Set(fixed.map((booking) => booking.ref)).size, 3);
  assert.equal(bookings[1].ref, undefined, 'the original list is not changed');
});
