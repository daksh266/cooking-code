import assert from 'node:assert/strict';
import { test } from 'node:test';
import { escapeXml, fitName, ticketCardSvg, timeRange } from '../js/features/ticketcard/card.js';
import { booking, TABLES } from './fixtures.mjs';

const TABLE_B = TABLES.find((table) => table.id === 'B'); // seats 4
const card = (overrides = {}, options = {}) =>
  ticketCardSvg({ booking: booking({ ref: 'CC-4F7K', tableId: 'B', ...overrides }), table: TABLE_B, ...options });

test('the ticket shows the name, date, time, guests, table, and reference', () => {
  const svg = card({ name: 'Priya Sharma', date: '2026-12-04', start: '19:00', partySize: 3 });
  for (const text of ['Priya Sharma', 'Fri 4 Dec 2026', '19:00 – 20:30', '3 guests', 'Table B', 'CC-4F7K']) {
    assert.ok(svg.includes(text), `the ticket should say "${text}"`);
  }
});

test('a name with special characters cannot break the picture', () => {
  const svg = card({ name: 'Tom & Jerry <script>' });
  assert.ok(svg.includes('Tom &#38; Jerry &#60;script&#62;'));
  assert.ok(!svg.includes('<script>'));
});

test('escapeXml writes out every character that means something in SVG', () => {
  assert.equal(escapeXml(`a&b<c>d"e'f`), 'a&#38;b&#60;c&#62;d&#34;e&#39;f');
});

test('there is one dot for each seat, filled in for each guest', () => {
  const svg = card({ partySize: 3 });
  const dots = svg.match(/<circle[^>]*stroke-width="3"\/>/g);
  assert.equal(dots.length, TABLE_B.seats);
  assert.equal(dots.filter((dot) => !dot.includes('fill="none"')).length, 3);
});

test('the site fonts are put inside the picture when they are given', () => {
  assert.ok(!card().includes('@font-face'));
  const svg = card({}, { fonts: { fraunces: 'data:font/woff2;base64,AAA', nunito: 'data:font/woff2;base64,BBB' } });
  assert.ok(svg.includes("url(data:font/woff2;base64,AAA) format('woff2')"));
  assert.ok(svg.includes("url(data:font/woff2;base64,BBB) format('woff2')"));
});

test('a short name is shown at full size', () => {
  assert.deepEqual(fitName('Sam'), { text: 'Sam', size: 78 });
});

test('a longer name gets smaller so it still fits', () => {
  const { text, size } = fitName('Alexandria Montgomery-Smith');
  assert.equal(text, 'Alexandria Montgomery-Smith');
  assert.ok(size < 78 && size >= 40);
});

test('a very long name is cut short with an ellipsis', () => {
  const { text, size } = fitName('A'.repeat(80));
  assert.equal(size, 40);
  assert.ok(text.endsWith('…'));
  assert.ok(text.length < 40);
});

test('timeRange gives the start and end of the booking', () => {
  assert.equal(timeRange('19:00', 90), '19:00 – 20:30');
  assert.equal(timeRange('21:30', 90), '21:30 – 23:00');
});
