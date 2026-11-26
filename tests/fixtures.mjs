// Small, fixed data for the tests. It does not read the real data files, so changing the opening
// hours or the tables in the app never changes what these tests expect.
export const HOURS = {
  slotMinutes: 30,
  durationMinutes: 90,
  days: {
    sun: { opens: '12:00', closes: '21:00' },
    mon: null,
    tue: { opens: '17:00', closes: '22:00' },
    wed: { opens: '17:00', closes: '22:00' },
    thu: { opens: '17:00', closes: '22:00' },
    fri: { opens: '12:00', closes: '23:00' },
    sat: { opens: '12:00', closes: '23:00' },
  },
};

export const TABLES = [
  { id: 'A', name: 'Table A', seats: 2 },
  { id: 'B', name: 'Table B', seats: 4 },
  { id: 'C', name: 'Table C', seats: 4 },
  { id: 'D', name: 'Table D', seats: 8 },
];

// A moment well before every date the tests use.
export const EARLY = { date: '2026-11-01', time: '09:00' };

export function booking(overrides = {}) {
  return {
    id: 'b1',
    name: 'Sam',
    partySize: 2,
    tableId: 'A',
    date: '2026-12-04',
    start: '18:00',
    durationMinutes: 90,
    ...overrides,
  };
}
