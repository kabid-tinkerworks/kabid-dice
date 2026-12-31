// The page around the kit. Outside a browser there is no document, and everything that needs one is left out.

/** The global object. */
export const root = typeof globalThis === 'undefined' ? self : globalThis;

/** The document, or undefined outside a browser. */
export const doc = root.document;

const SVG = 'http://www.w3.org/2000/svg';

/**
 * Does a media query match?
 * @param {string} query
 * @returns {boolean}
 */
export const media = query => !!(root.matchMedia && root.matchMedia(query).matches);

/**
 * Holds something without keeping it in memory. Where a browser cannot do that, it is held for good.
 * @param {object} object
 * @returns {{deref: function(): (object|undefined)}}
 */
export const holdLoosely = object => (root.WeakRef ? new root.WeakRef(object) : { deref: () => object });

/**
 * Sets styles one by one, which a strict content security policy allows.
 * @param {HTMLElement} element
 * @param {Object<string, string>} styles
 */
export function setStyles(element, styles) {
  for (const name of Object.keys(styles)) element.style.setProperty(name, styles[name]);
}

/**
 * Makes an SVG element.
 * @param {string} name
 * @param {object} attributes
 * @param {Element} [parent] the element it is added to
 * @returns {SVGElement}
 */
export function svgElement(name, attributes, parent) {
  const element = doc.createElementNS(SVG, name);
  for (const key of Object.keys(attributes)) element.setAttribute(key, attributes[key]);
  if (parent) parent.appendChild(element);
  return element;
}

/**
 * Makes a square canvas that is not on the page.
 * @param {number} size its width and height
 * @returns {HTMLCanvasElement}
 */
export function squareCanvas(size) {
  const canvas = doc.createElement('canvas');
  canvas.height = size;
  canvas.width = size;
  return canvas;
}
