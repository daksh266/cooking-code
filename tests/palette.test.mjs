import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { guestLook, PALETTE, SHIRTS, toCss } from '../js/shared/palette.js';

const tokens = readFileSync(new URL('../css/tokens.css', import.meta.url), 'utf8');
const kebab = (name) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

test('every 3D colour has the same value in css/tokens.css', () => {
  for (const [name, color] of Object.entries(PALETTE)) {
    const match = tokens.match(new RegExp(`--${kebab(name)}:\\s*(#[0-9a-f]{6})`, 'i'));
    assert.ok(match, `css/tokens.css has no --${kebab(name)}`);
    assert.equal(match[1].toLowerCase(), toCss(color), `--${kebab(name)} differs from PALETTE.${name}`);
  }
});

test('toCss writes a colour as a six digit hex code', () => {
  assert.equal(toCss(0x3f8a72), '#3f8a72');
  assert.equal(toCss(0x00000f), '#00000f');
});

test('guests take the shirts in order and wrap round', () => {
  assert.equal(guestLook(0).shirt, SHIRTS[0]);
  assert.equal(guestLook(2).shirt, SHIRTS[2]);
  assert.equal(guestLook(SHIRTS.length).shirt, SHIRTS[0]);
});
