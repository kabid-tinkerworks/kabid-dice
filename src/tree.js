// The tree of a roll in the long notation, and what all its readers share.
//
// parse() gives the tree to the page as `tree`, so the names in it stay as they are. Every node has a `kind`:
//   number  n
//   pool    count dice with these sides; rolls are the rules that throw again or throw more, picks the dice
//           that stay, low and high the limits of a face, count1 the test for a success and fail the one for
//           a failure
//   group   items, with picks, count1 and fail for their totals
//   do      the operation op on a and b; without a it is a minus sign
//   call    the function f of its items
//   sum     a in brackets; with `times` it is a sum of that many equal parts
//   if      a compared with b by op; items are the answers for yes and no
//   test    a compared with a fixed number
//   sets    a rolled n times, each for itself

import { FATE } from './data/limits.js';
import { fail } from './errors.js';
import { roundTo, sumBy } from './util.js';

/** The functions of the long notation. */
export const CALLS = {
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  abs: Math.abs,
  min: Math.min,
  max: Math.max
};

const TESTS = {
  '>=': (value, n) => value >= n,
  '<=': (value, n) => value <= n,
  '=': (value, n) => value === n,
  '!=': (value, n) => value !== n,
  'even': value => value % 2 === 0,
  'odd': value => value % 2 !== 0
};

/**
 * Does a value pass a test?
 * @param {{op: string, n: number}} test
 * @param {number} value
 * @returns {boolean}
 */
export const passes = (test, value) => TESTS[test.op](value, test.n);

/**
 * Compares two totals. They may have fractions, so equal means nearly equal.
 * @param {string} op
 * @param {number} a
 * @param {number} b
 * @returns {boolean}
 */
export function compareTotals(op, a, b) {
  if (op === '>') return a > b;
  if (op === '<') return a < b;
  if (op === '>=') return a >= b;
  if (op === '<=') return a <= b;
  return (op === '=') === Math.abs(a - b) < 1e-9;
}

/**
 * One step of arithmetic.
 * @param {string} op
 * @param {number} a
 * @param {number} b
 * @returns {number}
 */
export function calculate(op, a, b) {
  if ((op === '/' || op === '%') && !b) fail('This roll would divide by zero.');
  if (op === '+') return a + b;
  if (op === '-') return a - b;
  if (op === '*') return a * b;
  if (op === '/') return a / b;
  return op === '%' ? a % b : Math.pow(a, b);
}

/**
 * The highest face of a die, which is the one that explodes.
 * @param {number|string} sides
 * @returns {number}
 */
export const highestFace = sides => (sides === FATE ? 1 : sides);

/**
 * All faces of a die.
 * @param {number|string} sides
 * @returns {number[]}
 */
export const facesOf = sides =>
  sides === FATE ? [-1, 0, 1] : Array.from({ length: sides }, (_, i) => i + 1);

/**
 * A face inside the limits of its pool, such as “each at least 2”.
 * @param {object} pool
 * @param {number} value
 * @returns {number}
 */
export const withinLimits = ({ low, high }, value) =>
  Math.min(high === null ? Infinity : high, Math.max(low === null ? -Infinity : low, value));

/**
 * The rule by which the dice of a pool explode, if they do.
 * @param {object} pool
 * @returns {object|undefined}
 */
export const explosionOf = pool => pool.rolls.find(rule => rule.kind === 'more');

/**
 * What a value adds to the total: itself, or 1 for a success and −1 for a failure where those are counted.
 * @param {object} node a pool or a group
 * @param {number} value
 * @returns {number}
 */
export function scoreOf(node, value) {
  if (!node.count1) return value;
  const failed = node.fail && passes(node.fail, value);
  return (passes(node.count1, value) ? 1 : 0) - (failed ? 1 : 0);
}

/**
 * Does this rule keep what it picks? Otherwise it drops it.
 * @param {string} which kh, kl, dh or dl
 * @returns {boolean}
 */
export const keeps = which => which[0] === 'k';

/**
 * Does this rule pick the highest?
 * @param {string} which kh, kl, dh or dl
 * @returns {boolean}
 */
export const picksHigh = which => which[1] === 'h';

/**
 * Which of some values stay.
 * @param {number[]} values
 * @param {{which: string, n: number}[]} picks
 * @returns {boolean[]}
 */
export function choose(values, picks) {
  let left = values.map((_, i) => i);
  for (const { which, n } of picks) {
    const order = left.slice().sort((i, j) => values[i] - values[j] || j - i);
    const chosen = picksHigh(which) ? order.slice(-n) : order.slice(0, n);
    left = left.filter(i => keeps(which) === chosen.includes(i));
  }
  return values.map((_, i) => left.includes(i));
}

/**
 * The nodes right under a node.
 * @param {object} node
 * @returns {object[]}
 */
export const partsOf = node => [node.a, node.b].concat(node.items || []).filter(Boolean);

/**
 * The first of the equal parts of a sum that repeats.
 * @param {object} node a sum with `times`
 * @returns {object}
 */
export function firstPart(node) {
  let part = node.a;
  for (let n = node.times; n > 1; n--) part = part.a;
  return part;
}

/**
 * All pools of a tree in the order in which they are thrown.
 * @param {object} node
 * @returns {object[]}
 */
export function poolsOf(node) {
  if (node.kind === 'pool') return [node];
  if (node.kind === 'sets') return Array.from({ length: node.n }, () => poolsOf(node.a)).flat();
  return partsOf(node).flatMap(poolsOf);
}

/**
 * How many dice and numbers somebody wrote. Equal parts count once.
 * @param {object} node
 * @returns {number}
 */
export function countTerms(node) {
  if (node.kind === 'pool' || node.kind === 'number') return 1;
  return node.times ? countTerms(firstPart(node)) : sumBy(partsOf(node), countTerms);
}

/**
 * Takes the rounding errors out of a total, and never gives −0.
 * @param {number} number
 * @returns {number}
 */
export const tidy = number => roundTo(number, 1e6) || 0;
