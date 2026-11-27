import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHAIR_GAP, floorSize, layoutTables, tableRadius } from '../js/features/floorplan/layout.js';
import { lightingFor, mixColor, MOODS, moodFor } from '../js/features/floorplan/lighting.js';
import { TABLES } from './fixtures.mjs';

const near = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-9, `${message}: ${actual} vs ${expected}`);

test('bigger tables get a bigger radius', () => {
  assert.ok(tableRadius(8) > tableRadius(4));
  assert.ok(tableRadius(4) > tableRadius(2));
});

test('every table gets one chair for each seat', () => {
  for (const table of layoutTables(TABLES)) {
    assert.equal(table.chairs.length, table.seats, table.name);
  }
});

test('every chair sits the same distance from the edge of its table', () => {
  for (const table of layoutTables(TABLES)) {
    for (const chair of table.chairs) {
      near(Math.hypot(chair.x - table.x, chair.z - table.z), table.radius + CHAIR_GAP, table.name);
    }
  }
});

test('the tables are laid out in a grid and centred on the room', () => {
  const layout = layoutTables(TABLES, { columns: 2, spacing: 4 });
  assert.deepEqual(layout.map((table) => [table.x, table.z]), [[-2, -2], [2, -2], [-2, 2], [2, 2]]);
});

test('no two tables overlap', () => {
  const layout = layoutTables(TABLES);
  for (const a of layout) {
    for (const b of layout) {
      if (a.id === b.id) continue;
      const gap = Math.hypot(a.x - b.x, a.z - b.z) - a.radius - b.radius;
      assert.ok(gap > 2 * CHAIR_GAP, `${a.name} and ${b.name} are too close`);
    }
  }
});

test('the floor is big enough to hold every table and chair', () => {
  const layout = layoutTables(TABLES);
  const { width, depth } = floorSize(layout);
  for (const table of layout) {
    assert.ok(Math.abs(table.x) + table.radius + CHAIR_GAP < width / 2);
    assert.ok(Math.abs(table.z) + table.radius + CHAIR_GAP < depth / 2);
  }
});

test('mixColor blends two colours', () => {
  assert.equal(mixColor(0x000000, 0xffffff, 0), 0x000000);
  assert.equal(mixColor(0x000000, 0xffffff, 1), 0xffffff);
  assert.equal(mixColor(0x000000, 0xffffff, 0.5), 0x808080);
  assert.equal(mixColor(0xff0000, 0x0000ff, 0.5), 0x800080);
});

test('the room is bright at lunch and candlelit late in the evening', () => {
  assert.equal(lightingFor('12:00').candle, 0);
  assert.equal(lightingFor('21:00').candle, 1);
  assert.ok(lightingFor('12:00').ambientLevel > lightingFor('21:00').ambientLevel);
});

test('times outside the range use the nearest lighting', () => {
  assert.deepEqual(lightingFor('08:00'), lightingFor('12:00'));
  assert.deepEqual(lightingFor('23:30'), lightingFor('21:00'));
});

test('the candles glow more and more as the evening goes on', () => {
  const times = ['12:00', '14:00', '17:00', '18:30', '19:00', '20:00', '21:00'];
  const candles = times.map((time) => lightingFor(time).candle);
  for (let i = 1; i < candles.length; i++) assert.ok(candles[i] >= candles[i - 1], `${times[i]} is not brighter than ${times[i - 1]}`);
  assert.equal(candles[2], 0.3); // the keyframe at 17:00
});

test('the mood goes from daylight to candlelight through the evening', () => {
  assert.deepEqual(['12:00', '16:29', '16:30', '18:29', '18:30', '20:14', '20:15', '22:00'].map(moodFor), [
    'day', 'day', 'golden', 'golden', 'dusk', 'dusk', 'night', 'night',
  ]);
});

test('every mood has a label and an icon', () => {
  for (const time of ['12:00', '17:00', '19:00', '21:00']) {
    const mood = MOODS[moodFor(time)];
    assert.ok(mood.label && mood.icon, time);
  }
});
