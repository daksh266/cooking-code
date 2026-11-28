import { el } from './dom.js';
import { icon } from './icons.js';

// A short message that slides up from the bottom of the screen and goes away by itself. The region
// is made when the page loads, because screen readers only announce changes to a region they
// already know about.
const region = el('div', { class: 'toast-region', role: 'status', 'aria-live': 'polite' });
document.body.append(region);

export function toast(message, { iconName = 'check', seconds = 4 } = {}) {
  const item = el('p', { class: 'toast' }, icon(iconName), el('span', {}, message));
  region.append(item);
  setTimeout(() => {
    item.classList.add('leaving');
    setTimeout(() => item.remove(), 320);
  }, seconds * 1000);
}
