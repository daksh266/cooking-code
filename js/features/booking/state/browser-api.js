import { currentMoment } from '../../../shared/clock.js';
import { createBookingApi } from './booking-api.js';

// The booking api wired up for the browser: the data files come from the site, the bookings are
// saved in localStorage, and the clock is the real one.

async function loadJson(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Could not load ${path} (${response.status})`);
  return response.json();
}

// Loads a file once, then gives the same answer every time.
function once(load) {
  let promise;
  return () => (promise ??= load());
}

// Some browsers block localStorage, for example in a private window. Then bookings are kept in
// memory instead, and last until the page is closed.
function pickStorage() {
  try {
    const probe = 'cooking-code-probe';
    window.localStorage.setItem(probe, probe);
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    const memory = {};
    return {
      getItem: (key) => (key in memory ? memory[key] : null),
      setItem: (key, value) => {
        memory[key] = String(value);
      },
    };
  }
}

export const api = createBookingApi({
  storage: pickStorage(),
  loadTables: once(() => loadJson('data/tables.json')),
  loadHours: once(() => loadJson('data/hours.json')),
  now: () => currentMoment(),
  makeId: () => crypto.randomUUID(),
});
