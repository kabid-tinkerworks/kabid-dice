// Puts the text of the page back the way it was.

import { doc } from './browser.js';
import { allRolls, gatherRecords, removeRecord, settleRecords } from './records.js';
import { rootsOf } from './roots.js';
import { indexInParent, keepSelection } from './selection.js';
import { sumBy } from './util.js';

// Is the text around these rolls exactly as the scan left it?
const isUntouched = ({ pieces }) =>
  pieces.every(({ node, text, roll }, i) => {
    if (!node.parentNode || (!roll && node.data !== text)) return false;
    return i === 0 || node.previousSibling === pieces[i - 1].node;
  });

// Ends the rolls of one record that are to go, and notes where the focus was.
function endRolls(record, rolls) {
  const own = record.rolls.filter(roll => rolls.includes(roll));
  const focused = own.find(({ element }) => element.contains(element.getRootNode().activeElement));
  const parent = focused ? focused.element.parentElement : null;
  for (const roll of own) roll.end();
  record.rolls = record.rolls.filter(roll => !own.includes(roll));
  if (!record.rolls.length) removeRecord(record);
  return { record, own, parent };
}

// Puts the whole text back into its own node.
function restoreText({ node, text, pieces, ends }) {
  // A selection may point into the pieces, or at a place among the children of their parent.
  const home = node.parentNode;
  const first = indexInParent(node);
  const count = pieces.length;
  const pieceWith = other => pieces.find(piece => piece.node === other || piece.node.contains(other));
  const setSelection = keepSelection((other, offset) =>
    other === home ? offset > first : !!pieceWith(other)
  );
  for (const piece of pieces.slice(1)) piece.node.remove();
  node.appendData(text.slice(pieces[0].text.length));
  setSelection((other, offset, i) => {
    const before = ends[i];
    if (before && before.at[0] === other && before.at[1] === offset) return [node, before.offset];
    if (other === home) {
      const at = offset - first;
      if (at > count) return [home, offset - count + 1];
      return [node, at === count ? text.length : pieces[at].start];
    }
    const { start, roll } = pieceWith(other);
    return [node, start + (roll ? 0 : offset)];
  });
}

// The page has changed something here, or other rolls stay: only these dice go.
function restorePieces({ pieces }, rolls) {
  for (const piece of pieces) {
    if (!rolls.includes(piece.roll)) continue;
    const plain = doc.createTextNode(piece.text);
    piece.node.replaceWith(plain);
    piece.node = plain;
    piece.roll = null;
  }
}

// The dice are gone, so their place in the text takes the focus.
function moveFocus(parent) {
  if (!parent.hasAttribute('tabindex')) {
    parent.tabIndex = -1;
    const onBlur = () => {
      if (parent.getAttribute('tabindex') === '-1') parent.removeAttribute('tabindex');
    };
    parent.addEventListener('blur', onBlur, { once: true });
  }
  parent.focus({ preventScroll: true });
}

/**
 * Puts the original text back for these rolls and keeps the reader's place in it.
 * @param {object[]} rolls
 * @returns {number} how many of them were still there
 */
export function restoreRolls(rolls) {
  // First everything of the kit's own: rounds are cancelled and records gone before the text is touched, so
  // nothing that happens later can leave a roll half alive.
  const records = new Set(
    rolls.filter(({ isGone, record }) => !isGone && record).map(({ record }) => record)
  );
  const work = Array.from(records, record => endRolls(record, rolls));
  for (const { record, own, parent } of work) {
    if (!record.rolls.length && isUntouched(record)) restoreText(record);
    else restorePieces(record, own);
    if (parent && parent.isConnected) moveFocus(parent);
  }
  return sumBy(work, ({ own }) => own.length);
}

/**
 * Puts the original text back.
 * @param {string|Element|Iterable<Element>} [target] everywhere when left out
 * @returns {number} how many rolls were restored
 */
export function restore(target) {
  if (!doc) return 0;
  const roots = target === undefined || target === null ? null : rootsOf(target);
  gatherRecords(); // also what is not on the page at the moment
  const isWanted = ({ element }) => !roots || roots.some(root => root.contains(element));
  const count = restoreRolls(allRolls().filter(isWanted));
  settleRecords();
  return count;
}
