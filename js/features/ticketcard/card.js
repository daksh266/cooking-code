import { toMinutes, toTime } from '../booking/rules/time.js';
import { formatDateWithYear, plural } from '../../shared/format.js';
import { guestLook, PALETTE, toCss } from '../../shared/palette.js';

// The ticket a guest can download and keep: a picture of their booking, drawn as an SVG. This file
// only builds the SVG text, so it can be tested. download.js turns it into a PNG in the browser.

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1440;

// The paper ticket on the picture, and where its stub tears off.
const PAPER = { x: 90, width: 900, top: 120, bottom: 1320 };
const TEAR = 930;
const NAME_WIDTH = 740;

const INK = {
  cocoa: '#3b2a21',
  cocoaSoft: '#6e5a4c',
  paper: '#fffaf1',
  honeySoft: '#fbe8c4',
  honeyDeep: '#8f5c10',
  leafDeep: '#2b6655',
  oatDeep: '#ece0cc',
  line: '#e6d6bd',
  lineDeep: '#d4bf9e',
};
const colour = (name) => toCss(PALETTE[name]);

// Guest names are typed by guests, so anything that means something in SVG is written out safely.
export function escapeXml(text) {
  return String(text).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

// A rough width for text when nothing better is given: a letter in the name's font is about half
// as wide as it is tall. The browser passes a real measurement instead (see download.js).
export function estimateWidth(text, size) {
  return Array.from(text).length * size * 0.52;
}

// The name is as big as it can be while still fitting across the ticket. A very long name is cut
// short with an ellipsis. "measure(text, size)" gives the width of the text in the name's font.
export function fitName(name, { measure = estimateWidth, width = NAME_WIDTH, largest = 78, smallest = 40 } = {}) {
  const full = measure(name, largest);
  if (full <= width) return { text: name, size: largest };
  // Text gets narrower in step with its size, so shrink it by how much too wide it is.
  const size = Math.floor((largest * width) / full);
  if (size >= smallest) return { text: name, size };
  // Even the smallest size is too wide, so drop letters from the end until it fits with an ellipsis.
  const letters = Array.from(name);
  while (letters.length > 1 && measure(`${letters.join('').trimEnd()}…`, smallest) > width) letters.pop();
  return { text: `${letters.join('').trimEnd()}…`, size: smallest };
}

// "19:00" and 90 become "19:00 – 20:30".
export function timeRange(start, durationMinutes) {
  return `${start} – ${toTime(toMinutes(start) + durationMinutes)}`;
}

// The same few specks of terrazzo on every ticket, scattered by a fixed sequence, not Math.random.
function specks() {
  const colours = [colour('honey'), colour('leaf'), colour('tomato'), colour('walnut')];
  let seed = 7;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 70 }, () => {
    const [x, y, r] = [next() * CARD_WIDTH, next() * CARD_HEIGHT, 2 + next() * 2.5];
    return `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(1)}" fill="${colours[Math.floor(next() * 4)]}" opacity=".2"/>`;
  }).join('');
}

// Green and cream stripes with a scalloped edge, like the awning over the site's header.
function awning() {
  const stripe = 60;
  const parts = [];
  for (let x = PAPER.x, index = 0; x < PAPER.x + PAPER.width; x += stripe, index++) {
    const fill = index % 2 === 0 ? colour('leaf') : INK.paper;
    parts.push(`<rect x="${x}" y="${PAPER.top}" width="${stripe}" height="70" fill="${fill}"/>`);
    parts.push(`<path d="M${x} ${PAPER.top + 70}a${stripe / 2} ${stripe * 0.3} 0 0 0 ${stripe} 0z" fill="${fill}"/>`);
  }
  return parts.join('');
}

// One dot for each seat at the table, filled in with the guests' shirt colours.
function seatDots(seats, guests) {
  const gap = Math.min(34, 200 / seats);
  const radius = gap * 0.36;
  return Array.from({ length: seats }, (_, index) => {
    const taken = index < guests;
    const shade = taken ? toCss(guestLook(index).shirt) : INK.lineDeep;
    return `<circle cx="${(index * gap).toFixed(1)}" cy="0" r="${radius.toFixed(1)}" fill="${taken ? shade : 'none'}" stroke="${shade}" stroke-width="3"/>`;
  }).join('');
}

// The Cooking Code logo: a little table with two chairs and a candle, 48 units across.
const LOGO =
  '<ellipse cx="24" cy="44" rx="17" ry="2.6" fill="#6b4a35" opacity=".16"/><path d="M3 21.5a3.5 3.5 0 0 1 7 0V31H3z" fill="#e0a03a"/>' +
  '<rect x="4" y="29" width="11" height="5" rx="2.5" fill="#e0a03a"/><rect x="5" y="33" width="3" height="9" rx="1.5" fill="#6b4a35"/>' +
  '<path d="M38 21.5a3.5 3.5 0 0 1 7 0V31h-7z" fill="#e0a03a"/><rect x="33" y="29" width="11" height="5" rx="2.5" fill="#e0a03a"/>' +
  '<rect x="40" y="33" width="3" height="9" rx="1.5" fill="#6b4a35"/><rect x="22" y="25" width="4" height="15" rx="2" fill="#6b4a35"/>' +
  '<ellipse cx="24" cy="41" rx="6.5" ry="2" fill="#6b4a35"/><ellipse cx="24" cy="25.6" rx="15.5" ry="5.5" fill="#2b6655"/>' +
  '<ellipse cx="24" cy="23" rx="15.5" ry="5.5" fill="#3f8a72"/><ellipse cx="20" cy="21.6" rx="7" ry="1.8" fill="#fff" opacity=".18"/>' +
  '<rect x="22.6" y="13.5" width="2.8" height="9" rx="1.2" fill="#fff4dc"/>' +
  '<path d="M24 6.5c1.9 2.2 2.6 3.6 2.6 4.8a2.6 2.6 0 0 1-5.2 0c0-1.2.7-2.6 2.6-4.8z" fill="#e0a03a"/>';

function detail(x, y, label, value) {
  return `<text x="${x}" y="${y}" class="label">${label}</text><text x="${x}" y="${y + 50}" class="value">${escapeXml(value)}</text>`;
}

// The whole ticket as SVG text. "fonts" holds the two fonts as data URLs ({ fraunces, nunito }),
// because a picture cannot load fonts from the site. Without them, similar system fonts are used.
// "measure" is how wide text is in the name's font, for fitting the name (see fitName).
export function ticketCardSvg({ booking, table, fonts = null, measure = estimateWidth }) {
  const middle = CARD_WIDTH / 2;
  const name = fitName(booking.name, { measure });
  const { x, width, top, bottom } = PAPER;
  const fontFaces = fonts
    ? `@font-face { font-family: 'Fraunces'; src: url(${fonts.fraunces}) format('woff2'); font-weight: 500 800; }` +
      `@font-face { font-family: 'Nunito'; src: url(${fonts.nunito}) format('woff2'); font-weight: 400 800; }`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}">
<defs>
<style>
${fontFaces}
.head { font-family: 'Fraunces', Georgia, serif; font-weight: 700; fill: ${INK.cocoa}; }
.body { font-family: 'Nunito', 'Segoe UI', system-ui, sans-serif; font-weight: 800; }
.label { font: 800 22px 'Nunito', 'Segoe UI', system-ui, sans-serif; letter-spacing: 4px; fill: ${INK.cocoaSoft}; }
.value { font: 800 42px 'Nunito', 'Segoe UI', system-ui, sans-serif; fill: ${INK.cocoa}; }
.note { font: 700 26px 'Nunito', 'Segoe UI', system-ui, sans-serif; fill: ${INK.cocoaSoft}; }
</style>
<clipPath id="paper"><rect x="${x}" y="${top}" width="${width}" height="${bottom - top}" rx="36"/></clipPath>
</defs>
<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="${colour('oat')}"/>
${specks()}
<rect x="${x}" y="${top + 14}" width="${width}" height="${bottom - top}" rx="36" fill="${INK.oatDeep}"/>
<g clip-path="url(#paper)">
<rect x="${x}" y="${top}" width="${width}" height="${bottom - top}" fill="${INK.paper}"/>
<rect x="${x}" y="${TEAR}" width="${width}" height="${bottom - TEAR}" fill="${INK.honeySoft}"/>
${awning()}
</g>
<rect x="${x}" y="${top}" width="${width}" height="${bottom - top}" rx="36" fill="none" stroke="${INK.line}" stroke-width="3"/>
<g transform="translate(${middle - 205} 248) scale(2)">${LOGO}</g>
<text x="${middle - 95}" y="335" class="head" font-size="50">Cooking <tspan font-style="italic" fill="${colour('leaf')}">Code</tspan></text>
<text x="${middle}" y="440" class="body" font-size="24" letter-spacing="5" fill="${INK.honeyDeep}" text-anchor="middle">YOUR TABLE IS BOOKED</text>
<text x="${middle}" y="535" class="head" font-size="${name.size}" text-anchor="middle">${escapeXml(name.text)}</text>
<line x1="${x + 80}" y1="590" x2="${x + width - 80}" y2="590" stroke="${INK.line}" stroke-width="3"/>
${detail(x + 90, 665, 'DATE', formatDateWithYear(booking.date))}
${detail(x + 500, 665, 'TIME', timeRange(booking.start, booking.durationMinutes))}
${detail(x + 90, 805, 'GUESTS', plural(booking.partySize, 'guest'))}
<g transform="translate(${x + 290} 840)">${seatDots(table.seats, booking.partySize)}</g>
${detail(x + 500, 805, 'TABLE', table.name)}
<line x1="${x + 40}" y1="${TEAR}" x2="${x + width - 40}" y2="${TEAR}" stroke="${INK.lineDeep}" stroke-width="4" stroke-dasharray="14 12"/>
<circle cx="${x}" cy="${TEAR}" r="26" fill="${colour('oat')}"/>
<circle cx="${x + width}" cy="${TEAR}" r="26" fill="${colour('oat')}"/>
<text x="${middle}" y="1030" class="body" font-size="24" letter-spacing="5" fill="${INK.honeyDeep}" text-anchor="middle">YOUR REFERENCE</text>
<text x="${middle}" y="1150" class="body" font-size="104" letter-spacing="10" fill="${INK.leafDeep}" text-anchor="middle">${escapeXml(booking.ref)}</text>
<text x="${middle}" y="1240" class="note" text-anchor="middle">Show this ticket when you arrive. See you soon!</text>
</svg>`;
}
