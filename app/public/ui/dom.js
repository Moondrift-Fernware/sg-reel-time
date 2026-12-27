// Small helpers for finding and making elements.
const NS = 'http://www.w3.org/2000/svg';
const present = (kids) => kids.flat().filter((k) => k != null && k !== '');

export const $ = (selector) => document.querySelector(selector);

export function el(tag, props = {}, ...kids) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...present(kids));
  return e;
}

export function svg(tag, attributes, ...kids) {
  const e = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attributes)) e.setAttribute(name, value);
  e.append(...kids);
  return e;
}
