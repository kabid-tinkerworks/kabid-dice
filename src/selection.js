// Keeps what the reader has selected while text is turned into dice and back.

import { root } from './browser.js';
import { ignore } from './util.js';

/**
 * Remembers the selection if one of its ends is touched by a change. This is a courtesy: whatever goes wrong
 * in it stays in here.
 * @param {function(Node, number): boolean} isTouched tells for a node and an offset in it whether that place
 *   will change
 * @returns {function(function(Node, number, number): Array)} sets the selection again. It takes a function
 *   that gets the node, the offset and the number of an end, 0 for the anchor and 1 for the focus, and
 *   returns its new node and offset.
 */
export function keepSelection(isTouched) {
  try {
    const selection = root.getSelection && root.getSelection();
    if (!selection || !selection.rangeCount) return ignore;
    const ends = [
      [selection.anchorNode, selection.anchorOffset],
      [selection.focusNode, selection.focusOffset]
    ].map(([node, offset]) => ({ node, offset, isMoved: isTouched(node, offset) }));
    if (!ends.some(({ isMoved }) => isMoved)) return ignore;
    return placeOf => {
      try {
        const [anchor, focus] = ends.map(({ node, offset, isMoved }, i) =>
          isMoved ? placeOf(node, offset, i) : [node, offset]
        );
        selection.setBaseAndExtent(anchor[0], anchor[1], focus[0], focus[1]);
      } catch (error) {
        // The selection is lost, nothing else.
      }
    };
  } catch (error) {
    return ignore;
  }
}

/**
 * The number of a node among the children of its parent.
 * @param {Node} node
 * @returns {number}
 */
export const indexInParent = node => Array.prototype.indexOf.call(node.parentNode.childNodes, node);

/**
 * The place of a character of the whole text among the pieces it was split into.
 * @param {{node: Node, start: number, text: string, roll: object}[]} pieces
 * @param {number} offset
 * @returns {Array} a node and an offset in it
 */
export function placeInPieces(pieces, offset) {
  const isIn = ({ start, text }) => offset >= start && offset <= start + text.length;
  const plain = pieces.find(piece => !piece.roll && isIn(piece));
  if (plain) return [plain.node, offset - plain.start];
  const { node, start } = pieces.find(piece => piece.roll && isIn(piece));
  const at = indexInParent(node);
  return [node.parentNode, offset > start ? at + 1 : at];
}
