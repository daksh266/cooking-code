import { dayOf, toMinutes } from './time.js';

// When the restaurant opens and closes on a date, in minutes since midnight. Null on a closed day.
export function openingFor(hours, date) {
  const day = hours.days[dayOf(date)];
  if (!day) return null;
  return { opens: toMinutes(day.opens), closes: toMinutes(day.closes) };
}

// True if a booking that starts at "start" and lasts durationMinutes is over by closing time.
export function fitsOpeningHours(hours, date, start, durationMinutes) {
  const opening = openingFor(hours, date);
  if (!opening) return false;
  const startMinutes = toMinutes(start);
  return startMinutes >= opening.opens && startMinutes + durationMinutes <= opening.closes;
}
