// The short code a guest can read out or show at the door, such as "CC-4F7K". It leaves out the
// letters and numbers that look alike (0 and O, 1 and I and L), so it cannot be misread.
export const REFERENCE_LETTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const REFERENCE_PATTERN = /^CC-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}$/;

const PREFIX = 'CC-';
const LENGTH = 4;
// There are almost a million codes, so a free one is found at once. This only stops a broken
// "random" from looping for ever.
const MAX_TRIES = 1000;

// A new code that none of the codes in "taken" uses. "random" gives a number from 0 up to 1, like
// Math.random, which is what the app passes in. Tests pass a fixed one.
export function makeReference(taken, random = Math.random) {
  const used = new Set(taken);
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    let code = PREFIX;
    for (let index = 0; index < LENGTH; index++) {
      code += REFERENCE_LETTERS[Math.floor(random() * REFERENCE_LETTERS.length)];
    }
    if (!used.has(code)) return code;
  }
  throw new Error('Could not find a free booking reference.');
}

// Gives a code to every booking that does not have one yet, such as a booking made before codes
// existed. "issued" lists codes handed out before, which are not used again. Returns the same list
// if every booking already has a code.
export function addMissingReferences(bookings, random = Math.random, issued = []) {
  if (bookings.every((booking) => booking.ref)) return bookings;
  const taken = [...issued, ...bookings.map((booking) => booking.ref).filter(Boolean)];
  return bookings.map((booking) => {
    if (booking.ref) return booking;
    const ref = makeReference(taken, random);
    taken.push(ref);
    return { ...booking, ref };
  });
}
