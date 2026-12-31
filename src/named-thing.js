// Reads what a few words of a sentence name: dice, or another thing.

import { DAMAGE_TYPES } from './data/damage-types.js';
import { SENTENCE_WORDS } from './data/sentence-words.js';

// Makes one pattern for a list of words. An empty word stands for the end of the text.
const wordPattern = words => new RegExp('^(?:' + words.join('|') + ')$');

const EXTRA_WORDS = { end: [''], unitPrefix: DAMAGE_TYPES };

/** For every list in SENTENCE_WORDS the pattern that finds its words. */
export const WORDS = {};
for (const name of Object.keys(SENTENCE_WORDS)) {
  WORDS[name] = wordPattern(
    SENTENCE_WORDS[name]
      .trim()
      .split(/\s+/)
      .concat(EXTRA_WORDS[name] || [])
  );
}

const TOTAL = /^(?:totals?|sums?)$/;

/**
 * Is there a total at this place, such as “totals”?
 * @param {string|undefined} word
 * @returns {boolean}
 */
export const isTotal = word => TOTAL.test(word || '');

/**
 * The words and marks of a text, in small letters.
 * @param {string} text
 * @returns {string[]}
 */
export const wordsOf = text =>
  text.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}'’-]*|[^\s\p{L}\p{N}]/gu) || [];

/**
 * Is this a mark, such as a comma, and not a word?
 * @param {string|undefined} word
 * @returns {boolean}
 */
export const isMark = word => word !== undefined && !/^[\p{L}\p{N}]/u.test(word);

// Notes what one word says about the thing. Returns false when the word does not belong to it.
function readWord(thing, word, next) {
  const isNamed = thing.rank || thing.many || thing.die || thing.face;
  // “the first die is the tens” ends at “is”, “whichever one is higher” does not.
  if (/^(?:is|are|was|were)$/.test(word) && isNamed && (thing.rank || !WORDS.rank.test(next || '')))
    return false;
  // “the higher number to hit”, “choose one to push”: what follows says what it is for.
  if (word === 'to' && (isNamed || thing.pointer)) return false;
  if (WORDS.rank.test(word)) thing.rank = true;
  else if (WORDS.many.test(word)) {
    thing.many = true;
    if (/^(?:\d+|one|two|three|four|five|six)$/.test(word)) thing.number = true;
  } else if (WORDS.pointer.test(word)) {
    thing.pointer = true;
    if (word === 'whichever') thing.whichever = true;
  } else if (WORDS.die.test(word) || (thing.rank && isTotal(word))) thing.die = true;
  else if (WORDS.face.test(word)) thing.face = true;
  else if (WORDS.each.test(word)) {
    if (isNamed || thing.pointer) return false; // “the worst die each time” ends at “each”
    thing.each = true;
  } else return WORDS.filler.test(word);
  return true;
}

// Are dice named a word or two later, as in “the best possible result”?
function isDieSoon(words, at) {
  const soon = words.slice(at, at + 2);
  const end = soon.findIndex(word => isMark(word) || WORDS.end.test(word));
  return (end < 0 ? soon : soon.slice(0, end)).some(word => WORDS.die.test(word));
}

/**
 * Reads what stands at a place in a sentence.
 * @param {string[]} words
 * @param {number} start
 * @returns {object} flags: rank (“the higher”), many (“both”), number (“two”), pointer (“it”), whichever,
 *   die, face (“sixes”), each, other (it is another thing, not dice); and next, the word behind it, '' at a
 *   mark or the end
 */
export function thingAt(words, start) {
  const thing = {
    rank: false,
    many: false,
    number: false,
    pointer: false,
    whichever: false,
    die: false,
    face: false,
    each: false,
    other: false,
    next: ''
  };
  let at = start;
  while (at < words.length && !isMark(words[at]) && readWord(thing, words[at], words[at + 1])) at++;
  thing.next = isMark(words[at]) ? '' : words[at] || '';
  // “lower than 5” and “one hit die” are no choice of dice.
  if (thing.next === 'hit' || (thing.rank && thing.next === 'than')) thing.other = true;
  else if (!thing.die && !WORDS.end.test(thing.next)) {
    // Once dice are named, no later word makes it another thing. This is one, unless dice are named soon.
    const isChoice = thing.rank || thing.many || thing.pointer;
    thing.die = isChoice && isDieSoon(words, at + 1);
    thing.other = !thing.die;
  }
  return thing;
}
