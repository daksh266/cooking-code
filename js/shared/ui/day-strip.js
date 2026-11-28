import { addDays } from '../../features/booking/rules/time.js';
import { formatDate } from '../format.js';
import { el } from './dom.js';

// Splits "2026-12-04" into the words on one day card.
function parts(date) {
  const [year, month, day] = date.split('-').map(Number);
  const when = new Date(Date.UTC(year, month - 1, day));
  const say = (options) => when.toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' });
  return { dow: say({ weekday: 'short' }), num: String(day), mon: say({ month: 'short' }) };
}

// A row of day cards, a couple of weeks long, that works like one group of radio buttons: click a
// card, or use the arrow keys, to pick a day. It shows the picked day and the days after it, and
// moves along when a day outside the row is picked.
//   host      the element to draw the row in
//   name      the name the radio buttons share
//   today     today's date, which is labelled "Today"
//   min       the earliest day the row may show, or null for no limit
//   count     how many days to show
//   describe  (date) => { state, note, badge, label, disabled }, or a promise of it, where state is
//             "open", "full", "closed", or "plain", note is a word under the date, badge is a number in
//             the corner, and label is what a screen reader says about the badge
//   onSelect  called with the date when the guest picks a day
export function createDayStrip(host, { name, today, min = null, count = 14, describe, onSelect }) {
  let start = min ?? today;
  let selected = start;
  let latest = 0;

  host.addEventListener('change', (event) => {
    if (event.target.name !== name) return;
    selected = event.target.value;
    onSelect(selected);
  });

  function scrollToSelected(smooth) {
    const chip = host.querySelector(`input[value="${selected}"]`)?.closest('.day-chip');
    if (!chip) return;
    const left = chip.offsetLeft - (host.clientWidth - chip.offsetWidth) / 2;
    host.scrollTo({ left: Math.max(0, left), behavior: smooth ? 'smooth' : 'auto' });
  }

  async function render() {
    const request = ++latest;
    const dates = Array.from({ length: count }, (_, index) => addDays(start, index));
    const looks = await Promise.all(dates.map((date) => describe(date)));
    if (request !== latest) return; // something changed while we were working it out

    const hadFocus = host.contains(document.activeElement);
    host.replaceChildren(
      ...dates.map((date, index) => {
        const look = looks[index];
        const { dow, num, mon } = parts(date);
        const isToday = date === today;
        const spoken = [formatDate(date), isToday && 'today', look.note, look.label].filter(Boolean).join(', ');
        return el(
          'label',
          { class: 'day-chip', 'data-state': look.state, 'data-today': isToday, style: `--i:${index}` },
          el('input', {
            type: 'radio',
            name,
            value: date,
            checked: date === selected,
            disabled: Boolean(look.disabled) && date !== selected,
            'aria-label': spoken,
          }),
          el(
            'span',
            { class: 'day-face' },
            el('span', { class: 'day-dow' }, isToday ? 'Today' : dow),
            el('span', { class: 'day-num' }, num),
            el('span', { class: 'day-mon' }, mon),
            el('span', { class: 'day-note' }, look.note ?? ''),
          ),
          look.badge ? el('span', { class: 'day-badge', 'aria-hidden': 'true' }, String(look.badge)) : null,
        );
      }),
    );
    if (hadFocus) host.querySelector(`input[value="${selected}"]`)?.focus({ preventScroll: true });
    scrollToSelected(host.dataset.ready === 'true');
    host.dataset.ready = 'true'; // the cards pop in the first time only
  }

  return {
    get value() {
      return selected;
    },

    // Picks a day, moving the row along if that day is not in it.
    async set(date) {
      selected = date;
      const end = addDays(start, count - 1);
      if (date < start) start = date;
      if (date > end) start = addDays(date, -(count - 1));
      if (min && start < min) start = min;
      await render();
    },

    // Draws the row again, for when what a day looks like has changed.
    refresh: render,
  };
}
