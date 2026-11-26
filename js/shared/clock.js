// The current date and time as plain text, such as { date: "2026-12-04", time: "18:30" }, in the
// visitor's own time zone. It is the only place in the booking code that reads the real clock. The
// rules are given this value, so tests can hand them any moment they like.
export function currentMoment(now = new Date()) {
  const pad = (value) => String(value).padStart(2, '0');
  return {
    date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
  };
}
