// Small helpers for building page elements: el('p', { class: 'note' }, 'Hello').
// Text is added as text, never as HTML, so nothing a guest types can change the page.
const present = (children) => children.flat().filter((child) => child !== null && child !== undefined && child !== false);

function build(element, attributes, children) {
  for (const [name, value] of Object.entries(attributes)) {
    if (value === false || value === null || value === undefined) continue;
    element.setAttribute(name, value === true ? '' : value);
  }
  element.append(...present(children));
  return element;
}

export function el(tag, attributes = {}, ...children) {
  return build(document.createElement(tag), attributes, children);
}

// The same for SVG drawings: svg('circle', { r: 4 }).
export function svg(tag, attributes = {}, ...children) {
  return build(document.createElementNS('http://www.w3.org/2000/svg', tag), attributes, children);
}

// Replaces everything inside an element, skipping null, undefined, and false, so a child can be
// left out with "condition ? child : null". (replaceChildren on its own would write "null".)
export function fill(element, ...children) {
  element.replaceChildren(...present(children));
  return element;
}
