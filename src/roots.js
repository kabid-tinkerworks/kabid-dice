// The elements that a page means when it names a target.

import { doc } from './browser.js';
import { MESSAGES } from './data/messages.js';
import { fail } from './errors.js';
import { isFunction } from './util.js';

// The kinds of nodes that can be scanned, by their nodeType.
const ELEMENT = 1;
const TEXT = 3;
const DOCUMENT = 9;
const FRAGMENT = 11;

/**
 * Finds the elements a target stands for.
 * @param {string|Node|Iterable<Node>} [target] a CSS selector, an element or a list; the whole page when left
 *   out
 * @returns {Node[]}
 */
export function rootsOf(target) {
  if (target === undefined || target === null) return [doc.body];
  let list;
  if (typeof target === 'string') {
    try {
      list = doc.querySelectorAll(target);
    } catch (error) {
      fail('“' + target + '” is not a CSS selector.', target);
    }
  } else if (target.nodeType) list = [target.nodeType === DOCUMENT ? target.body : target];
  else if (isFunction(target[Symbol.iterator])) list = target;
  else fail(MESSAGES.scanTarget, target);
  return Array.from(list, node => {
    if (!node || ![ELEMENT, TEXT, FRAGMENT].includes(node.nodeType)) fail(MESSAGES.scanTarget, target);
    return node;
  });
}
