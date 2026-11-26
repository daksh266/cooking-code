import assert from 'node:assert/strict';
import { test } from 'node:test';
import { overlaps } from '../js/features/booking/rules/overlap.js';

test('ranges that share some time overlap', () => {
  assert.equal(overlaps(1080, 1170, 1110, 1200), true); // 18:00-19:30 and 18:30-20:00
  assert.equal(overlaps(1080, 1170, 1080, 1170), true); // exactly the same
  assert.equal(overlaps(1080, 1260, 1110, 1140), true); // one inside the other
});

test('ranges that are apart do not overlap', () => {
  assert.equal(overlaps(1080, 1170, 1200, 1290), false); // 18:00-19:30 and 20:00-21:30
});

test('a booking that ends when the next one starts does not overlap it', () => {
  assert.equal(overlaps(1080, 1170, 1170, 1260), false); // 18:00-19:30 then 19:30-21:00
  assert.equal(overlaps(1170, 1260, 1080, 1170), false); // and the other way round
});
