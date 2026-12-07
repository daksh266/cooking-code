import { openingFor } from '../features/booking/rules/hours.js';
import { addDays, isValidDate, isValidTime } from '../features/booking/rules/time.js';
import { api } from '../features/booking/state/browser-api.js';
import { hasWebGL } from '../features/floorplan/webgl.js';
import { describeSeating, tableForParty } from '../features/tablepreview/seating.js';
import { downloadButton } from '../features/ticketcard/download.js';
import { currentMoment } from '../shared/clock.js';
import { groupByDayPart } from '../shared/day-parts.js';
import { dayName, formatDate, formatTime, formatTimeRange, plural } from '../shared/format.js';
import { guestLook, toCss } from '../shared/palette.js';
import { createDayStrip } from '../shared/ui/day-strip.js';
import { el, fill, svg } from '../shared/ui/dom.js';
import { icon } from '../shared/ui/icons.js';
import { revealWhenReady } from '../shared/ui/loader.js';
import { renderMoodChip, setMood } from '../shared/ui/mood.js';
import { createTableArt } from '../shared/ui/table-art.js';
import { ticket } from '../shared/ui/ticket.js';

const form = document.querySelector('#booking-form');
const nameInput = document.querySelector('#name');
const partyPicker = document.querySelector('#party-picker');
const partyHint = document.querySelector('#party-hint');
const dayStripBox = document.querySelector('#day-strip');
const dateInput = document.querySelector('#date');
const slotsBox = document.querySelector('#slots');
const slotsMessage = document.querySelector('#slots-message');
const summary = document.querySelector('#summary');
const confirmation = document.querySelector('#confirmation');
const loadError = document.querySelector('#load-error');
const stageWindow = document.querySelector('#book-window');
const moodChip = document.querySelector('#mood-chip');
const seatCanvas = document.querySelector('#seat-canvas');
const seatFallback = document.querySelector('#seat-fallback');
const seatCaption = document.querySelector('#seat-caption');

// Start fetching the 3D table straight away, while the booking details load, not after them.
// If it fails, setUpPreview shows the flat drawing instead.
const previewCode = hasWebGL() ? import('../features/tablepreview/scene.js') : null;
previewCode?.catch(() => {});

// The light in the window when no time is picked yet.
const DEFAULT_TIME = '18:00';

// Which message box belongs to each field the rules can complain about, and what to focus.
const FIELDS = {
  name: { error: '#name-error', focus: () => nameInput, input: nameInput },
  partySize: { error: '#party-error', focus: () => partyPicker.querySelector('input:checked') ?? partyPicker.querySelector('input') },
  date: { error: '#date-error', focus: () => dayStripBox.querySelector('input:checked') ?? dateInput },
  start: { error: '#start-error', focus: () => slotsBox.querySelector('input:not(:disabled)') ?? dayStripBox.querySelector('input:checked') },
};

let hours;
let tables;
let maxSeats;
let today;
let party = 1;
let selectedDate = null;
let selectedStart = null;
let latestRequest = 0;
let dayStrip;
let preview = null; // the 3D table, if this browser can draw one
let fallback = null; // the flat drawing used instead, as { seats, art }

async function start() {
  try {
    [hours, tables] = await Promise.all([api.getHours(), api.listTables()]);
  } catch {
    loadError.textContent =
      'Sorry, the booking details could not be loaded. If you opened this page as a file, run it from a web server instead.';
    loadError.hidden = false;
    return;
  }
  maxSeats = Math.max(...tables.map((table) => table.seats));
  today = currentMoment().date;

  // The Tables and Bookings pages can send a guest here with a date, a time, and a party size
  // already chosen.
  const params = new URLSearchParams(location.search);
  const wanted = { date: params.get('date'), time: params.get('time'), party: Number(params.get('party')) };
  if (Number.isInteger(wanted.party) && wanted.party >= 1 && wanted.party <= maxSeats) party = wanted.party;
  buildPartyPicker();

  selectedDate = isValidDate(wanted.date) && wanted.date >= today ? wanted.date : await firstDayWithTables();
  if (isValidTime(wanted.time)) selectedStart = wanted.time;

  dateInput.min = today;
  dateInput.value = selectedDate;
  dayStrip = createDayStrip(dayStripBox, {
    name: 'day',
    today,
    min: today,
    describe: describeDay,
    onSelect(date) {
      selectedDate = date;
      dateInput.value = date;
      clearErrors();
      refreshSlots();
    },
  });
  await dayStrip.set(selectedDate);
  await refreshSlots();
  await setUpPreview();
}

// ---- How many people: one chair for each seat, filled in up to the party size ----

// A chair seen from the front, with a guest who pops onto it when the chair is taken.
function chairArt() {
  return svg(
    'svg',
    { class: 'chair-art', viewBox: '0 0 40 46', 'aria-hidden': 'true', focusable: 'false' },
    svg('rect', { class: 'chair-wood', x: 9, y: 5, width: 22, height: 24, rx: 7 }),
    svg(
      'g',
      { class: 'guest' },
      svg('rect', { class: 'guest-shirt', x: 11, y: 17, width: 18, height: 14, rx: 7 }),
      svg('circle', { class: 'guest-skin', cx: 20, cy: 12, r: 6 }),
      svg('path', { class: 'guest-hair', d: 'M14 11.5a6 6 0 0 1 12 0c-2-1.6-4-2.2-6-2.2s-4 .6-6 2.2z' }),
    ),
    svg('rect', { class: 'chair-wood', x: 5, y: 27, width: 30, height: 7, rx: 3.5 }),
    svg('rect', { class: 'chair-leg', x: 9, y: 33, width: 4, height: 12, rx: 2 }),
    svg('rect', { class: 'chair-leg', x: 27, y: 33, width: 4, height: 12, rx: 2 }),
  );
}

function buildPartyPicker() {
  partyHint.textContent = `We can seat up to ${maxSeats} at one table.`;
  partyPicker.style.setProperty('--count', maxSeats);
  partyPicker.replaceChildren(
    ...Array.from({ length: maxSeats }, (_, index) => {
      const size = index + 1;
      // Guest number "index" wears the same colours here as in the 3D table.
      const look = guestLook(index);
      return el(
        'label',
        { class: 'chair-option', style: `--i:${index}; --shirt:${toCss(look.shirt)}; --skin:${toCss(look.skin)}; --hair:${toCss(look.hair)}` },
        el('input', { type: 'radio', name: 'party', value: size, checked: size === party, 'aria-label': size === 1 ? '1 person' : `${size} people` }),
        el('span', { class: 'chair-face' }, chairArt(), el('span', { class: 'chair-num', 'aria-hidden': 'true' }, String(size))),
      );
    }),
  );
  fillChairs();
}

function fillChairs() {
  partyPicker.querySelectorAll('.chair-option').forEach((option, index) => option.classList.toggle('is-filled', index < party));
}

// ---- Which day ----

// Today if a table is free, otherwise the next day in the coming two weeks that has one. This keeps
// the form from opening on a closed day or on an evening that is already over.
async function firstDayWithTables() {
  for (let days = 0; days < 14; days++) {
    const date = addDays(today, days);
    if ((await api.availableSlots({ date, partySize: party })).length > 0) return date;
  }
  return today;
}

// What a day card says: closed, full for this many people, or open (a green dot).
async function describeDay(date) {
  if (!openingFor(hours, date) || (await api.slotTimes({ date })).length === 0) {
    return { state: 'closed', note: 'Closed', disabled: true };
  }
  const free = await api.availableSlots({ date, partySize: party });
  return free.length === 0 ? { state: 'full', note: 'Full' } : { state: 'open', note: '', label: 'tables free' };
}

// ---- What time ----

// Shows every time that fits the opening hours on the chosen day, grouped into lunch, afternoon,
// evening, and late. Times with no table free for this party are shown crossed out.
async function refreshSlots() {
  const request = ++latestRequest;
  const date = selectedDate;
  updatePreview();

  function say(message) {
    slotsBox.replaceChildren();
    slotsMessage.textContent = message;
    renderSummary();
  }

  if (!date) return say('Choose a date to see the times.');
  if (date < today) return say('That date has already passed.');
  if (!openingFor(hours, date)) return say(`We are closed on ${dayName(date)}s. Please pick another day.`);

  const [times, free] = await Promise.all([api.slotTimes({ date }), api.availableSlots({ date, partySize: party })]);
  if (request !== latestRequest) return; // the guest changed something while we were looking

  if (times.length === 0) return say('There are no times left on this day. Please pick another day.');
  if (free.length === 0) return say('No table is free for that many people on this day. Please try another day.');
  if (!free.includes(selectedStart)) selectedStart = null;
  updatePreview();

  slotsMessage.textContent =
    `${plural(free.length, 'time')} free on ${formatDate(date)}.` + (free.length < times.length ? ' Crossed-out times are full.' : '');
  let order = 0;
  slotsBox.replaceChildren(
    ...groupByDayPart(times).map((group) => {
      const freeHere = group.times.filter((time) => free.includes(time)).length;
      return el(
        'div',
        { class: 'slot-group', role: 'group', 'aria-labelledby': `part-${group.key}` },
        el('p', { class: 'slot-group-head', id: `part-${group.key}` }, icon(group.icon), group.label, el('span', {}, freeHere ? `${freeHere} free` : 'full')),
        el(
          'div',
          { class: 'slots' },
          ...group.times.map((time) => {
            const isFree = free.includes(time);
            return el(
              'label',
              { class: 'slot', style: `--i:${order++}` },
              el('input', { type: 'radio', name: 'start', value: time, checked: time === selectedStart, disabled: !isFree }),
              el('span', { class: 'slot-face' }, icon('check'), formatTime(time), isFree ? null : el('span', { class: 'visually-hidden' }, ', full')),
            );
          }),
        ),
      );
    }),
  );
  renderSummary();
}

// What is about to be booked, as little chips above the button.
function renderSummary() {
  const items = [];
  if (selectedDate) items.push(['calendar', formatDate(selectedDate)]);
  if (selectedStart) items.push(['clock', formatTimeRange(selectedStart, hours.durationMinutes)]);
  items.push(['people', party === 1 ? '1 person' : `${party} people`]);
  fill(
    summary,
    ...items.map(([name, text]) => el('span', { class: 'summary-item' }, icon(name), text)),
    selectedStart ? null : el('span', { class: 'summary-empty' }, 'Pick a time to finish.'),
  );
}

// ---- The window onto the table ----

// Shows the table this party would get, with a chair for each seat, lit for the time picked. The
// caption is the same picture in words, so it is shown even when there is no 3D.
function updatePreview() {
  seatCaption.textContent = describeSeating(tables, party);
  const table = tableForParty(tables, party);
  const seats = table ? table.seats : maxSeats;
  const time = selectedStart ?? DEFAULT_TIME;
  setMood(stageWindow, time);
  renderMoodChip(moodChip, time, { showTime: Boolean(selectedStart) });
  preview?.update({ seats, party: table ? party : 0, time });

  if (fallback && fallback.seats !== seats) {
    fallback = { seats, art: createTableArt(seats) };
    seatFallback.replaceChildren(fallback.art.element);
  }
  fallback?.art.update({ state: 'free', guests: table ? party : 0 });
}

function showFallback() {
  seatCanvas.hidden = true;
  seatFallback.hidden = false;
  fallback = { seats: 0, art: null };
  updatePreview();
}

// The 3D table is an extra. If it cannot start, a flat drawing is shown and the form works the same.
async function setUpPreview() {
  if (!previewCode) return showFallback();
  try {
    const { createTablePreview } = await previewCode;
    seatCanvas.hidden = false; // the box needs a size before the scene can measure it
    preview = createTablePreview(seatCanvas, { maxSeats });
    updatePreview();
  } catch (error) {
    console.warn('The table preview could not start.', error);
    preview = null;
    showFallback();
  }
}

// ---- Errors ----

function clearErrors() {
  for (const { error, input } of Object.values(FIELDS)) {
    document.querySelector(error).textContent = '';
    input?.removeAttribute('aria-invalid');
  }
}

function showErrors(errors) {
  for (const { field, message } of errors) {
    const target = FIELDS[field];
    document.querySelector(target.error).textContent = message;
    target.input?.setAttribute('aria-invalid', 'true');
  }
  FIELDS[errors[0].field].focus()?.focus();
}

// ---- After booking ----

// A little burst of confetti in the colours of the room.
function confetti() {
  const colours = ['var(--honey)', 'var(--leaf)', 'var(--tomato)', 'var(--sprig)', 'var(--candle)'];
  return el(
    'div',
    { class: 'confetti', 'aria-hidden': 'true' },
    ...Array.from({ length: 20 }, (_, index) => {
      const angle = (index / 20) * Math.PI * 2;
      const reach = 90 + (index % 4) * 22;
      return el('span', {
        style: `--c:${colours[index % colours.length]}; --x:${Math.round(Math.cos(angle) * reach * 1.4)}px; --y:${Math.round(Math.sin(angle) * reach - 30)}px; --r:${(index % 2 ? 1 : -1) * (180 + index * 23)}deg; --d:${(index % 5) * 30}ms`,
      });
    }),
  );
}

function showConfirmation(booking) {
  const table = tables.find((candidate) => candidate.id === booking.tableId);
  const tick = svg('svg', { class: 'tick', viewBox: '0 0 52 52', 'aria-hidden': 'true' }, svg('circle', { cx: 26, cy: 26, r: 24 }), svg('path', { d: 'M15 27l8 8 15-17' }));
  const heading = el('h2', { tabindex: '-1' }, `You are booked, ${booking.name}!`);
  confirmation.replaceChildren(
    confetti(),
    tick,
    heading,
    el('p', { class: 'confirm-lede' }, `We have set ${table.name} for you. Your reference is `, el('strong', {}, booking.ref), '.'),
    ticket({ booking, table, showDate: true }),
    el(
      'div',
      { class: 'actions' },
      downloadButton({ booking, table, className: 'button leaf' }),
      el('a', { class: 'button secondary', href: `bookings.html?date=${booking.date}` }, icon('ticket'), 'See the bookings'),
      el('button', { class: 'button secondary', type: 'button', id: 'again' }, icon('cloche'), 'Book another table'),
    ),
  );
  form.hidden = true;
  confirmation.hidden = false;
  heading.focus();
  preview?.celebrate();
  confirmation.querySelector('#again').addEventListener('click', bookAnother);
}

async function bookAnother() {
  confirmation.hidden = true;
  form.hidden = false;
  nameInput.value = '';
  selectedStart = null;
  nameInput.focus();
  await dayStrip.refresh(); // a day may be full now
  await refreshSlots();
}

// ---- Events ----

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearErrors();
  const result = await api.createBooking({
    name: nameInput.value,
    partySize: party,
    date: selectedDate ?? '',
    start: selectedStart ?? '',
  });
  if (!result.ok) {
    showErrors(result.errors);
    return;
  }
  showConfirmation(result.booking);
});

partyPicker.addEventListener('change', (event) => {
  party = Number(event.target.value);
  fillChairs();
  clearErrors();
  refreshSlots();
  dayStrip?.refresh(); // which days are full depends on how many are coming
});

dateInput.addEventListener('input', () => {
  if (!isValidDate(dateInput.value)) return;
  selectedDate = dateInput.value;
  clearErrors();
  dayStrip.set(selectedDate);
  refreshSlots();
});

slotsBox.addEventListener('change', (event) => {
  selectedStart = event.target.value;
  document.querySelector(FIELDS.start.error).textContent = '';
  updatePreview();
  renderSummary();
});

nameInput.addEventListener('input', () => {
  document.querySelector(FIELDS.name.error).textContent = '';
  nameInput.removeAttribute('aria-invalid');
});

revealWhenReady(start());
