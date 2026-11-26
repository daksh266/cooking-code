import { openingFor } from './hours.js';
import { findTable } from './tables.js';
import { toMinutes, toTime } from './time.js';

// Every start time on a date that fits the opening hours, whether or not a table is free then, such
// as ["17:00", "17:30", ...]. Times that have already passed are left out, and a closed day has none.
// "now" is passed in as { date, time } so the rule never reads the real clock.
export function slotTimes({ hours, date, now }) {
  const opening = openingFor(hours, date);
  if (!opening || date < now.date) return [];

  const times = [];
  const latestStart = opening.closes - hours.durationMinutes;
  for (let minutes = opening.opens; minutes <= latestStart; minutes += hours.slotMinutes) {
    if (date === now.date && minutes < toMinutes(now.time)) continue;
    times.push(toTime(minutes));
  }
  return times;
}

// Every start time on a date where a party could be seated, such as ["17:00", "17:30", ...].
export function availableSlots({ hours, tables, bookings, date, partySize, now }) {
  return slotTimes({ hours, date, now }).filter((start) =>
    findTable({
      tables,
      bookings,
      date,
      start,
      durationMinutes: hours.durationMinutes,
      partySize,
    }),
  );
}
