// Dates look like "2026-12-04" and times look like "18:30" (24-hour). The rules work with that plain
// text and with minutes since midnight, never with Date objects, so they behave the same in every
// time zone.
export const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

// True for a real calendar date written as YYYY-MM-DD. "2026-02-30" is not real.
export function isValidDate(text) {
  if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const [year, month, day] = text.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

// True for a time written as HH:MM on a 24-hour clock.
export function isValidTime(text) {
  if (typeof text !== 'string' || !/^\d{2}:\d{2}$/.test(text)) return false;
  const [hours, minutes] = text.split(':').map(Number);
  return hours < 24 && minutes < 60;
}

// "18:30" becomes 1110.
export function toMinutes(time) {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

// 1110 becomes "18:30".
export function toTime(minutes) {
  const hours = String(Math.floor(minutes / 60)).padStart(2, '0');
  const rest = String(minutes % 60).padStart(2, '0');
  return `${hours}:${rest}`;
}

// The day of the week for a date, as "sun" to "sat".
export function dayOf(date) {
  const [year, month, day] = date.split('-').map(Number);
  return DAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
}

// The date a number of days after (or before, if negative) a date. "2026-12-31" plus 1 is "2027-01-01".
export function addDays(date, days) {
  const [year, month, day] = date.split('-').map(Number);
  const moved = new Date(Date.UTC(year, month - 1, day + days));
  const pad = (value) => String(value).padStart(2, '0');
  return `${moved.getUTCFullYear()}-${pad(moved.getUTCMonth() + 1)}-${pad(moved.getUTCDate())}`;
}
