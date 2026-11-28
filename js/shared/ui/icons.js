import { svg } from './dom.js';

// One of the icons in img/icons.svg, such as icon('sun'). Icons are decoration, so screen readers
// skip them. The words next to an icon say what it means.
export function icon(name, className = 'icon') {
  return svg('svg', { class: className, 'aria-hidden': 'true', focusable: 'false' }, svg('use', { href: `img/icons.svg#${name}` }));
}
