// Can the reader see something?

import { doc, root } from './browser.js';
import { isFunction } from './util.js';

/**
 * Can an element be seen now: shown, inside the window, and inside every scrolling box around it?
 * @param {Element} element
 * @returns {boolean}
 */
export function isOnScreen(element) {
  if (doc.hidden || !element.isConnected) return false;
  if (root.getComputedStyle(element).visibility !== 'visible') return false;
  const how = { opacityProperty: true, visibilityProperty: true };
  if (isFunction(element.checkVisibility) && !element.checkVisibility(how)) return false;
  const own = element.getBoundingClientRect();
  let box = { top: 0, left: 0, right: root.innerWidth, bottom: root.innerHeight };
  const isInside = () =>
    own.width > 0 &&
    own.bottom > box.top &&
    own.top < box.bottom &&
    own.right > box.left &&
    own.left < box.right;
  let parent = element.parentElement;
  while (parent && parent !== doc.body && isInside()) {
    if (root.getComputedStyle(parent).overflow !== 'visible') box = parent.getBoundingClientRect();
    parent = parent.parentElement;
  }
  return isInside();
}
