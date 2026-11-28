import { toMinutes } from '../features/booking/rules/time.js';

// The parts of the day the booking page groups its times into, so a long Friday of times reads as
// lunch, afternoon tea, dinner, and late, instead of one long row. "from" and "to" are minutes since
// midnight, and "to" is not included. "short" is for tight spaces, such as the Tables page's bars.
export const DAY_PARTS = [
  { key: 'lunch', label: 'Lunch', short: 'Lunch', icon: 'sun', from: 0, to: 15 * 60 },
  { key: 'afternoon', label: 'Afternoon', short: 'Tea', icon: 'teacup', from: 15 * 60, to: 17 * 60 },
  { key: 'evening', label: 'Evening', short: 'Evening', icon: 'sunset', from: 17 * 60, to: 20 * 60 },
  { key: 'late', label: 'Late', short: 'Late', icon: 'moon', from: 20 * 60, to: 24 * 60 },
];

// The part of the day a time such as "18:30" falls in.
export function dayPartOf(time) {
  const minutes = toMinutes(time);
  return DAY_PARTS.find((part) => minutes >= part.from && minutes < part.to);
}

// Sorts times into the parts of the day, in order, leaving out parts with no times. Each group is the
// part of the day with a "times" list added.
export function groupByDayPart(times) {
  return DAY_PARTS.map((part) => ({ ...part, times: times.filter((time) => dayPartOf(time) === part) })).filter(
    (group) => group.times.length > 0,
  );
}
