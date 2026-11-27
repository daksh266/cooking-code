// What the table preview on the booking page shows. These are plain functions, with no 3D library
// involved, so they can be tested.

// The table a party would be given: the smallest one that seats them. Tables of the same size are
// taken in the order they are listed. Null if the party is bigger than every table.
export function tableForParty(tables, partySize) {
  const fitting = tables.filter((table) => table.seats >= partySize);
  if (fitting.length === 0) return null;
  return fitting.reduce((best, table) => (table.seats < best.seats ? table : best));
}

// One entry for every chair at the table: "taken" for the first partySize chairs, then "spare".
export function chairStates(seats, partySize) {
  return Array.from({ length: seats }, (_, index) => (index < partySize ? 'taken' : 'spare'));
}

// The same picture in words, for people who cannot see the 3D table.
export function describeSeating(tables, partySize) {
  if (!Number.isInteger(partySize) || partySize < 1) return 'Choose how many people are coming.';
  const table = tableForParty(tables, partySize);
  const biggest = Math.max(...tables.map((candidate) => candidate.seats));
  if (!table) return `We can seat parties of up to ${biggest}.`;

  const people = partySize === 1 ? '1 person' : `${partySize} people`;
  const spare = table.seats - partySize;
  if (spare === 0) return `A table for ${people}. Every chair is taken.`;
  return `A table for ${people}. It seats ${table.seats}, so ${spare === 1 ? 'one chair is' : `${spare} chairs are`} spare.`;
}
