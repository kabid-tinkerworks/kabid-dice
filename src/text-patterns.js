// The patterns that read dice notation, and those that judge the text around it.

import { DAMAGE_TYPES } from './data/damage-types.js';

/** How many characters are judged on each side of a roll in text. */
export const WINDOW = 160;

// The damage types, for use inside another pattern.
const TYPE_CHOICE = DAMAGE_TYPES.join('|');

const LETTER = '\\p{L}\\p{N}\\p{M}_';
const NAMED = '(?:' + TYPE_CHOICE + ')';
const ONE_MORE = '(?:an?\\s+|another\\s+|an\\s+(?:extra|additional)\\s+|(?:extra|additional)\\s+)?';

const pattern = source => new RegExp(source, 'iu');

/** The parts of the short notation. All are matched at one place, with matchAt(). */
export const NOTATION = {
  space: /\s*/y,
  sign: /[+\-−]/y,
  dice: /(\d*)d(%|\d+)/iy,
  keep: /(kh|kl|dh|dl|k)(\d*)(?!\w)/iy,
  advantage: /\s*(?:with\s+)?(advantage|disadvantage|adv|dis)(?!\w)/iy,
  number: /\d+(?![\w%]|[.,]\d)/y,
  type: new RegExp('\\s*\\b(' + TYPE_CHOICE + ')\\b(?:\\s+damage\\b)?', 'iy')
};

/** What stands around a roll in ordinary text. */
export const TEXT = {
  // The damage, or only the word for it.
  typed: pattern('^\\s*(?:' + NAMED + '\\b(?:\\s+damage\\b)?|damage\\b)'),

  // What may not stand in front of an expression.
  touching: pattern(
    '(?:[' +
      LETTER +
      '#@$£€%&=~±<>≤≥\\\\^*×·÷]|\\d[.,:]|[' +
      LETTER +
      ']\\.|[-+\\u2010-\\u2015\\u2212]|\\d\\s*(?:\\.{2,}|…))$'
  ),
  // “2d6 + 4 / 2d8 + 4”: one or the other.
  dicePair: pattern('d(?:%|\\d+)(?:\\s*[-+\\u2212]\\s*\\d+)?\\s*/\\s*$'),
  bullet: pattern('^\\s*[-*\\u2013\\u2014]$'),
  wordDash: pattern('[\\p{L}.!?;:,"”’]\\s*[\\u2013\\u2014]$'),
  wordEquals: pattern('\\p{L}\\s*=$'),
  openEnd: pattern('(?:[-+\\u2010-\\u2015\\u2212×*÷/^=<>≤≥±~]|[\\d)\\]]\\s*·|(?:^|[\\s\\d)\\]])x)$'),
  openWord: pattern('(?:^|[^' + LETTER + '])(plus|minus|times|multiplied by|divided by)$'),
  plusFirst: pattern('^\\s*plus$'),
  // “… piercing damage plus” or “… piercing damage +”: a new amount begins.
  amountBefore: pattern('(?:' + NAMED + '|damage)\\s*(?:[,;]\\s*)?(?:\\+|plus)$|\\p{L}[,;]\\s*plus$'),
  average: pattern('(\\d+)\\s*$'),
  printedBefore: pattern('(\\d+)\\s*(\\([^()]*\\))\\s*(?:[,;]\\s*)?(?:\\+|plus)$'),
  unknownBefore: pattern('[-+×*÷/\\u2212]\\s*[\\p{L}\\s]{1,40}$'),

  // What may not follow it and its damage type.
  joined: pattern(
    '^(?:[' +
      LETTER +
      "%°#@$£€&~\\\\]|['’]\\p{L}|[.,:]\\d|\\.\\p{L}|(?:\\.{2,}|…)\\s*[\\dd]|[-\\u2010\\u2011\\u2013]\\p{L}|\\*+(?:[" +
      LETTER +
      '(]|\\s*\\d))'
  ),
  operator: pattern(
    '^(?:\\s*(?:[-+×÷^=<>≤≥±~\\u2212]|x\\s*[\\d(]|[·\\u2010-\\u2015]\\s*[\\d(]|\\(\\s*[x×*]|d\\d)|\\s+(?:\\*|x\\s))'
  ),
  slash: pattern('^\\s*/\\s*\\d'),
  slashDice: pattern('^\\s*/\\s*\\d*d(?:%|\\d)'),
  word: pattern('^,?\\s+(?:plus|minus|times|multiplied|divided)\\b'),
  amountAfter: pattern('^\\s*[,;]?\\s*(?:\\+|plus\\b)\\s*' + ONE_MORE + '(?=\\d*d(?:%|\\d)|\\d+\\s*\\()'),
  // “2d6 fire - a save halves it”: the damage is named, so the hyphen is a dash.
  remark: pattern('^\\s+-\\s+\\p{L}'),
  // Words that change which dice count.
  changes: pattern(
    '^[\\s,;(]*(?:(?:and|then|but)\\s+)*(?:(?:with|at)\\s+)?(?:(?:dis)?advantage|re-?roll(?:ing)?)\\b'
  ),
  // After “2d6 - 10”: a distance or a class, so the hyphen was a dash.
  notMinus: pattern(
    '^\\s*(?:-\\s*)?(?:feet|foot|ft|yards?|miles?|metres?|meters?|squares?|km|m|targets?|creatures?|dc|ac)\\b'
  ),
  // The start of a line that carries on a sum from the line above.
  carriesOn: pattern('^\\s*(?:[+×÷=<>\\u2212]|[-*/](?:\\d|\\s\\d+(?![\\dd]))|(?:plus|minus|times)\\b)')
};

/**
 * Matches a sticky pattern at one place in a text.
 * @param {RegExp} sticky
 * @param {string} text
 * @param {number} at
 * @returns {string[]|null}
 */
export function matchAt(sticky, text, at) {
  sticky.lastIndex = at;
  return sticky.exec(text);
}
