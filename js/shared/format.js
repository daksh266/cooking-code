import { toMinutes, toTime } from '../features/booking/rules/time.js';

// Turns dates and times into the words shown on screen. Dates are read as plain calendar dates, so
// the result is the same in every time zone.
function onCalendar(date, options) {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' });
}

// "2026-12-04" becomes "Fri 4 Dec".
export function formatDate(date) {
  return onCalendar(date, { weekday: 'short', day: 'numeric', month: 'short' });
}

// "2026-12-04" becomes "Fri 4 Dec 2026", for things a guest keeps, such as their ticket.
// (Asking for the year as well would add a comma after the day: "Fri, 4 Dec 2026".)
export function formatDateWithYear(date) {
  return `${formatDate(date)} ${date.slice(0, 4)}`;
}

// "2026-12-04" becomes "Friday 4 December".
export function formatLongDate(date) {
  return onCalendar(date, { weekday: 'long', day: 'numeric', month: 'long' });
}

// "2026-12-04" becomes "Friday".
export function dayName(date) {
  return onCalendar(date, { weekday: 'long' });
}

// "18:30" becomes "6:30 pm". The rules keep the 24-hour time; this is only for what guests read.
export function formatTime(time) {
  const [hours, minutes] = time.split(':').map(Number);
  const half = hours < 12 ? 'am' : 'pm';
  return `${hours % 12}:${String(minutes).padStart(2, '0')} ${half}`;
}

// "18:00" and 90 become "6:00 pm to 7:30 pm".
export function formatTimeRange(start, durationMinutes) {
  return `${formatTime(start)} to ${formatTime(toTime(toMinutes(start) + durationMinutes))}`;
}

// plural(1, 'guest') is "1 guest" and plural(3, 'guest') is "3 guests".
export function plural(count, word) {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}
