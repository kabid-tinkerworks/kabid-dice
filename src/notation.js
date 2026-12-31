// The short notation: dice and numbers, added or subtracted, as in “2d6 + 1d4 fire + 3”.
//
// It is read into terms. Each has a sign, its place in the text and a kind: dice with count, sides and keep,
// or a number with its value. A term that names its damage has a type.

import { MAX_DICE, MAX_NUMBER, MAX_TERMS, SIDES } from './data/limits.js';
import { DAMAGE_TYPES } from './data/damage-types.js';
import { MESSAGES } from './data/messages.js';
import { fail } from './errors.js';
import { keptCount } from './terms.js';
import { NOTATION, TEXT, WINDOW, matchAt } from './text-patterns.js';
import { sumBy } from './util.js';

/**
 * Does a sign end the sum because it stands on another line? A sum may wrap onto the next line at a plus. A
 * minus there, or a blank line, is more likely a list or a dash.
 * @param {string} gap the text from the last term to the next
 * @param {string} sign
 * @returns {boolean}
 */
export const breaksSum = (gap, sign) => (sign === '+' ? /\n[^\S\n]*\n/ : /\n/).test(gap);

// The place after any blanks.
const skipSpace = (text, at) => at + matchAt(NOTATION.space, text, at)[0].length;

// The most these terms can come to. A number taken away from less was not meant to be taken away.
const highestTotal = terms =>
  sumBy(terms, term => {
    if (term.kind === 'number') return term.sign * term.value;
    return term.sign * (term.sign < 0 ? 1 : term.sides) * keptCount(term);
  });

// In text a hyphen is a minus only between dice and a number, spaced alike on both sides.
const isMinusInText = (gapBefore, gapAfter, last) => gapBefore === gapAfter && last.kind !== 'number';

// Reads which dice are kept, and returns the place after it, or null.
function readKeep(text, at, term, written, refuse) {
  const keep = matchAt(NOTATION.keep, text, at);
  if (keep) {
    const way = keep[1].toLowerCase();
    const number = keep[2] === '' ? 1 : Number(keep[2]);
    const drops = way[0] === 'd';
    const kept = drops ? term.count - number : number;
    if (number < 1 || kept < 1 || kept > term.count) {
      return refuse(
        '“' + keep[0] + '” does not fit ' + written + '. Keep at least one die and no more than you roll.',
        at
      );
    }
    if (kept < term.count) {
      term.keep = { which: way === 'kl' || way === 'dh' ? 'low' : 'high', count: kept };
      if (drops) term.keep.drop = number;
    }
    return at + keep[0].length;
  }
  const advantage = matchAt(NOTATION.advantage, text, at);
  if (!advantage) return at;
  if (term.count !== 1) return refuse(MESSAGES.advantage, at);
  term.count = 2;
  term.keep = { which: /^a/i.test(advantage[1]) ? 'high' : 'low', count: 1, edge: true };
  return at + advantage[0].length;
}

// Reads dice into a term, and returns the place after them, or null.
function readDice(text, term, match, refuse) {
  const [written, count, sides] = match;
  Object.assign(term, {
    kind: 'dice',
    count: count === '' ? 1 : Number(count),
    sides: sides === '%' ? 100 : Number(sides),
    keep: null,
    bare: count === ''
  });
  if (!SIDES.includes(term.sides)) {
    return refuse('There is no d' + sides + ' here. Use d4, d6, d8, d10, d12, d20 or d100.', term.index);
  }
  if (term.count < 1) return refuse(MESSAGES.noDie, term.index);
  if (term.count > MAX_DICE) return refuse(MESSAGES.tooManyDice, term.index);
  const end = readKeep(text, term.index + written.length, term, written, refuse);
  if (end === null) return null;
  const rest = /^\w+/.exec(text.slice(end));
  if (rest)
    return refuse('Could not read “' + rest[0] + '” after ' + written + '. Try kh, kl, adv or dis.', end);
  return end;
}

// Reads a number into a term, and returns the place after it, or null.
function readNumber(term, match, refuse) {
  Object.assign(term, { kind: 'number', value: Number(match[0]) });
  return term.value > MAX_NUMBER ? refuse(MESSAGES.numberTooLarge, term.index) : term.index + match[0].length;
}

// Refuses what stands where a sign was expected.
function refuseWord(text, at, refuse) {
  const word = /^[^\s+\-]+/.exec(text.slice(at))[0];
  const message = /^[()]/.test(word)
    ? 'Parentheses are not used here. Write the terms with + and −.'
    : 'Could not read “' +
      word +
      '”. Join terms with + or −. Damage types are ' +
      DAMAGE_TYPES.join(', ') +
      '.';
  refuse(message, at);
}

// Says what is missing where a term was expected.
function missingTerm(text, mark) {
  if (!text.trim()) return 'Enter a roll, such as 2d6 + 3.';
  if (mark) return 'Add a die or a number after “' + mark[0] + '”.';
  return 'Start with dice, such as 2d6 or 1d20 + 5.';
}

/**
 * Reads one expression. Strict reading explains what is wrong. Loose reading, for ordinary text, stops at the
 * last complete term it is sure of.
 * @param {string} text
 * @param {number} start where the expression begins
 * @param {boolean} strict
 * @returns {{terms: object[], end: number}} the terms and the place after the last one
 */
export function readTerms(text, start, strict) {
  const terms = [];
  const refuse = (message, at) => {
    if (strict) fail(message, text, at);
    return null;
  };
  let at = start;
  let end = start;
  let untyped = 0; // the first term that still waits for its type
  for (;;) {
    const next = readTerm(text, at, terms, strict, refuse);
    if (!next) break;
    terms.push(next);
    end = next.end;
    at = next.end;
    const type = matchAt(NOTATION.type, text, at);
    if (!type) continue;
    // “1d8 + 3 fire” is all fire. “2d6 + 1d4 fire” names only the d4.
    const first = next.kind === 'number' ? untyped : terms.length - 1;
    for (const term of terms.slice(first)) term.type = type[1].toLowerCase();
    untyped = terms.length;
    at += type[0].length;
  }
  return { terms, end };
}

// Reads the sign and the term at this place. Null when the expression ends before it.
function readTerm(text, at, terms, strict, refuse) {
  const isFirst = !terms.length;
  let start = skipSpace(text, at);
  if (strict && !isFirst && start >= text.length) return null;
  const mark = matchAt(NOTATION.sign, text, start);
  if (mark && terms.length === MAX_TERMS) return refuse(MESSAGES.tooManyTerms, start);
  if (!mark && !isFirst) {
    if (strict) refuseWord(text, start, refuse);
    return null;
  }
  let isHyphen = false;
  if (mark) {
    const signAt = start;
    start = skipSpace(text, signAt + 1);
    if (!strict && !isFirst) {
      if (breaksSum(text.slice(at, start), mark[0])) return null;
      isHyphen = mark[0] === '-';
      if (isHyphen && !isMinusInText(signAt > at, start > signAt + 1, terms[terms.length - 1])) return null;
    }
  }
  const term = { sign: !mark || mark[0] === '+' ? 1 : -1, index: start };
  const dice = matchAt(NOTATION.dice, text, start);
  const number = dice ? null : matchAt(NOTATION.number, text, start);
  if (isHyphen) {
    if (!number || Number(number[0]) >= highestTotal(terms)) return null;
    if (TEXT.notMinus.test(text.slice(start + number[0].length))) return null;
  }
  if (number && !strict && !isFirst) {
    // “+ 4 (1d8)”: the 4 is what the dice behind it make on average, not a bonus.
    const behind = start + number[0].length;
    if (diceInBrackets(text.slice(behind, behind + WINDOW))) return null;
  }
  if (!dice && !number) return refuse(missingTerm(text, mark), start);
  const end = dice ? readDice(text, term, dice, refuse) : readNumber(term, number, refuse);
  if (end === null) return null;
  term.end = end;
  return term;
}

/**
 * Reads “(1d8 + 3)” at the start of a text.
 * @param {string} text
 * @returns {object[]|null} the terms inside, when dice are all there is
 */
export function diceInBrackets(text) {
  const match = /^\s*[(\[]\s*([^()[\]]*?)\s*[)\]]/.exec(text);
  if (!match || !/d(?:%|\d)/i.test(match[1])) return null;
  const inside = match[1];
  const { terms, end } = readTerms(inside, 0, false);
  const type = TEXT.typed.exec(inside.slice(end)) || [''];
  const isAll = end + type[0].length === inside.length;
  return isAll && terms.some(term => term.kind === 'dice') ? terms : null;
}

// Writes the terms so that reading them again gives the same types. A type after a number covers the untyped
// terms before it, so “1d8 + 3 fire” is enough for both. After dice it covers those dice alone.
function writeTerms(terms, writeTerm) {
  const types = terms.map(term => term.type);
  for (let i = 0; i < terms.length; i++) {
    if (!terms[i].type || (i && !terms[i - 1].type)) continue;
    let next = i;
    let last = i;
    while (next < terms.length && terms[next].type === terms[i].type) {
      if (terms[next].kind === 'number') last = next;
      next++;
    }
    for (let k = i; k < last; k++) types[k] = null;
    i = next - 1;
  }
  return terms
    .map((term, i) => {
      const plus = i ? ' + ' : '';
      const minus = i ? ' − ' : '−';
      return (term.sign < 0 ? minus : plus) + writeTerm(term) + (types[i] ? ' ' + types[i] : '');
    })
    .join('');
}

// A term as notation: 4d6kh3.
function termNotation(term) {
  if (term.kind === 'number') return String(term.value);
  const { count, sides, keep } = term;
  const dice = count + 'd' + sides;
  if (!keep) return dice;
  if (keep.drop) return dice + 'd' + (keep.which === 'high' ? 'l' : 'h') + keep.drop;
  return dice + 'k' + keep.which[0] + keep.count;
}

/**
 * A term in words: “4d6 keep highest 3”.
 * @param {object} term
 * @returns {string}
 */
export function termWords(term) {
  if (term.pool) return term.pool.words;
  if (term.kind === 'number') return String(term.value);
  const { count, sides, keep } = term;
  if (keep && keep.edge)
    return '1d' + sides + ' with ' + (keep.which === 'high' ? 'advantage' : 'disadvantage');
  const dice = count + 'd' + sides;
  if (!keep) return dice;
  const number = n => (n > 1 ? ' ' + n : '');
  if (keep.drop) return dice + ' drop ' + (keep.which === 'high' ? 'lowest' : 'highest') + number(keep.drop);
  return dice + ' keep ' + keep.which + 'est' + number(keep.count);
}

/**
 * Checks the terms as a whole and adds what callers want to know.
 * @param {object[]} terms
 * @param {*} input what an error shows as its input
 * @returns {{notation: string, spoken: string, terms: object[], count: number, modifier: number}}
 */
export function finishTerms(terms, input) {
  const dice = terms.filter(term => term.kind === 'dice');
  const count = sumBy(dice, term => term.count);
  if (!dice.length) fail(MESSAGES.noDice, input, 0);
  if (count > MAX_DICE) fail(MESSAGES.tooManyDice, input, 0);
  return {
    notation: writeTerms(terms, termNotation),
    spoken: writeTerms(terms, termWords),
    terms,
    count,
    modifier: sumBy(terms, term => (term.kind === 'number' ? term.sign * term.value : 0))
  };
}
