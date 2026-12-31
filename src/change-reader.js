// Reads the changes behind a pool of dice or a group in the long notation: keep and drop, rerolls, exploding
// dice, limits and successes, in signs and in words.

import { isQuestionAhead } from './choice-reader.js';
import { FACE_PLURALS, SMALL_NUMBERS } from './data/number-words.js';
import { MESSAGES } from './data/messages.js';
import { CHANGE_SIGNS, CHANGE_WORDS, SAME_COMPARISON } from './long-patterns.js';
import { FATE } from './data/limits.js';
import { facesOf, highestFace, keeps, passes } from './tree.js';

const MAX_CHANGES = 12;

const isEqual = n => ({ op: '=', n });

// The face that is rolled again when none is named.
const lowestFace = sides => (sides === FATE ? -1 : 1);

/**
 * A number in digits or words. Null when nothing is written.
 * @param {string|undefined} word
 * @returns {number|null}
 */
export function numberOf(word) {
  if (word === undefined || word === '') return null;
  return /^\d+$/.test(word) ? Number(word) : SMALL_NUMBERS.indexOf(word.toLowerCase());
}

// The face a plural such as “sixes” means.
const faceOfPlural = plural => Number(Object.keys(FACE_PLURALS).find(n => FACE_PLURALS[n] === plural));

// Reads a face in words: “6”, “sixes”, “each 1”, “9 or higher”, “2 or less”, “5+”. Null when there is none.
function readFace(reader) {
  const match = reader.eat(CHANGE_WORDS.face);
  if (!match) return null;
  const [, digits, plural, more] = match;
  let op = '=';
  if (more) op = /less|lower|fewer|under|below/i.test(more) ? '<=' : '>=';
  return { op, n: digits ? Number(digits) : faceOfPlural(plural.toLowerCase()) };
}

/**
 * Reads “>5”, “<=2” or “=6”. In this place > and < take the number in, unless the reader is strict.
 * @param {object} reader a LongReader
 * @param {string} [bareOp] what a number without a sign means, where one may stand
 * @returns {{op: string, n: number}|null}
 */
export function readTest(reader, bareOp) {
  if (isQuestionAhead(reader)) return null;
  const match = reader.eat(CHANGE_SIGNS.comparison);
  if (!match) {
    const bare = bareOp ? reader.eat(CHANGE_SIGNS.bareNumber) : null;
    return bare && { op: bareOp, n: Number(bare[1]) };
  }
  const sign = match[1];
  const n = Number(match[2]);
  if (sign === '>') return { op: '>=', n: reader.strict ? n + 1 : n };
  if (sign === '<') return { op: '<=', n: reader.strict ? n - 1 : n };
  return { op: SAME_COMPARISON[sign] || sign, n };
}

// Adds a rule that keeps or drops some dice. Without a number it is one.
const addPick = (node, which, n) => node.picks.push({ which, n: n === null ? 1 : n });

// Rolls a pool of one die with more dice, of which one counts.
function addExtraDice(reader, pool, extra, isHigh) {
  pool.count += extra;
  reader.dice += extra;
  pool.edge = extra === 1;
  addPick(pool, isHigh ? 'kh' : 'kl', 1);
}

// Each function below reads one kind of change into a pool or a group and returns whether it was there.

// “keep the best 3”, “drop lowest”.
function keepInWords(reader, node) {
  const match = reader.eat(CHANGE_WORDS.keep);
  if (!match) return false;
  const [, verb, sideBefore, number, sideAfter] = match;
  const drops = /^(?:drop|lose)/i.test(verb);
  const side = sideBefore || sideAfter || (drops ? 'lowest' : 'highest');
  const isHigh = /^(?:h|b)/i.test(side);
  addPick(node, (drops ? 'd' : 'k') + (isHigh ? 'h' : 'l'), numberOf(number));
  return true;
}

// “with advantage”.
function advantageInWords(reader, pool, start) {
  const match = reader.eat(CHANGE_WORDS.advantage);
  if (!match) return false;
  if (pool.count !== 1) {
    reader.refuse(MESSAGES.advantage, start);
  }
  addExtraDice(reader, pool, 1, /^a/i.test(match[1]));
  return true;
}

// “reroll ones once”.
function rerollInWords(reader, pool) {
  if (!reader.eat(CHANGE_WORDS.reroll)) return false;
  const test = readFace(reader) || isEqual(lowestFace(pool.sides));
  pool.rolls.push({ kind: 'again', once: !!reader.eat(CHANGE_WORDS.once), test });
  return true;
}

// “exploding on 6”.
function explodeInWords(reader, pool) {
  const match = reader.eat(CHANGE_WORDS.explode);
  if (!match) return false;
  let test = isEqual(highestFace(pool.sides));
  if (reader.eat(CHANGE_WORDS.on)) {
    test = readFace(reader) || reader.refuse('Say which face explodes, such as “on 6”.');
  }
  const once = !!reader.eat(CHANGE_WORDS.onlyOnce);
  const less = /^pen/i.test(match[1]) || reader.eat(CHANGE_WORDS.lessOne) ? 1 : 0;
  pool.rolls.push({ kind: 'more', way: /^(?:c|pi)/i.test(match[1]) ? 'pile' : 'add', less, once, test });
  return true;
}

// “each at least 2”.
function limitInWords(reader, pool) {
  const match = reader.eat(CHANGE_WORDS.limit);
  if (!match) return false;
  pool[/least|min/i.test(match[1]) ? 'low' : 'high'] = Number(match[2]);
  return true;
}

// “count successes on 8 or higher”.
function countInWords(reader, pool) {
  if (pool.count1 || !reader.eat(CHANGE_WORDS.count)) return false;
  reader.eat(CHANGE_WORDS.successes);
  const evenOrOdd = reader.eat(CHANGE_WORDS.evenOrOdd);
  if (evenOrOdd) pool.count1 = { op: evenOrOdd[1].toLowerCase() };
  else {
    pool.count1 = readFace(reader) || reader.refuse('Say what to count, such as “count 8 or higher”.');
  }
  return true;
}

// “less each 1”, behind a count.
function failuresInWords(reader, pool) {
  if (!pool.count1 || pool.fail || !reader.eat(CHANGE_WORDS.takeOff)) return false;
  pool.fail = readFace(reader);
  return true;
}

// 1d20A2 and 1d20D: with more dice, of which the highest or the lowest counts.
function extraDice(reader, pool) {
  const match = pool.count === 1 && reader.eat(CHANGE_SIGNS.extraDice);
  if (!match) return false;
  addExtraDice(reader, pool, match[2] ? Number(match[2]) : 1, match[1] === 'A');
  return true;
}

// Counts the even or the odd dice.
function countEvenOrOdd(reader, pool) {
  for (const op of ['even', 'odd']) {
    if (reader.eat(CHANGE_SIGNS[op])) {
      pool.count1 = { op };
      return true;
    }
  }
  return false;
}

// ! !! !p !o, x and xo, e and ie. An x after a blank is a multiplication.
function explode(reader, pool, start) {
  if (reader.at > start && /x/i.test(reader.text[reader.at] || '')) return false;
  const match = reader.eat(CHANGE_SIGNS.explode);
  if (!match) return false;
  const sign = match[1].toLowerCase();
  const test = readTest(reader, '=') || isEqual(highestFace(pool.sides));
  pool.rolls.push({
    kind: 'more',
    way: sign.startsWith('!!') ? 'pile' : 'add',
    less: sign.endsWith('p') ? 1 : 0,
    once: sign.endsWith('o'),
    test
  });
  return true;
}

// r, rr and ro.
function reroll(reader, pool) {
  const match = reader.eat(CHANGE_SIGNS.reroll);
  if (!match) return false;
  const test = readTest(reader, '=') || isEqual(lowestFace(pool.sides));
  pool.rolls.push({ kind: 'again', once: /o/i.test(match[1] || ''), test });
  return true;
}

// mi2: no die counts less than 2.
function least(reader, pool) {
  const match = reader.eat(CHANGE_SIGNS.least);
  if (match) pool.low = Math.max(pool.low === null ? -Infinity : pool.low, Number(match[1]));
  return !!match;
}

// ma5: no die counts more than 5.
function most(reader, pool) {
  const match = reader.eat(CHANGE_SIGNS.most);
  if (match) pool.high = Number(match[1]);
  return !!match;
}

// s, sa and sd: the order in which the dice are told.
function sortDice(reader, pool) {
  const match = reader.eat(CHANGE_SIGNS.sort);
  if (match) pool.sort = /d/i.test(match[1] || '') ? 'down' : 'up';
  return !!match;
}

// cs and cf mark a critical success or failure. They change nothing in the total.
function critical(reader, pool) {
  const match = reader.eat(CHANGE_SIGNS.critical);
  if (!match) return false;
  const isSuccess = /s/i.test(match[1]);
  const usual = isEqual(isSuccess ? highestFace(pool.sides) : 1);
  pool[isSuccess ? 'crit' : 'fumble'] = readTest(reader, '=') || usual;
  return true;
}

// kh, kl, dh and dl, also written k, d, ph and pl.
function keep(reader, node) {
  const match = reader.eat(CHANGE_SIGNS.keep);
  if (!match) return false;
  let which = match[1].toLowerCase().replace('p', 'd');
  if (which === 'k') which = 'kh';
  if (which === 'd') which = 'dl';
  addPick(node, which, numberOf(match[2]));
  return true;
}

// t7: a success is 7 or more.
function target(reader, node) {
  const match = reader.eat(CHANGE_SIGNS.target);
  if (match) node.count1 = { op: '>=', n: Number(match[1]) };
  return !!match;
}

// f1: each 1 takes a success away.
function failures(reader, node) {
  if (!node.count1 || !reader.eat(CHANGE_SIGNS.failures)) return false;
  node.fail = readTest(reader, '=') || reader.refuse('Add a number after f, such as f1.');
  return true;
}

// >=5: counts what passes.
function countPassing(reader, node) {
  const test = node.count1 ? null : readTest(reader);
  if (test) node.count1 = test;
  return !!test;
}

// The order matters: the first that fits is taken.
const POOL_WORDS = [
  advantageInWords,
  rerollInWords,
  explodeInWords,
  limitInWords,
  countInWords,
  failuresInWords
];
const POOL_SIGNS = [extraDice, countEvenOrOdd, explode, reroll, least, most, sortDice, critical];
const SHARED_SIGNS = [keep, target, failures, countPassing];

// Reads one change. Returns false when there is none here.
function readChange(reader, node, isGroup) {
  const start = reader.at;
  reader.skipSpace();
  if (isQuestionAhead(reader)) return false; // 1d6 != 6 ? … is not an exploding die
  const tryAll = list => list.some(read => read(reader, node, start));
  if (keepInWords(reader, node)) return true;
  if (!isGroup) {
    if (tryAll(POOL_WORDS)) return true;
    // A word after a blank is a word, not a row of signs: “5d6 dro” is not finished yet.
    const next = reader.text.slice(reader.at, reader.at + 4);
    if (reader.at > start && /^(?!even|odd|min|max)[a-z]{3}/i.test(next)) {
      reader.at = start;
      return false;
    }
    if (tryAll(POOL_SIGNS)) return true;
  }
  if (tryAll(SHARED_SIGNS)) return true;
  reader.at = start;
  return false;
}

// Refuses rules that would never end.
function checkRolls(reader, pool) {
  const faces = facesOf(pool.sides);
  for (const { kind, once, test } of pool.rolls) {
    if (once || !faces.every(value => passes(test, value))) continue;
    const what = kind === 'more' ? 'explodes' : 'is rolled again';
    reader.refuse('Every face ' + what + ', so this roll would never end.', pool.index);
  }
  if (pool.rolls.filter(rule => rule.kind === 'more').length > 1) {
    reader.refuse('Use one kind of exploding for each pool.', pool.index);
  }
}

/**
 * Reads all changes behind a pool or a group and checks that they make sense together.
 * @param {object} reader a LongReader
 * @param {object} node a pool, or a group when `isGroup` is set
 * @param {boolean} isGroup
 */
export function readChanges(reader, node, isGroup) {
  while (readChange(reader, node, isGroup)) {
    if (node.picks.length + (node.rolls || []).length > MAX_CHANGES) {
      reader.refuse('Too many changes to one pool of dice.');
    }
  }
  if (!isGroup) checkRolls(reader, node);
  let left = node.count;
  if (isGroup) left = node.items.length === 1 ? Infinity : node.items.length;
  for (const { which, n } of node.picks) {
    if (!n || (keeps(which) ? n > left : n >= left)) {
      reader.refuse('That does not fit. Keep at least one die, and no more than you roll.', node.index);
    }
    left = keeps(which) ? n : left - n;
  }
}
