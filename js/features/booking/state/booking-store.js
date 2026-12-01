const STORAGE_KEY = 'cooking-code-bookings';

// Saves the bookings in the browser, so they are still there after a refresh. They stay on this
// computer and in this browser only. "storage" is the browser's localStorage, or a stand-in in tests.
export function createBookingStore(storage) {
  function load() {
    try {
      const saved = JSON.parse(storage.getItem(STORAGE_KEY));
      return Array.isArray(saved) ? saved : [];
    } catch {
      // Nothing saved yet, or the saved text is damaged. Start with an empty list.
      return [];
    }
  }

  function save(bookings) {
    storage.setItem(STORAGE_KEY, JSON.stringify(bookings));
  }

  return { load, save };
}

const REFERENCES_KEY = 'cooking-code-references';

// Every booking reference ever handed out, including those of cancelled bookings, so a guest who
// kept the ticket of a cancelled booking never shares a reference with someone else.
export function createReferenceLog(storage) {
  function load() {
    try {
      const saved = JSON.parse(storage.getItem(REFERENCES_KEY));
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  }

  // Adds references to the log, and only writes when one of them is new.
  function add(references) {
    const known = load();
    const fresh = references.filter((reference) => reference && !known.includes(reference));
    if (fresh.length > 0) storage.setItem(REFERENCES_KEY, JSON.stringify([...known, ...new Set(fresh)]));
  }

  return { load, add };
}
