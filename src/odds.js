// The chances of a roll in the long notation: how likely each total is, the mean, the lowest and the highest
// total.
//
// The chances are Maps from a value to its probability. They are exact up to rounding, unless a roll has too
// many ways to come about. Then it is tried out many times instead.

import { rollPool } from './dice-chains.js';
import { resultOfTree } from './tree-result.js';
import {
  CALLS,
  calculate,
  choose,
  compareTotals,
  explosionOf,
  facesOf,
  keeps,
  partsOf,
  passes,
  poolsOf,
  scoreOf,
  withinLimits
} from './tree.js';
import { WORD_RANGE, roundTo, sumBy } from './util.js';

// Thrown and caught here when counting every way would take too long.
const TOO_MANY_WAYS = {};

// Where counting stops.
const MAX_PAIRS = 3e6;
const MAX_OPEN = 20000;
const MAX_STEPS = 4e6;
const MAX_LINKS = 60; // of a chain of exploding dice
const LEAST_CHANCE = 1e-13;

const CERTAIN_ZERO = () => new Map([[0, 1]]);
const plus = (a, b) => a + b;

// Adds a chance to those of a value.
function addChance(chances, value, chance) {
  if (chance) chances.set(value, (chances.get(value) || 0) + chance);
}

// The chances of what `work` makes of two values.
function combine(chancesA, chancesB, work) {
  if (chancesA.size * chancesB.size > MAX_PAIRS) throw TOO_MANY_WAYS;
  const chances = new Map();
  chancesA.forEach((p, a) => chancesB.forEach((q, b) => addChance(chances, roundTo(work(a, b), 1e6), p * q)));
  return chances;
}

// The chances of what `work` makes of a value.
function change(before, work) {
  const chances = new Map();
  before.forEach((p, value) => addChance(chances, roundTo(work(value), 1e6), p));
  return chances;
}

// The chances of the sum of n equal things.
function repeat(one, n) {
  let chances = CERTAIN_ZERO();
  let doubled = one;
  for (let left = n; left;) {
    if (left & 1) chances = combine(chances, doubled, plus);
    left >>= 1;
    if (left) doubled = combine(doubled, doubled, plus);
  }
  return chances;
}

// The chances of each face when all are equally likely.
function freshFaces(pool) {
  const faces = facesOf(pool.sides);
  return new Map(faces.map(value => [value, 1 / faces.length]));
}

// The chances of each face after the rerolls.
function facesAfterRerolls(pool) {
  const all = facesOf(pool.sides);
  let faces = freshFaces(pool);
  for (const { kind, once, test } of pool.rolls) {
    if (kind !== 'again') continue;
    let again = 0;
    const next = new Map();
    faces.forEach((p, value) => {
      if (passes(test, value)) again += p;
      else next.set(value, p);
    });
    if (once) all.forEach(value => addChance(next, value, again / all.length));
    else next.forEach((p, value) => next.set(value, p / (1 - again)));
    faces = next;
  }
  return faces;
}

// Everything one die leads to, as the sum of the scores of its chain.
function chainChances(pool, score) {
  const explosion = explosionOf(pool);
  const longest = explosion && explosion.once ? 1 : MAX_LINKS;
  const fresh = freshFaces(pool);
  const chances = new Map();
  let open = CERTAIN_ZERO(); // the sums of the chains that still go on
  let faces = facesAfterRerolls(pool);
  let less = 0;
  for (let link = 0; open.size; link++) {
    const next = new Map();
    open.forEach((p, sum) =>
      faces.forEach((q, value) => {
        const goesOn = explosion && passes(explosion.test, value) && link < longest && p * q > LEAST_CHANCE;
        addChance(goesOn ? next : chances, sum + score(withinLimits(pool, value) - less), p * q);
      })
    );
    if (next.size > MAX_OPEN) throw TOO_MANY_WAYS;
    open = next;
    faces = fresh;
    less = explosion ? explosion.less : 0;
  }
  return chances;
}

// The chances of n equal dice laid in order, when only some places count.
function rankedChances(one, n, picks, score) {
  let first = 0;
  let end = n;
  for (const { which, n: count } of picks) {
    if (which === 'kh') first = end - count;
    else if (which === 'kl') end = first + count;
    else if (which === 'dh') end -= count;
    else first += count;
  }
  const faces = [...one].sort((a, b) => a[0] - b[0]);
  // For every number of dice laid so far, the chances of what counts among them. Face by face, from the
  // lowest.
  let states = new Map([[0, CERTAIN_ZERO()]]);
  let steps = 0;
  faces.forEach(([value, p], i) => {
    const isLast = i === faces.length - 1;
    const next = new Map();
    states.forEach((sums, used) => {
      let ways = 1;
      for (let count = 0; count <= n - used; count++) {
        if (count) ways *= ((n - used - count + 1) / count) * p;
        if (isLast && count < n - used) continue;
        const laid = used + count;
        const counted = Math.max(0, Math.min(end, laid) - Math.max(first, used));
        const added = counted * score(value);
        if (!next.has(laid)) next.set(laid, new Map());
        steps += sums.size;
        if (steps > MAX_STEPS) throw TOO_MANY_WAYS;
        sums.forEach((q, sum) => addChance(next.get(laid), sum + added, q * ways));
      }
    });
    states = next;
  });
  return states.get(n) || CERTAIN_ZERO();
}

// The chances of dice that are thrown together.
function poolChances(pool) {
  const explosion = explosionOf(pool);
  const score = value => scoreOf(pool, value);
  const pilesToCount = explosion && explosion.way === 'pile' && pool.count1;
  if (!pool.picks.length && !pilesToCount) return repeat(chainChances(pool, score), pool.count);
  if (explosion && explosion.way === 'add') throw TOO_MANY_WAYS; // the extra dice join the choice
  return rankedChances(
    chainChances(pool, value => value),
    pool.count,
    pool.picks,
    score
  );
}

// The chances of an “if”: those of both answers, each as often as it is given.
function choiceChances(node) {
  const isYes = combine(chancesOf(node.a), chancesOf(node.b), (a, b) =>
    compareTotals(node.op, a, b) ? 1 : 0
  );
  const chances = new Map();
  node.items.forEach((item, i) => {
    const p = isYes.get(1 - i);
    if (p) chancesOf(item).forEach((q, value) => addChance(chances, value, p * q));
  });
  return chances;
}

// The chances of a group. Only its best or its worst item can be worked out.
function groupChances(node) {
  const items = node.items.map(chancesOf);
  const score = value => scoreOf(node, value);
  if (!node.picks.length) {
    return items.map(item => change(item, score)).reduce((a, b) => combine(a, b, plus));
  }
  const [{ which, n }] = node.picks;
  if (node.picks.length > 1 || !keeps(which) || n > 1) throw TOO_MANY_WAYS;
  const better = which === 'kh' ? Math.max : Math.min;
  return change(
    items.reduce((a, b) => combine(a, b, better)),
    score
  );
}

// The chances of a node. Those of several sets are those of one.
function chancesOf(node) {
  if (node.kind === 'number') return new Map([[node.n, 1]]);
  if (node.kind === 'sum' || node.kind === 'sets') return chancesOf(node.a);
  if (node.kind === 'pool') return poolChances(node);
  if (node.kind === 'if') return choiceChances(node);
  if (node.kind === 'group') return groupChances(node);
  if (node.kind === 'test') return change(chancesOf(node.a), value => (passes(node.test, value) ? 1 : 0));
  if (node.kind === 'do') {
    const a = node.a ? chancesOf(node.a) : CERTAIN_ZERO();
    return combine(a, chancesOf(node.b), (x, y) => calculate(node.op, x, y));
  }
  const items = node.items.map(chancesOf);
  const call = CALLS[node.f];
  return items.length === 1 ? change(items[0], call) : items.reduce((a, b) => combine(a, b, call));
}

// Always the same numbers, so that the answer does not change from one look to the next.
function fixedDrawer() {
  let state = 0x9e3779b9;
  return sides => {
    state = (Math.imul(state ^ (state >>> 15), 0x2c1b3c6d) + 0x6d2b79f5) | 0;
    let word = Math.imul(state ^ (state >>> 12), 0x297a2d39);
    word ^= word >>> 15;
    return Math.floor(((word >>> 0) / WORD_RANGE) * sides) + 1;
  };
}

// Tries a roll out many times.
function estimateChances(tree) {
  const draw = fixedDrawer();
  const one = tree.kind === 'sets' ? tree.a : tree;
  const pools = poolsOf(one);
  const dice = 1 + sumBy(pools, pool => pool.count);
  const tries = Math.max(2000, Math.min(60000, Math.floor(3e6 / dice)));
  const roll = { tree: one, notation: '', spoken: '' };
  const chances = new Map();
  for (let i = 0; i < tries; i++) {
    const { total } = resultOfTree(
      roll,
      pools.map(pool => rollPool(pool, draw))
    );
    addChance(chances, total, 1 / tries);
  }
  return chances;
}

/**
 * The mean of a tree.
 * @param {object} tree
 * @returns {number}
 */
export function meanOfTree(tree) {
  let chances;
  let steps = 1e9;
  try {
    chances = chancesOf(tree);
  } catch (error) {
    if (error !== TOO_MANY_WAYS) throw error;
    chances = estimateChances(tree);
    steps = 100;
  }
  let mean = 0;
  chances.forEach((p, value) => {
    mean += p * value;
  });
  return (tree.kind === 'sets' ? tree.n : 1) * roundTo(mean, steps);
}

// The bounds of a choice: those of the answers that can be given.
function choiceBounds(node) {
  const [a, b, yes, no] = [node.a, node.b, ...node.items].map(boundsOf);
  const outcomes = a.flatMap(x => b.map(y => compareTotals(node.op, x, y)));
  const isOrdered = /[<>]/.test(node.op);
  const open = [];
  if (!isOrdered || outcomes.includes(true)) open.push(yes);
  if (!isOrdered || outcomes.includes(false)) open.push(no);
  return [Math.min(...open.map(bounds => bounds[0])), Math.max(...open.map(bounds => bounds[1]))];
}

// The lowest and the highest total of a pool.
function poolBounds(pool) {
  const explosion = explosionOf(pool);
  const kept = pool.picks.reduce((left, { which, n }) => (keeps(which) ? n : left - n), pool.count);
  if (explosion && explosion.way === 'pile' && pool.count1) return [pool.fail ? -kept : 0, kept];
  const scores = facesOf(pool.sides).map(value => scoreOf(pool, withinLimits(pool, value)));
  const lowest = kept * Math.min(...scores);
  const highest = kept * Math.max(...scores);
  const addsToChoice = explosion && explosion.way === 'add' && pool.picks.length;
  if (!explosion || highest <= 0 || addsToChoice) return [lowest, highest];
  return [lowest, explosion.once ? 2 * highest : Infinity];
}

// Keeping the best of the lowest totals gives the lowest result, and the same goes for the highest.
function groupBounds(node) {
  const items = node.items.map(boundsOf);
  const counted = [node.fail ? -1 : 0, 1]; // where successes are counted
  return [0, 1].map(end => {
    const totals = items.map(bounds => bounds[end]);
    const kept = choose(totals, node.picks);
    return totals.reduce((sum, total, i) => {
      if (!kept[i]) return sum;
      return sum + (node.count1 ? counted[end] : total);
    }, 0);
  });
}

// The bounds of arithmetic: every way to put the bounds of the parts together.
function arithmeticBounds(node) {
  const parts = partsOf(node).map(boundsOf);
  let work = CALLS[node.f];
  if (node.kind === 'do') work = node.a ? (a, b) => calculate(node.op, a, b) : a => -a;
  const valueOf = numbers => {
    try {
      const value = work(...numbers);
      return Number.isNaN(value) ? 0 : value; // ∞ − ∞ is no number
    } catch (error) {
      return 0; // a division by zero
    }
  };
  const ways = parts.reduce(
    (list, [low, high]) => list.flatMap(numbers => [numbers.concat(low), numbers.concat(high)]),
    [[]]
  );
  const values = ways.map(valueOf);
  if (node.f === 'abs' && parts[0][0] < 0 && parts[0][1] > 0) values.push(0);
  return [Math.min(...values), Math.max(...values)];
}

/**
 * The lowest and the highest total. Dice that may explode for ever have no highest.
 * @param {object} node
 * @returns {number[]}
 */
export function boundsOf(node) {
  if (node.kind === 'number') return [node.n, node.n];
  if (node.kind === 'sum') return boundsOf(node.a);
  if (node.kind === 'sets') return boundsOf(node.a).map(value => value * node.n);
  if (node.kind === 'test') return [0, 1];
  if (node.kind === 'if') return choiceBounds(node);
  if (node.kind === 'pool') return poolBounds(node);
  return node.kind === 'group' ? groupBounds(node) : arithmeticBounds(node);
}
