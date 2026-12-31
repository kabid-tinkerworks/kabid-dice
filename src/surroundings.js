// What the reader sees next to a piece of text, also when it is in another element: “1d6 + <b>2</b>”.

import { root } from './browser.js';
import { WINDOW } from './text-patterns.js';

// Elements that start a new block where there is no style to tell.
const BLOCKS = new Set(
  [
    'ADDRESS ARTICLE ASIDE BLOCKQUOTE BODY DD DL DT DIV FIELDSET FIGCAPTION FIGURE FOOTER FORM',
    'H1 H2 H3 H4 H5 H6 HR HEADER LI MAIN NAV OL P PRE SECTION TABLE TBODY TD TH TR TFOOT THEAD UL'
  ].flatMap(names => names.split(' '))
);

// Does the text go on through this element, or does it start a new block?
function isInline(element) {
  const { display } = root.getComputedStyle(element);
  return display ? /^(?:inline|contents|ruby)/.test(display) : !BLOCKS.has(element.nodeName);
}

const oneSpace = text => text.replace(/\s+/g, ' ');

// The text of one node beside another, or null where a new block starts.
function textOf(node) {
  if (node.nodeType === 3) return oneSpace(node.data);
  if (node.nodeName === 'BR') return '\n';
  if (node.nodeType !== 1 || root.getComputedStyle(node).display === 'none') return '';
  return isInline(node) ? oneSpace(node.textContent) : null;
}

// The text next to a node on one side, as far as the same line of thought reaches. `side` is previousSibling
// or nextSibling.
function textBeside(node, side) {
  let text = '';
  let at = node;
  while (text.length < WINDOW * 2) {
    while (!at[side]) {
      at = at.parentNode;
      if (!at || at.nodeType !== 1 || !isInline(at)) return text;
    }
    at = at[side];
    const piece = textOf(at);
    if (piece === null) return text;
    text = side === 'previousSibling' ? piece + text : text + piece;
  }
  return text;
}

/**
 * What stands around a text node.
 * @param {Text} node
 * @returns {{before: string, after: string, above: string, below: string, lines: boolean}} as findRolls()
 *   wants it
 */
export function surroundingsOf(node) {
  const before = textBeside(node, 'previousSibling').split('\n');
  const after = textBeside(node, 'nextSibling').split('\n');
  const parent = node.parentElement;
  return {
    before: before[before.length - 1],
    after: after[0],
    above: before[before.length - 2] || '',
    below: after[1] || '',
    lines: !!parent && /^(?:pre|break-spaces)/.test(root.getComputedStyle(parent).whiteSpace)
  };
}
