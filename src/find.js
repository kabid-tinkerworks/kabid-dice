// Finds dice notation in ordinary text.
//
// The rule is to replace a whole expression or nothing. Whatever touches the dice is judged as well, and when
// it could belong to the sum but cannot be read, all of it stays text.
//
// Printed damage has a shape of its own, “7 (1d8 + 3) piercing damage plus 4 (1d8) poison damage”: a number
// that is the average of the dice in the brackets behind it. That number is never part of a sum. Two such
// amounts, or two amounts that each name their damage, are two rolls.

import { MAX_DICE, MAX_IN_TEXT } from './data/limits.js';
import { attempt, fail } from './errors.js';
import { readLong } from './long-reader.js';
import { breaksSum, diceInBrackets, finishTerms, readTerms } from './notation.js';
import { choosesDice } from './sentence.js';
import { optionsOf, settings } from './settings.js';
import { isAverage } from './terms.js';
import { NOTATION, TEXT, WINDOW, matchAt } from './text-patterns.js';
import { sumBy } from './util.js';

// Does the text end in an operator?
const endsOpen = text => TEXT.openEnd.test(text) || TEXT.openWord.test(text);

// Is a number the average of the dice in the brackets at the start of a text?
function isAverageOf(number, text) {
  const dice = diceInBrackets(text.slice(0, WINDOW));
  return !!dice && isAverage(number, dice);
}

// Can a roll begin behind this text? `isPrinted` says that its own average stands in front of it.
function isClearBefore(before, isPrinted) {
  const text = before.replace(/\s+$/, '');
  if (!text) return true;
  if (text.length === before.length) {
    return text.endsWith('/') ? TEXT.dicePair.test(text) : !TEXT.touching.test(text);
  }
  const { bullet, wordDash, wordEquals, dicePair, amountBefore, plusFirst } = TEXT;
  const isBreak = [bullet, wordDash, wordEquals, dicePair, amountBefore, plusFirst].some(p => p.test(text));
  if (isBreak || !endsOpen(text)) return true;
  const other = isPrinted && TEXT.printedBefore.exec(text);
  return !!other && isAverageOf(other[1], other[2]);
}

// Can a roll end in front of this text? When the damage is named (`isTyped`) another amount may follow.
// Without a name both need their printed averages.
function isClearAfter(after, isTyped, isPrinted) {
  if (TEXT.joined.test(after) || TEXT.changes.test(after)) return false;
  const next = (isTyped || isPrinted) && TEXT.amountAfter.exec(after);
  if (next) {
    const rest = after.slice(next[0].length);
    const number = /^\d+(?=\s*\()/.exec(rest);
    return number ? isAverageOf(number[0], rest.slice(number[0].length)) : isTyped;
  }
  if (isTyped && TEXT.remark.test(after)) return true;
  if (TEXT.operator.test(after)) return false;
  if (TEXT.slash.test(after) && !TEXT.slashDice.test(after)) return false;
  return !TEXT.word.test(after);
}

// Is the expression complete here, inside its brackets and outside them? Takes over a damage type that names
// all of it.
function standsAlone(text, from, end, terms) {
  // Where more text was cut off, a letter stands for it.
  let before = (from > WINDOW ? 'a' : '') + text.slice(Math.max(0, from - WINDOW), from);
  let after = text.slice(end, end + WINDOW);
  let isTyped = false;
  let isPrinted = false;
  const readType = () => {
    const typed = TEXT.typed.exec(after);
    if (!typed) return null;
    isTyped = true;
    const type = matchAt(NOTATION.type, after, 0);
    after = after.slice(typed[0].length);
    return type && type[1].toLowerCase();
  };
  readType();
  while (isClearBefore(before, isPrinted) && isClearAfter(after, isTyped, isPrinted)) {
    const isInBrackets = /[(\[]$/.test(before) && /^\s*[)\]]/.test(after);
    if (!isInBrackets) return true;
    before = before.slice(0, -1);
    after = after.replace(/^\s*[)\]]/, '');
    const number = TEXT.average.exec(before);
    if (number) {
      const ahead = before.slice(0, number.index);
      if (isAverage(number[1], terms)) {
        before = ahead;
        isPrinted = true;
      } else if (endsOpen(ahead.replace(/\s+$/, ''))) return false; // “+ 9 (1d4)” adds up to nothing we know
    }
    // “(2d6 + 3) fire” names the whole roll
    const type = readType();
    for (const term of type ? terms : []) term.type = term.type || type;
  }
  return false;
}

// Moves a match and all its terms along by a number of characters.
function moveMatch(match, by) {
  for (const term of match.parsed.terms) {
    term.index += by;
    term.end += by;
  }
  match.index += by;
  match.end += by;
  return match;
}

// Finds [[ … ]], which marks a roll in any notation. `spans` are the places of all such brackets, readable or
// not.
function findMarked(text) {
  const spans = [];
  const matches = [];
  for (const { 0: source, index } of text.matchAll(/\[\[([^[\]]{1,200}(?:\[[^[\]]*\][^[\]]*)*)\]\]/g)) {
    spans.push([index, index + source.length]);
    const { value: parsed } = attempt(() => readLong(source, settings.strict));
    if (!parsed || parsed.tree.kind === 'sets') continue;
    if (parsed.terms.some(term => term.count > MAX_IN_TEXT)) continue;
    matches.push(moveMatch({ index: 0, end: source.length, source, parsed }, index));
  }
  return { spans, matches };
}

// Where the sum around some dice begins: plain numbers added up in front belong to it, as in “10 + 2d6”. −1
// when what stands there cannot be read.
function startOfSum(text, dice) {
  let from = dice;
  const behind = length => text.slice(Math.max(0, from - WINDOW), from - length);
  for (;;) {
    // A hyphen there is as often a dash, so it does not count.
    const number = /(\d+)\s*([+−])\s*$/.exec(behind(0));
    if (!number || breaksSum(number[0], number[2])) break;
    from -= number[0].length;
  }
  // A sign that touches the first number belongs to it, unless something to add to stands before the sign.
  // The minus sign is never a dash, so it may stand apart.
  const sign = /(?:^|[\s(\[])([-+−])$/.exec(behind(0)) || /(?:^|[\s(\[])(−[^\S\n]+)$/.exec(behind(0));
  if (!sign) return from;
  const ahead = behind(sign[1].length);
  if (/[\d)\]%]\s*$/.test(ahead) || TEXT.unknownBefore.test(ahead)) return -1;
  return from - sign[1].length;
}

// Is it a single die without a number, such as “d20”? In a text that is mostly the name of a thing.
const isBareDie = terms => {
  const [term] = terms;
  return terms.length === 1 && term.bare && !term.keep && !term.type;
};

// Finds the rolls in one line. `left` and `right` are the text around it and are only read, never matched.
function findInLine(line, allowsBare, left, right) {
  const text = left + line + right;
  const base = left.length;
  const { spans, matches } = findMarked(line);
  const dicePattern = /\d*d(?:%|\d+)/gi;
  for (let found = dicePattern.exec(text); found; found = dicePattern.exec(text)) {
    const place = found.index - base;
    const span = spans.find(([start, end]) => place >= start && place < end);
    if (span) {
      dicePattern.lastIndex = base + span[1];
      continue;
    }
    const from = startOfSum(text, found.index);
    if (from < 0) continue;
    const { terms, end } = readTerms(text, from, false);
    const dice = terms.filter(term => term.kind === 'dice');
    if (!dice.length) continue;
    dicePattern.lastIndex = Math.max(end, dicePattern.lastIndex);
    if (from < base || end > base + line.length || !standsAlone(text, from, end, terms)) continue;
    const isSystem = /^\s+system\b/i.test(text.slice(end, end + WINDOW)); // “the d20 system”
    if (isBareDie(terms) && (!allowsBare || isSystem)) continue;
    if (dice.some(term => term.count > MAX_IN_TEXT) || sumBy(dice, term => term.count) > MAX_DICE) continue;
    const match = { index: from, end, source: text.slice(from, end), parsed: finishTerms(terms, line) };
    matches.push(moveMatch(match, -base));
  }
  return matches.sort((a, b) => a.index - b.index);
}

// Is a roll one half of a sum that goes on over the end of the line? Then both halves stay text.
function isHalfOfSum(match, before, after, above, below) {
  const goesOn = !after.replace(TEXT.typed, '').trim() && TEXT.carriesOn.test(below);
  const cameFrom = !before.trim() && /^[-+−]/.test(match.source) && /[\d%)\]]\s*$/.test(above);
  return goesOn || cameFrom;
}

// For a text with nothing around it.
const ALONE = { before: '', after: '', above: '', below: '', lines: false };

/**
 * Finds the rolls in a text.
 * @param {string} text
 * @param {boolean} allowsBare whether a single “d20” counts
 * @param {object} around what stands beside this text on screen but in other elements: `before` and `after`
 *   on the same line, `above` and `below` on the next ones. `lines` says that line breaks in the text itself
 *   are shown.
 * @returns {{index: number, end: number, source: string, parsed: object}[]}
 */
export function findRolls(text, allowsBare, around) {
  // Where line breaks show, each line is read alone, except that a line starting with a plus goes on from the
  // one above.
  const lines = around.lines ? text.split(/\n(?![^\S\n]*\+)/) : [text];
  const matches = [];
  let start = 0;
  lines.forEach((line, i) => {
    const isFirst = i === 0;
    const isLast = i === lines.length - 1;
    const left = isFirst ? around.before : '';
    const right = isLast ? around.after : '';
    const above = isFirst ? around.above : lines[i - 1];
    const below = isLast ? around.below : lines[i + 1];
    for (const match of findInLine(line, allowsBare, left, right)) {
      const before = left + line.slice(0, match.index);
      const after = line.slice(match.end) + right;
      if (isHalfOfSum(match, before, after, above, below)) continue;
      if (choosesDice(match.parsed, before, after, below)) continue;
      matches.push(moveMatch(match, start));
    }
    start += line.length + 1;
  });
  return matches;
}

/**
 * Finds the dice notation in a string and changes nothing.
 * @param {string} text
 * @param {object} [given] options; only `bare` matters here
 * @returns {{index: number, end: number, source: string, parsed: object}[]}
 */
export function find(text, given) {
  if (typeof text !== 'string') fail('Search a string of text.', text);
  return findRolls(text, optionsOf(given).bare, ALONE);
}
