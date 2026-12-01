import { openingFor } from '../features/booking/rules/hours.js';
import { addDays, dayOf, toMinutes, toTime } from '../features/booking/rules/time.js';
import { api } from '../features/booking/state/browser-api.js';
import { busyness, openStatus, tableStatus } from '../features/daysheet/daysheet.js';
import { MOODS, moodFor } from '../features/floorplan/lighting.js';
import { hasWebGL } from '../features/floorplan/webgl.js';
import { currentMoment } from '../shared/clock.js';
import { groupByDayPart } from '../shared/day-parts.js';
import { dayName, formatDate, plural } from '../shared/format.js';
import { createDayStrip } from '../shared/ui/day-strip.js';
import { el, fill } from '../shared/ui/dom.js';
import { icon } from '../shared/ui/icons.js';
import { revealWhenReady } from '../shared/ui/loader.js';
import { renderMoodChip, setMood } from '../shared/ui/mood.js';
import { createTableArt } from '../shared/ui/table-art.js';

const stage = document.querySelector('#tables-stage');
const stageWindow = document.querySelector('#tables-window');
const moodChip = document.querySelector('#mood-chip');
const tip = document.querySelector('#floor-tip');
const pickedCard = document.querySelector('#picked-card');
const busyBox = document.querySelector('#busy');
const busyClosed = document.querySelector('#busy-closed');
const nextOpenButton = document.querySelector('#next-open');
const nowButton = document.querySelector('#now-button');
const timeReadout = document.querySelector('#time-readout');
const timeMood = document.querySelector('#time-mood');
const statusLine = document.querySelector('#status-line');
const grid = document.querySelector('#table-grid');
const tablesWhen = document.querySelector('#tables-when');
const hoursBody = document.querySelector('#hours-body');
const hoursNote = document.querySelector('#hours-note');
const openNow = document.querySelector('#open-now');
const loadError = document.querySelector('#load-error');

// The week starts on Monday here, so this lists the days in that order.
const WEEK = [
  ['mon', 'Monday'],
  ['tue', 'Tuesday'],
  ['wed', 'Wednesday'],
  ['thu', 'Thursday'],
  ['fri', 'Friday'],
  ['sat', 'Saturday'],
  ['sun', 'Sunday'],
];
const now = currentMoment();

let tables;
let hours;
let strip;
let date = now.date;
let time = now.time;
let bookings = []; // the bookings on the chosen date
let slots = []; // how busy each slot of the chosen day is, from busyness()
let statuses = {}; // what each table is doing at the chosen time
let pickedId = null;
let floor = null; // the 3D floor plan, if this browser can draw one
let cards = [];

// A time rounded down to the slot it falls in, so "19:47" is "19:30".
function slotOf(value) {
  const minutes = toMinutes(value);
  return toTime(minutes - (minutes % hours.slotMinutes));
}

// ---- Words for a table, used by the cards, the pop-up, and the picked table ----
function describe(table) {
  const status = statuses[table.id];
  if (status.state === 'closed') return 'Closed at this time';
  if (status.state === 'booked') return `${status.booking.name}, ${plural(status.booking.partySize, 'guest')}, until ${status.until}`;
  return status.freeUntil ? `Free until ${status.freeUntil}` : 'Free for the rest of the day';
}

const PILLS = { free: ['', 'Free'], booked: ['booked', 'Booked'], closed: ['closed', 'Closed'] };

// ---- The cards: made once, then updated in place so their colours fade instead of flashing ----
function buildCards() {
  cards = tables.map((table, index) => {
    const art = createTableArt(table.seats);
    const pill = el('span', { class: 'pill' });
    const detail = el('span', { class: 'table-detail' });
    const button = el(
      'button',
      { class: 'table-card', type: 'button', 'aria-pressed': 'false' },
      art.element,
      el('span', { class: 'table-name' }, table.name),
      el('span', { class: 'table-seats' }, `Seats ${table.seats}`),
      pill,
      detail,
    );
    button.addEventListener('click', () => pick(pickedId === table.id ? null : table.id));
    grid.append(el('li', { style: `--i:${index}` }, button));
    return { table, art, pill, detail, button };
  });
}

function renderCards() {
  for (const { table, art, pill, detail, button } of cards) {
    const status = statuses[table.id];
    const [tone, word] = PILLS[status.state];
    art.update({ state: status.state, guests: status.booking?.partySize ?? 0, picked: table.id === pickedId });
    pill.className = `pill ${tone}`;
    pill.textContent = word;
    detail.textContent = status.state === 'closed' ? '' : describe(table);
    button.setAttribute('aria-pressed', String(table.id === pickedId));
  }
}

// ---- The table you picked ----
function pick(id) {
  pickedId = id;
  floor?.select(id);
  renderCards();
  renderPicked();
}

function renderPicked() {
  const table = tables.find((candidate) => candidate.id === pickedId);
  pickedCard.hidden = !table;
  if (!table) return;
  const status = statuses[table.id];
  const art = createTableArt(table.seats);
  art.update({ state: status.state, guests: status.booking?.partySize ?? 0, picked: true });

  // A free table can be booked from here. The booking page picks the best table for the party,
  // so the link fills in the day, the next start time, and a party the size of this table.
  const slot = toTime(Math.ceil(toMinutes(time) / hours.slotMinutes) * hours.slotMinutes);
  const close = el('button', { class: 'text-button', type: 'button', 'aria-label': `Stop showing ${table.name}` }, icon('x'), 'Close');
  close.addEventListener('click', () => pick(null));
  pickedCard.replaceChildren(
    art.element,
    el('h2', {}, table.name),
    el('p', {}, `Seats ${table.seats}. ${describe(table)}.`),
    el(
      'div',
      { class: 'picked-actions' },
      status.state === 'free' ? el('a', { class: 'button small', href: `index.html?date=${date}&time=${slot}&party=${table.seats}` }, icon('cloche'), `Book at ${slot}`) : null,
      close,
    ),
  );
}

// ---- Everything that changes with the day and the time ----
function renderTime() {
  statuses = Object.fromEntries(tables.map((table) => [table.id, tableStatus({ hours, bookings, tableId: table.id, date, time })]));
  const closed = tables.every((table) => statuses[table.id].state === 'closed');

  floor?.update({
    booked: Object.fromEntries(tables.map((table) => [table.id, statuses[table.id].state === 'booked'])),
    party: Object.fromEntries(tables.map((table) => [table.id, statuses[table.id].booking?.partySize ?? 0])),
    time,
    closed,
  });
  setMood(stageWindow, time);
  renderMoodChip(moodChip, time);

  timeReadout.textContent = closed && slots.length === 0 ? '' : time;
  timeMood.textContent = closed && slots.length === 0 ? '' : MOODS[moodFor(time)].label;
  const picked = busyBox.querySelector(`input[value="${time}"]`);
  if (picked) picked.checked = true;
  nowButton.setAttribute('aria-pressed', String(date === now.date && time === slotOf(now.time)));

  const opening = openingFor(hours, date);
  const free = tables.filter((table) => statuses[table.id].state === 'free').length;
  statusLine.classList.toggle('is-closed', closed);
  statusLine.replaceChildren(
    icon(closed ? 'sign' : 'table'),
    closed
      ? opening
        ? `We are closed at ${time}. On ${formatDate(date)} we are open ${toTime(opening.opens)} to ${toTime(opening.closes)}.`
        : `We are closed on ${dayName(date)}s.`
      : `${free} of ${plural(tables.length, 'table')} free at ${time}.`,
  );
  tablesWhen.textContent = `${formatDate(date)} at ${time}`;
  renderCards();
  renderPicked();
}

// The bars for the chosen day, one for each slot, grouped into lunch, afternoon, evening, and late.
// On a closed day there are no bars, just a note and a way to the next day we are open.
function renderBusy() {
  busyClosed.hidden = slots.length > 0;
  busyBox.hidden = slots.length === 0;
  if (slots.length === 0) {
    const next = nextOpenDay(date);
    document.querySelector('#busy-closed-text').textContent = `We are closed on ${dayName(date)}s. The chairs are up on the tables.`;
    nextOpenButton.hidden = !next;
    if (next) nextOpenButton.lastChild.textContent = `See ${dayName(next)}`;
    nextOpenButton.dataset.date = next ?? '';
    return;
  }

  const labelEvery = slots.length > 14 ? 120 : 60; // fewer labels on a long day, so they do not crowd
  fill(
    busyBox,
    ...groupByDayPart(slots.map((slot) => slot.time)).map((group) =>
      el(
        'div',
        { class: 'busy-group', style: `--cols:${group.times.length}` },
        el('p', { class: 'busy-group-head', 'aria-hidden': 'true' }, icon(group.icon), group.short),
        el(
          'div',
          { class: 'busy-bars' },
          ...group.times.map((slotTime) => {
            const slot = slots.find((candidate) => candidate.time === slotTime);
            const past = date === now.date && toMinutes(slotTime) + hours.slotMinutes <= toMinutes(now.time);
            return el(
              'label',
              { class: past ? 'busy-bar is-past' : 'busy-bar', style: `--level:${slot.booked / tables.length}` },
              el('input', {
                type: 'radio',
                name: 'time',
                value: slotTime,
                checked: slotTime === time,
                'aria-label': `${slotTime}, ${slot.free} of ${plural(tables.length, 'table')} free`,
              }),
              el('span', { class: 'busy-col' }, el('span', { class: 'busy-fill' })),
              el('span', { class: 'busy-time', 'aria-hidden': 'true' }, toMinutes(slotTime) % labelEvery === 0 ? slotTime : ''),
            );
          }),
        ),
      ),
    ),
  );
  // When the row scrolls, as it does on a phone, start with the picked time in view.
  const picked = busyBox.querySelector('input:checked')?.closest('.busy-bar');
  if (picked && busyBox.scrollWidth > busyBox.clientWidth) busyBox.scrollLeft = picked.offsetLeft - busyBox.offsetLeft - busyBox.clientWidth / 2;
}

function nextOpenDay(after) {
  for (let days = 1; days <= 7; days++) {
    const candidate = addDays(after, days);
    if (openingFor(hours, candidate)) return candidate;
  }
  return null;
}

// The time to show when a day is picked: now if we are open now, the same time if it is a slot on the
// new day too, otherwise 19:00 if we are open then, otherwise opening time.
function timeFor(day) {
  const times = slots.map((slot) => slot.time);
  if (day === now.date && times.includes(slotOf(now.time))) return slotOf(now.time);
  if (times.includes(time)) return time;
  if (times.includes('19:00')) return '19:00';
  return times[0] ?? time;
}

async function changeDate(newDate) {
  date = newDate;
  bookings = await api.listBookings(date);
  slots = busyness({ hours, tables, bookings, date });
  time = timeFor(date);
  renderBusy();
  renderTime();
}

function renderHours() {
  const todayKey = dayOf(now.date);
  hoursNote.textContent = `Bookings last ${hours.durationMinutes} minutes and must end by closing time.`;
  hoursBody.replaceChildren(
    ...WEEK.map(([key, name]) => {
      const day = hours.days[key];
      return el(
        'tr',
        { class: key === todayKey ? 'today' : false },
        el('th', { scope: 'row' }, name, key === todayKey ? el('span', { class: 'today-tag' }, 'today') : null),
        day ? el('td', {}, day.opens) : el('td', { class: 'closed' }, 'Closed'),
        day ? el('td', {}, day.closes) : el('td', { class: 'closed' }, 'Closed'),
      );
    }),
  );

  const status = openStatus(hours, now);
  openNow.hidden = false;
  openNow.classList.toggle('is-closed', !status.open);
  openNow.textContent = status.open
    ? `Open now, until ${status.closes}`
    : status.next
      ? `Closed now. We open ${status.next.date === now.date ? 'today' : `on ${dayName(status.next.date)}`} at ${status.next.opens}.`
      : 'Closed now.';
}

// ---- The 3D floor plan is an extra. If it cannot start, the cards still work on their own. ----

// Start fetching it straight away, while the tables load, not after them.
const floorPlanCode = hasWebGL() ? import('../features/floorplan/scene.js') : null;
floorPlanCode?.catch(() => {});

async function setUpFloorPlan() {
  if (!floorPlanCode) return;
  try {
    const { createFloorPlan } = await floorPlanCode;
    stage.hidden = false; // the box needs a size before the scene can measure it
    floor = createFloorPlan(document.querySelector('#floor'), tables, {
      onHover(id, point) {
        const table = tables.find((candidate) => candidate.id === id);
        tip.hidden = !table || !point;
        if (tip.hidden) return;
        const box = stage.getBoundingClientRect();
        tip.replaceChildren(el('strong', {}, `${table.name}, seats ${table.seats}`), el('span', {}, describe(table)));
        tip.style.left = `${point.x - box.left}px`;
        tip.style.top = `${point.y - box.top}px`;
      },
      onSelect: pick,
    });
    floor.select(pickedId);
    renderTime();
  } catch (error) {
    console.warn('The floor plan could not start.', error);
    stage.hidden = true;
    floor = null;
  }
}

async function start() {
  try {
    [tables, hours] = await Promise.all([api.listTables(), api.getHours()]);
  } catch {
    loadError.textContent = 'Sorry, the tables could not be loaded. If you opened this page as a file, run it from a web server instead.';
    loadError.hidden = false;
    return;
  }
  buildCards();
  renderHours();
  nowButton.hidden = !openStatus(hours, now).open;
  strip = createDayStrip(document.querySelector('#day-strip'), {
    name: 'day',
    today: now.date,
    min: now.date,
    describe: (day) => (openingFor(hours, day) ? { state: 'plain', note: '' } : { state: 'closed', note: 'Closed' }),
    onSelect: changeDate,
  });
  await strip.set(date);
  await changeDate(date);
  await setUpFloorPlan();
}

busyBox.addEventListener('change', (event) => {
  time = event.target.value;
  renderTime();
});

nextOpenButton.addEventListener('click', async () => {
  const next = nextOpenButton.dataset.date;
  if (!next) return;
  await strip.set(next);
  await changeDate(next);
});

nowButton.addEventListener('click', async () => {
  time = slotOf(currentMoment().time);
  if (date !== now.date) await strip.set(now.date);
  await changeDate(now.date);
});

revealWhenReady(start());
