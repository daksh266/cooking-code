import { guestLook, toCss } from '../palette.js';
import { svg } from './dom.js';

// A table seen from above, with a chair for every seat, drawn in SVG in the colours of the 3D tables.
// It is a picture only, so screen readers skip it. Returns { element, update }.
//   update({ state, guests, picked })
//     state   "free", "booked", or "closed" (the chairs go up on the table for the night)
//     guests  how many chairs have someone sitting on them
//     picked  true to draw a honey ring round the table
export function createTableArt(seats) {
  const radius = 17 + seats * 1.7;
  const reach = radius + 10; // how far each chair is from the middle

  const chairs = Array.from({ length: seats }, (_, index) => {
    const look = guestLook(index);
    // Each chair is drawn above the middle and turned into place, so "up" is always away from the table.
    const guest = svg(
      'g',
      { class: 'art-guest' },
      svg('ellipse', { cx: 0, cy: 1, rx: 7.2, ry: 4.6, fill: toCss(look.shirt) }),
      svg('circle', { cx: 0, cy: 0, r: 3.9, fill: toCss(look.hair) }),
    );
    const chair = svg(
      'g',
      { class: 'art-chair', style: `--i:${index}` },
      svg('rect', { class: 'art-seat', x: -7, y: -6, width: 14, height: 12, rx: 4 }),
      svg('rect', { class: 'art-back', x: -7.5, y: -10, width: 15, height: 4.5, rx: 2.2 }),
      guest,
    );
    return { chair, guest, holder: svg('g', { transform: `rotate(${(360 / seats) * index}) translate(0 ${-reach})` }, chair) };
  });

  const ring = svg('circle', { class: 'art-ring', r: reach + 9 });
  const element = svg(
    'svg',
    { class: 'table-art', viewBox: '-50 -50 100 100', 'aria-hidden': 'true', focusable: 'false' },
    svg('ellipse', { class: 'art-shadow', cx: 2, cy: 4, rx: radius + 3, ry: radius + 2 }),
    ring,
    svg('circle', { class: 'art-lip', cy: 2.4, r: radius }),
    svg('circle', { class: 'art-top', r: radius }),
    svg('circle', { class: 'art-shine', r: radius - 4 }),
    svg('circle', { class: 'art-candle', r: 2.8 }),
    svg('circle', { class: 'art-flame', r: 1.3 }),
    // The chairs come last, so they are still seen when they go up on the table at closing time.
    ...chairs.map(({ holder }) => holder),
  );

  return {
    element,
    update({ state = 'free', guests = 0, picked = false } = {}) {
      element.dataset.state = state;
      element.classList.toggle('is-picked', picked);
      chairs.forEach(({ guest }, index) => guest.classList.toggle('is-seated', state !== 'closed' && index < guests));
    },
  };
}
