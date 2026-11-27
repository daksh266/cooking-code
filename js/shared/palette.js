// The colours of the little dining room, as numbers for the 3D scenes. Each one has a twin in
// css/tokens.css with the same name in kebab case (oat is --oat), so the pages and the scenes match.
// tests/palette.test.mjs checks that the two files agree, so change both together.
export const PALETTE = {
  oat: 0xf6efe3, // the room in daylight
  rug: 0xead9bb, // the rug under the tables
  candle: 0xfff4dc, // candles
  leaf: 0x3f8a72, // a free table
  honey: 0xe0a03a, // chairs, and anything picked
  tomato: 0xe0603c, // a booked table
  walnut: 0x6b4a35, // table and chair legs
  oak: 0xb98a5e, // floorboards
  terracotta: 0xc8714a, // plant pots
  sprig: 0x5aa37f, // leaves
  dusk: 0xc98f7e, // the evening sky
  night: 0x1f1a2b, // the night sky
};

// The guests' shirts, in the order they sit down. The chair picker on the booking page uses the same
// colours, so the third chair you fill has the same guest as the third chair in the 3D table.
export const SHIRTS = [0xd9534f, 0x3b82c4, 0x7b5ea7, 0x2f9e7a, 0xe58a2b, 0xd45d9a, 0x46a0b8, 0x8f6b3e];
export const SKINS = [0xf1c8a0, 0xd9a273, 0xa86f48, 0x7b4a2d, 0xf4d3b5];
export const HAIRS = [0x2b1d14, 0x5a3a22, 0x151515, 0xb5651d, 0xcfa95a];

// Which skin and hair guest number "index" has. The 3D guests and the chair picker both use this.
export function guestLook(index) {
  return {
    shirt: SHIRTS[index % SHIRTS.length],
    skin: SKINS[(index * 3) % SKINS.length],
    hair: HAIRS[(index * 2 + 1) % HAIRS.length],
  };
}

// 0x3f8a72 becomes "#3f8a72", for CSS.
export function toCss(color) {
  return `#${color.toString(16).padStart(6, '0')}`;
}
