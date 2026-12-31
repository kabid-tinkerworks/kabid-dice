// Turns the dice notation in the text of a page into small dice.

import { watch } from './auto-queue.js';
import { doc } from './browser.js';
import { MODES } from './data/defaults.js';
import { fail, quietly } from './errors.js';
import { findRolls } from './find.js';
import { liveRegion } from './live-region.js';
import { drawerFor } from './random.js';
import { addRecord, settleRecords } from './records.js';
import { restoreRolls } from './restore.js';
import { rootsOf } from './roots.js';
import { indexInParent, keepSelection, placeInPieces } from './selection.js';
import { optionsOf } from './settings.js';
import { addStyles } from './styles.js';
import { surroundingsOf } from './surroundings.js';
import { TextRoll } from './text-roll.js';

const ROLES = [
  'button',
  'link',
  'tab',
  'option',
  'menuitem',
  'checkbox',
  'radio',
  'switch',
  'textbox',
  'img'
];

// Text in these is never changed.
const SKIPPED = [
  'code,pre,kbd,samp,script,style,noscript,template',
  'textarea,input,select,option,button,summary,label,a[href]',
  'svg,canvas,iframe,object',
  '[contenteditable]:not([contenteditable="false"]),[aria-hidden="true"],[data-kabid-dice="off"]',
  '.kdice,.kdice-live',
  ...ROLES.map(role => `[role="${role}"]`)
].join(',');

// A quick look: without this there is no die in a text.
const LIKE_A_DIE = /d[\d%]/i;

const ELEMENT = 1; // values of nodeType
const TEXT = 3;

// What a tree walker does with a node, and what it is shown: elements and text.
const [ACCEPT, REJECT, SKIP] = [1, 2, 3];
const SHOW_ELEMENTS_AND_TEXT = 1 + 4;

// Collects the text nodes under some roots that may have dice in them.
function textNodesIn(roots, skipped) {
  const nodes = new Set();
  const acceptNode = node => {
    if (node.nodeType === TEXT) return LIKE_A_DIE.test(node.data) ? ACCEPT : SKIP;
    return node.matches(skipped) ? REJECT : SKIP;
  };
  for (const top of roots) {
    const host = top.nodeType === ELEMENT ? top : top.parentElement;
    if (host && host.closest(skipped)) continue;
    const walker = doc.createTreeWalker(top, SHOW_ELEMENTS_AND_TEXT, { acceptNode });
    if (top.nodeType === TEXT) nodes.add(top);
    while (walker.nextNode()) nodes.add(walker.currentNode);
  }
  return Array.from(nodes);
}

// The options for a text node. An element around it may ask for a mode of its own.
function optionsFor(node, options) {
  const host = node.parentElement && node.parentElement.closest('[data-kabid-dice]');
  const mode = host && host.dataset.kabidDice;
  return MODES.includes(mode) ? Object.assign({}, options, { mode }) : options;
}

// Splits a text node and puts the rolls in. The page's own node stays and keeps the first part.
function splitText(node, matches, rolls) {
  const pieces = [];
  for (let i = matches.length - 1; i >= 0; i--) {
    const { index, end, source } = matches[i];
    const roll = rolls[i];
    const tail = node.splitText(end);
    if (tail.data) pieces.unshift({ node: tail, start: end, text: tail.data });
    else tail.remove();
    node.splitText(index).replaceWith(roll.element);
    pieces.unshift({ node: roll.element, start: index, text: source, roll });
  }
  pieces.unshift({ node, start: 0, text: node.data });
  return pieces;
}

// Replaces the matches in one text node and keeps the selection.
function replaceText(node, rolls, matches) {
  const text = node.data;
  const place = node.getRootNode();
  addStyles(place.adoptedStyleSheets ? place : doc);
  const record = { node, text, rolls, pieces: [], ends: [] };
  const home = node.parentNode;
  const first = indexInParent(node);
  const setSelection = keepSelection((other, offset) => other === node || (other === home && offset > first));
  for (const roll of rolls) roll.record = record;
  addRecord(record);
  record.pieces = splitText(node, matches, rolls);
  setSelection((other, offset, i) => {
    if (other === home && offset > first + 1) return [home, offset + record.pieces.length - 1];
    const inText = other === home ? text.length : offset;
    const at = placeInPieces(record.pieces, inText);
    record.ends[i] = { at, offset: inText }; // so that restoring finds the very same place
    return at;
  });
}

/**
 * Replaces the dice notation in the text of a page with small dice.
 * @param {string|Element|Iterable<Element>} [target] the whole page when left out
 * @param {object} [given] options
 * @returns {object} groups, roll(), reset() and restore()
 */
export function scan(target, given) {
  if (!doc) fail('KabidDice.scan() needs a browser.');
  const options = optionsOf(given);
  const draw = drawerFor(given, options);
  const skipped = SKIPPED + (options.skip ? ',' + options.skip : '');
  const rolls = [];
  settleRecords();
  // All the text is read before any of it changes.
  const work = textNodesIn(rootsOf(target), skipped)
    .filter(node => node.parentNode && LIKE_A_DIE.test(node.data))
    .map(node => ({ node, matches: findRolls(node.data, options.bare, surroundingsOf(node)) }))
    .filter(({ matches }) => matches.length);
  try {
    for (const { node, matches } of work) {
      const own = optionsFor(node, options);
      const text = node.data;
      const made = matches.map(match => new TextRoll({ text, ...match }, own, draw, given));
      replaceText(node, made, matches);
      rolls.push(...made);
    }
  } catch (error) {
    restoreRolls(rolls);
    throw error;
  }
  if (rolls.length) liveRegion();
  for (const roll of rolls) if (roll.options.mode === 'auto') watch(roll);
  return handleOf(rolls);
}

// What the page gets for a scan.
function handleOf(rolls) {
  const handle = {
    groups: rolls.map(({ group }) => group),
    roll: () => quietly(Promise.all(rolls.filter(({ isGone }) => !isGone).map(({ group }) => group.roll()))),
    reset() {
      for (const { group } of rolls) group.reset();
      return handle;
    },
    restore: () => restoreRolls(rolls)
  };
  return handle;
}
