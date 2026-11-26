// Two time ranges clash only if they share some time. A booking that ends at 19:00 and one that
// starts at 19:00 do not clash, because the table is free again the moment the first one ends.
// All four values are minutes since midnight.
export function overlaps(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}
