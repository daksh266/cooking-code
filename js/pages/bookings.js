import { openingFor } from '../features/booking/rules/hours.js';
import { addDays, isValidDate } from '../features/booking/rules/time.js';
import { api } from '../features/booking/state/browser-api.js';
import { bookingPhase, timelineBars, timelineHours, timelinePosition } from '../features/daysheet/daysheet.js';
import { currentMoment } from '../shared/clock.js';
import { dayName, formatDate, formatLongDate, formatTime, plural } from '../shared/format.js';
import { downloadButton } from '../features/ticketcard/download.js';
import { createDayStrip } from '../shared/ui/day-strip.js';
import { el, fill } from '../shared/ui/dom.js';
import { icon } from '../shared/ui/icons.js';
import { revealWhenReady } from '../shared/ui/loader.js';
import { ticket } from '../shared/ui/ticket.js';
import { toast } from '../shared/ui/toast.js';

const dateInput = document.querySelector('#date');
const heading = document.querySelector('#day-heading');
const stats = document.querySelector('#day-stats');
const timelineWrap = document.querySelector('#timeline-wrap');
const timeline = document.querySelector('#timeline');
const list = document.querySelector('#booking-list');
const empty = document.querySelector('#empty');
const loadError = document.querySelector('#load-error');

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const now = currentMoment();
const today = now.date;
const wanted = new URLSearchParams(location.search).get('date');
let date = isValidDate(wanted) ? wanted : today;
let tables;
let hours;
let dayStrip;

// ---- The day at a glance: one row for each table, with a bar for each booking ----
function renderTimeline(bookings, opening) {
  const marks = timelineHours(opening);
  const bars = timelineBars(bookings, opening);
  const nowAt = date === today ? timelinePosition(opening, now.time) : null;
  fill(
    timeline,
    ...tables.map((table) =>
      el(
        'div',
        { class: 'timeline-row' },
        el('span', { class: 'timeline-label' }, table.name, el('small', {}, icon('person'), String(table.seats))),
        el(
          'div',
          { class: 'timeline-track' },
          ...marks.map((mark) => el('span', { class: 'timeline-tick', style: `--left:${mark.left}%` })),
          ...bars
            .filter((bar) => bar.booking.tableId === table.id)
            .map((bar, index) =>
              el(
                'span',
                {
                  class: 'timeline-bar',
                  'data-phase': bookingPhase(bar.booking, now),
                  style: `--left:${bar.left}%; --width:${bar.width}%; --i:${index}`,
                  title: `${bar.booking.name}, ${formatTime(bar.booking.start)}, ${plural(bar.booking.partySize, 'guest')}`,
                },
                el('span', {}, `${bar.booking.name} · ${bar.booking.partySize}`),
              ),
            ),
        ),
      ),
    ),
    el('div', { class: 'timeline-scale' }, ...marks.map((mark) => el('span', { style: `left:${mark.left}%` }, mark.time))),
    nowAt === null ? null : el('span', { class: 'timeline-now', style: `--at:${nowAt / 100}` }),
  );
}

// ---- No bookings: a set table waiting for guests, or chairs up on a closed day ----
function nextOpenDay(after) {
  for (let days = 1; days <= 7; days++) {
    const candidate = addDays(after, days);
    if (openingFor(hours, candidate)) return candidate;
  }
  return null;
}

function renderEmpty() {
  const closed = !openingFor(hours, date);
  const past = date < today;
  const next = closed ? nextOpenDay(date) : null;
  empty.dataset.variant = closed ? 'closed' : 'open';
  document.querySelector('#empty-title').textContent = closed ? `Closed on ${dayName(date)}s` : past ? 'Nobody came that day' : 'No bookings yet';
  document.querySelector('#empty-text').textContent = closed
    ? `The chairs are up on the tables for the night.${next ? ` We open again on ${formatDate(next)}.` : ''}`
    : past
      ? 'There were no bookings on this day.'
      : `The table is set and the candle is lit for ${formatDate(date)}. Be the first to book.`;
  const link = document.querySelector('#empty-link');
  const bookFor = closed ? next : past ? null : date;
  link.href = bookFor && bookFor >= today ? `index.html?date=${bookFor}` : 'index.html';
  link.lastChild.textContent = bookFor && bookFor >= today ? `Book for ${formatDate(bookFor)}` : 'Book a table';
}

// ---- Cancelling: ask in place, then fold the ticket away ----
// Download and Cancel, for one booking in the list.
function ticketButtons(booking, table, item) {
  const label = `Download the ticket for ${booking.name} at ${formatTime(booking.start)}`;
  return [downloadButton({ booking, table, className: 'text-button', label }), cancelButton(booking, table, item)];
}

function cancelButton(booking, table, item) {
  const button = el(
    'button',
    { class: 'text-button danger cancel-button', type: 'button', 'aria-label': `Cancel the booking for ${booking.name} at ${formatTime(booking.start)}` },
    icon('x'),
    'Cancel',
  );
  button.addEventListener('click', () => askToCancel(booking, table, item));
  return button;
}

function askToCancel(booking, table, item) {
  const actions = item.querySelector('.ticket-actions');
  const keep = el('button', { class: 'button secondary small', type: 'button' }, 'Keep it');
  const yes = el('button', { class: 'button danger small', type: 'button' }, 'Yes, cancel');
  const box = el('div', { class: 'confirm-cancel', role: 'group', 'aria-label': `Cancel the booking for ${booking.name}?` }, el('p', {}, 'Cancel this booking?'), keep, yes);
  actions.replaceChildren(box);
  keep.focus();

  const putBack = () => {
    const buttons = ticketButtons(booking, table, item);
    actions.replaceChildren(...buttons);
    buttons[1].focus();
  };
  keep.addEventListener('click', putBack);
  box.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') putBack();
  });
  yes.addEventListener('click', async () => {
    const position = [...list.children].indexOf(item);
    await api.cancelBooking(booking.id);
    item.classList.add('leaving');
    toast(`The booking for ${booking.name} at ${formatTime(booking.start)} was cancelled.`, { iconName: 'x' });
    setTimeout(async () => {
      await Promise.all([render(), dayStrip.refresh()]);
      // Keep the keyboard near where it was: the next booking's Cancel button, or the day's heading.
      const next = list.children[Math.min(position, list.children.length - 1)];
      (next?.querySelector('.cancel-button') ?? heading).focus();
    }, reduceMotion ? 0 : 320);
  });
}

// ---- The day ----
async function render() {
  let bookings;
  try {
    [bookings, tables, hours] = await Promise.all([api.listBookings(date), api.listTables(), api.getHours()]);
  } catch {
    loadError.textContent = 'Sorry, the bookings could not be loaded. If you opened this page as a file, run it from a web server instead.';
    loadError.hidden = false;
    return;
  }

  dateInput.value = date;
  fill(heading, formatLongDate(date), date === today ? el('span', { class: 'pill picked plain' }, 'Today') : null);

  const guests = bookings.reduce((total, booking) => total + booking.partySize, 0);
  const upcoming = bookings.find((booking) => bookingPhase(booking, now) === 'upcoming');
  stats.hidden = bookings.length === 0;
  fill(
    stats,
    el('li', {}, icon('ticket'), plural(bookings.length, 'booking')),
    el('li', {}, icon('people'), plural(guests, 'guest')),
    upcoming ? el('li', {}, icon('clock'), `Next at ${formatTime(upcoming.start)}`) : null,
  );

  const opening = openingFor(hours, date);
  timelineWrap.hidden = bookings.length === 0 || !opening;
  if (!timelineWrap.hidden) renderTimeline(bookings, opening);

  empty.hidden = bookings.length > 0;
  if (bookings.length === 0) renderEmpty();

  list.replaceChildren(
    ...bookings.map((booking, index) => {
      const table = tables.find((candidate) => candidate.id === booking.tableId);
      const item = el('li', { style: `--i:${index}` });
      item.append(ticket({ booking, table, phase: bookingPhase(booking, now), actions: ticketButtons(booking, table, item) }));
      return item;
    }),
  );
}

// How a day card looks: closed, or the number of bookings in the corner.
async function describeDay(day) {
  if (!openingFor(hours, day)) return { state: 'closed', note: 'Closed' };
  const count = (await api.listBookings(day)).length;
  return { state: 'plain', note: '', badge: count || null, label: count ? plural(count, 'booking') : '' };
}

async function go(newDate) {
  if (!isValidDate(newDate)) return;
  date = newDate;
  await Promise.all([render(), dayStrip.set(date)]);
}

async function start() {
  await render();
  if (!hours) return;
  heading.tabIndex = -1;
  dayStrip = createDayStrip(document.querySelector('#day-strip'), {
    name: 'day',
    today,
    describe: describeDay,
    onSelect(day) {
      date = day;
      render();
    },
  });
  await dayStrip.set(date);
}

document.querySelector('#prev-day').addEventListener('click', () => go(addDays(date, -1)));
document.querySelector('#next-day').addEventListener('click', () => go(addDays(date, 1)));
document.querySelector('#go-today').addEventListener('click', () => go(today));
dateInput.addEventListener('input', () => go(dateInput.value));

revealWhenReady(start());
