// The elements of one roll in the text: the group, its small dice, the words beside them and the total.

import { doc, svgElement } from './browser.js';
import { drawColorBlindSVG } from './color-blind-dice.js';
import { MAX_SINGLE } from './data/limits.js';
import { ORDINALS, SMALL_NUMBERS } from './data/number-words.js';
import { CHECK_MARK } from './data/digits.js';
import { liveRegion } from './live-region.js';
import { lookFor } from './looks.js';
import { nameInWords } from './narration-words.js';
import { termWords } from './notation.js';
import { drawBodySVG, drawNumberSVG } from './small-dice.js';
import { boundsOfRoll } from './statistics.js';
import { keptOf } from './terms.js';
import { signed, sumBy } from './util.js';

const SPACE = '\u00a0'; // that does not break the line

// Makes a span.
function makeSpan(className, text) {
  const element = doc.createElement('span');
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

// Sets an attribute, or removes it for null. One that would not change is left alone, so a screen reader
// hears nothing twice.
function setAttribute(element, name, value) {
  if (value === null) element.removeAttribute(name);
  else if (element.getAttribute(name) !== value) element.setAttribute(name, value);
}

// Which die of the group this is: “, second of three”.
function placeWords(i, count) {
  if (count < 2) return '';
  if (count > 10) return ', ' + (i + 1) + ' of ' + count;
  return ', ' + ORDINALS[i] + ' of ' + SMALL_NUMBERS[count];
}

/**
 * Has this small die a number?
 * @param {object} unit
 * @returns {boolean}
 */
export const isSet = unit => unit.values !== null;

/**
 * What a small die is called: “d6”, or “12 d6” when many dice share it.
 * @param {object} unit
 * @returns {string}
 */
export const unitName = unit => (unit.count > 1 ? termWords(unit.term) : 'd' + unit.term.sides);

/**
 * Adds up the dice that are kept.
 * @param {number[]} values
 * @param {boolean[]|null} kept null for all of them
 * @returns {number}
 */
export const sumOfKept = (values, kept) => sumBy(values, (value, i) => (!kept || kept[i] ? value : 0));

/** Builds and paints the elements of a roll. */
export class RollMarkup {
  /**
   * @param {object} match as findRolls() gives it, with the whole `text` it was found in
   * @param {object} options
   */
  constructor(match, options) {
    this.match = match;
    this.roll = match.parsed;
    this.isManual = options.mode === 'manual';
    this.name = nameInWords(this.roll);
    this.element = makeSpan('kdice');
    this.units = []; // the small dice
    this.element.setAttribute('role', 'group');
    this.element.setAttribute('aria-label', this.name);
    this.element.dataset.mode = options.mode;
    if (options.showNotation) this.element.dataset.notation = '';
    this.addTerms(options.look);
    this.addTotal(options.total);
  }

  // Adds the terms, with the text of the page between them. The brackets of the long notation are left out.
  addTerms(look) {
    const { element, match, roll } = this;
    const { text } = match;
    const end = roll.tree ? match.end - 2 : match.end;
    let at = roll.tree ? match.index + 2 : match.index;
    for (const term of roll.terms) {
      if (term.kind !== 'dice') continue;
      if (term.index > at) element.append(text.slice(at, term.index));
      at = term.end;
      this.addDice(term, look);
    }
    if (at < end) element.append(text.slice(at, end));
  }

  // Adds the dice of one term. Many dice share one small die, and the words beside it say which dice they
  // are.
  addDice(term, look) {
    const { element, units } = this;
    const isShared = term.count > MAX_SINGLE;
    const source = makeSpan('kdice-src');
    const siblings = [];
    source.setAttribute('aria-hidden', 'true');
    element.append(source);
    for (let i = 0; i < (isShared ? 1 : term.count); i++) {
      const unit = {
        term,
        count: isShared ? term.count : 1,
        look: lookFor(term.type, look),
        ...this.makeButton(term, isShared),
        source, // the notation, for copying and printing
        siblings, // all units of the term, this one included
        words: null,
        values: null, // the numbers of its dice
        chains: null, // and how they came about, in the long notation
        kept: null, // which of them count, in the long notation
        flight: null, // the throw it is in
        isDropped: null,
        isColorBlind: undefined,
        text: undefined
      };
      siblings.push(unit);
      units.push(unit);
      element.append(unit.button);
      if (!isShared) continue;
      unit.words = makeSpan('kdice-many');
      unit.words.setAttribute('aria-hidden', 'true');
      element.append(SPACE, unit.words);
    }
  }

  // Makes the button of a small die, with an empty drawing in it.
  makeButton({ count, sides, type }, isShared) {
    const button = doc.createElement('button');
    const art = svgElement('svg', { viewBox: '0 0 24 24', class: 'kdice-svg', focusable: 'false' });
    button.type = 'button';
    button.className = 'kdice-die';
    // One press rolls the whole group outside manual mode, so the group is one stop for the Tab key.
    if (!this.isManual && this.units.length) button.tabIndex = -1;
    // Only a pointer sees this title. Screen readers have the name of the button.
    const face = makeSpan('');
    face.title = (isShared ? count : '') + 'd' + sides + (type ? ' ' + type : '');
    face.setAttribute('aria-hidden', 'true');
    face.append(art);
    button.append(face);
    return { button, art };
  }

  // Adds the total, with room for the widest there can be, so that the sentence does not move when the dice
  // land.
  addTotal(wanted) {
    const { roll, element, isManual } = this;
    this.total = makeSpan('kdice-total');
    this.hasTotal = wanted === true || (wanted === 'auto' && (roll.terms.length > 1 || roll.count > 1));
    this.unknown = '?';
    if (!this.hasTotal) return;
    const widest = Math.max(
      ...boundsOfRoll(roll).map(bound => {
        const shown = Number.isFinite(bound) ? Math.round(bound) : roll.count * 100;
        return signed(roll.tree ? shown : bound).length;
      })
    );
    const room = Math.max(widest + 1.9, isManual ? String(roll.count).length + 4.4 : 0);
    this.unknown = '?'.repeat(widest);
    this.total.style.setProperty('min-width', room + 'ch');
    element.append(SPACE, this.total);
  }

  // Which dice of a term count, once all of them have numbers. Null when nothing was left out.
  keptIn({ term, siblings, kept }) {
    if (!siblings.every(isSet)) return null;
    if (this.roll.tree) return kept ? siblings.flatMap(unit => unit.kept || [true]) : null;
    if (!term.keep) return null;
    return keptOf(
      term,
      siblings.flatMap(unit => unit.values)
    );
  }

  /**
   * Paints one small die.
   * @param {object} unit
   * @param {boolean} isColorBlind
   */
  paintUnit(unit, isColorBlind) {
    const isShared = unit.count > 1;
    const kept = this.keptIn(unit);
    const isDropped = !!kept && !isShared && !kept[unit.siblings.indexOf(unit)];
    const sum = isSet(unit) ? sumOfKept(unit.values, isShared ? kept : null) : '';
    this.paintArt(unit, sum, isDropped, isColorBlind);
    this.paintNames(unit, sum, isDropped);
    this.paintWords(unit, sum);
  }

  // Draws the die, unless it shows all of this already.
  paintArt(unit, sum, isDropped, isColorBlind) {
    const { art, look, term } = unit;
    const number = unit.count > 1 ? CHECK_MARK : signed(sum);
    const shown = isSet(unit) ? number : '';
    const text = shown + (isDropped ? '-' : '');
    const isSame = unit.isColorBlind === isColorBlind && unit.isDropped === isDropped && unit.text === text;
    if (isSame) return;
    if (isColorBlind) drawColorBlindSVG(art, term.sides, term.type, shown, isDropped);
    else {
      art.removeAttribute('data-solid');
      const isBodyNew = unit.isColorBlind || unit.isDropped !== isDropped;
      if (isBodyNew) drawBodySVG(art, term.sides, look, isDropped);
      drawNumberSVG(art, look, shown, isDropped);
    }
    Object.assign(unit, { isColorBlind, isDropped, text });
  }

  // Names the button. The place in the group stays in the name, so every die can be told apart and called by
  // voice.
  paintNames(unit, sum, isDropped) {
    const { button, term } = unit;
    const place = placeWords(this.units.indexOf(unit), this.units.length);
    const type = term.type ? ', ' + term.type : '';
    let name = 'Roll ' + (this.isManual ? unitName(unit) + place + type : this.name + place);
    if (isSet(unit)) {
      let dropped = isDropped ? ', dropped' : '';
      if (unit.count > 1 && term.keep) dropped = ', ' + (term.count - term.keep.count) + ' dropped';
      name = unitName(unit) + ' rolled ' + sum + place + type + dropped;
    }
    setAttribute(button, 'aria-label', name);
    const hint = isSet(unit) ? liveRegion().hints[this.isManual ? 'one' : 'all'] : null;
    setAttribute(button, 'aria-describedby', hint);
  }

  // Writes the words beside a shared die, or the hidden notation with what the dice showed.
  paintWords({ term, siblings, values, words, source }, sum) {
    if (words) {
      const text = termWords(term) + (values && !this.hasTotal ? ' = ' + sum : '');
      if (words.textContent !== text) words.textContent = text;
      return;
    }
    let shown = '';
    if (siblings.every(isSet)) {
      if (siblings.length > 1) shown = ' (' + siblings.map(unit => unit.values[0]).join(', ') + ')';
      else if (!this.hasTotal) shown = ' (' + sum + ')';
    }
    source.textContent = this.match.text.slice(term.index, term.end) + shown;
  }

  /**
   * Paints everything.
   * @param {boolean} isColorBlind
   * @param {object} state
   * @param {number} state.left how many dice have no number yet
   * @param {boolean} state.isMoving
   * @param {number} state.sum the total once none is left
   */
  paint(isColorBlind, { left, isMoving, sum }) {
    const { element, total, isManual } = this;
    for (const unit of this.units) this.paintUnit(unit, isColorBlind);
    const atRest = left ? 'unset' : 'set';
    element.dataset.state = isMoving ? 'rolling' : atRest;
    if (!left) total.textContent = '= ' + signed(sum);
    else total.textContent = isManual ? '(' + left + ' left)' : '= ' + this.unknown;
    setAttribute(total, 'aria-hidden', left && !isManual ? 'true' : null);
  }
}
