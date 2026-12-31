// Adds up a roll in the long notation: its total, every die, and what happened in words.

import { MAX_SINGLE } from './data/limits.js';
import { CALLS, calculate, choose, compareTotals, passes, poolsOf, scoreOf, tidy } from './tree.js';
import { listed, roundTo, signed, sumBy } from './util.js';

// What a success, a failure and any other die say about themselves.
function successOf(pool, value) {
  if (passes(pool.count1, value)) return 1;
  return pool.fail && passes(pool.fail, value) ? -1 : 0;
}

// One thrown die as the page gets it. `part` is what the die counts in, if it counts at all.
function dieOf(pool, roll, part, sign) {
  const die = {
    sides: pool.sides,
    value: roll.value,
    type: pool.type || null,
    kept: !!part && part.kept,
    sign
  };
  if (roll.gone) die.rerolled = true;
  if (roll.extra) die.extra = true;
  if (part && part.rolls.length === 1 && part.value !== roll.value) die.counts = part.value;
  if (part && pool.count1) die.success = successOf(pool, part.value);
  if (pool.crit && passes(pool.crit, roll.value)) die.critical = true;
  if (pool.fumble && passes(pool.fumble, roll.value)) die.fumble = true;
  return die;
}

// One chain in words: “6 then 2”, “1 rerolled to 4 dropped”.
function chainWords({ rolls, parts }) {
  const faces = rolls.map(({ value, extra }, i) => {
    const join = extra ? ' then ' : ' rerolled to ';
    return (i ? join : '') + signed(value);
  });
  return faces.join('') + (parts.every(part => !part.kept) ? ' dropped' : '');
}

// A pool in words: its dice, or only how many when there are more than anybody wants to hear.
function poolResultWords(pool, chains, total) {
  const count = sumBy(chains, chain => chain.parts.length);
  if (count > MAX_SINGLE) return count + ' dice making ' + signed(tidy(total));
  const each = chains.map(chainWords);
  if (pool.sort) {
    const way = pool.sort === 'down' ? -1 : 1;
    const firstNumber = words => parseFloat(words.replace('−', '-'));
    each.sort((a, b) => way * (firstNumber(a) - firstNumber(b)));
  }
  const successes = signed(total) + (total === 1 ? ' success' : ' successes');
  return listed(each) + (pool.count1 ? ', ' + successes : '');
}

// Walks through a tree and adds up its dice.
class TreeScorer {
  // `rolled` is a list with the chains of every pool, in order, or a function that throws a pool when its
  // turn comes.
  constructor(rolled) {
    this.rolled = rolled;
    this.next = 0; // the pool whose turn it is
    this.depth = 0; // how many choices were made before the dice in hand could be thrown
    this.dice = [];
    this.words = [];
    this.marks = []; // for every pool, which of its dice are kept
    this.sets = [];
    this.answers = new Map(); // what every choice came to
  }

  // Were all dice thrown before, also those of answers that are not given?
  isThrown() {
    return typeof this.rolled !== 'function';
  }

  // The value of a node. `sign` is −1 for what is taken away.
  score(node, sign) {
    if (node.kind === 'number') return node.n;
    if (node.kind === 'sum') return this.score(node.a, sign);
    if (node.kind === 'call') return CALLS[node.f](...node.items.map(item => this.score(item, sign)));
    if (node.kind === 'test') return passes(node.test, this.score(node.a, sign)) ? 1 : 0;
    if (node.kind === 'do') {
      const a = node.a ? this.score(node.a, sign) : 0;
      return calculate(node.op, a, this.score(node.b, node.op === '-' ? -sign : sign));
    }
    if (node.kind === 'if') return this.scoreChoice(node, sign);
    if (node.kind === 'sets') return this.scoreSets(node, sign);
    if (node.kind === 'group') return this.scoreGroup(node, sign);
    return this.scorePool(node, sign);
  }

  // An “if”: only the dice of its answer count.
  scoreChoice(node, sign) {
    const isYes = compareTotals(node.op, this.score(node.a, sign), this.score(node.b, sign));
    this.words.push(isYes ? 'yes' : 'no');
    this.answers.set(node, isYes);
    let value = 0;
    node.items.forEach((item, i) => {
      this.depth++;
      if ((i === 0) === isYes) value = this.score(item, sign);
      else this.passBy(item, sign);
      this.depth--;
    });
    return value;
  }

  // The answer that was not given. Its dice stay in the hand. Dice of a text lie there already: they count as
  // dropped.
  passBy(node, sign) {
    for (const pool of poolsOf(node)) {
      if (this.isThrown()) {
        for (const roll of this.rolled[this.next].flatMap(chain => chain.rolls)) {
          roll.die = { sides: pool.sides, value: roll.value, type: pool.type || null, kept: false, sign };
          this.dice.push(roll.die);
        }
      }
      this.marks.push(Array(pool.count).fill(false));
      this.next++;
    }
  }

  // The same roll several times.
  scoreSets(node, sign) {
    let total = 0;
    for (let i = 0; i < node.n; i++) {
      const value = this.score(node.a, sign);
      this.sets.push(tidy(value));
      total += value;
    }
    return total;
  }

  // Several rolls of which some are kept. The dice of the others count as dropped.
  scoreGroup(node, sign) {
    const starts = [];
    const values = node.items.map(item => {
      starts.push(this.dice.length);
      return this.score(item, sign);
    });
    starts.push(this.dice.length);
    const kept = choose(values, node.picks);
    kept.forEach((isKept, i) => {
      if (isKept) return;
      for (const die of this.dice.slice(starts[i], starts[i + 1])) die.kept = false;
    });
    return values.reduce((sum, value, i) => sum + (kept[i] ? scoreOf(node, value) : 0), 0);
  }

  // Dice that are thrown together.
  scorePool(pool, sign) {
    const chains = this.isThrown() ? this.rolled[this.next] : this.rolled(pool);
    this.next++;
    const parts = chains.flatMap(chain => chain.parts);
    const kept = choose(
      parts.map(part => part.value),
      pool.picks
    );
    let total = 0;
    parts.forEach((part, i) => {
      part.kept = kept[i];
      if (part.kept) total += scoreOf(pool, part.value);
    });
    for (const chain of chains) {
      for (const roll of chain.rolls) {
        const part = chain.parts.find(({ rolls }) => rolls.includes(roll));
        roll.die = dieOf(pool, roll, part, sign);
        if (this.depth) Object.defineProperty(roll.die, 'stage', { value: this.depth });
        this.dice.push(roll.die);
      }
    }
    this.marks.push(chains.map(chain => chain.parts.some(part => part.kept)));
    this.words.push(poolResultWords(pool, chains, total));
    return total;
  }
}

/**
 * The result of a roll in the long notation.
 * @param {object} roll what parse() gave
 * @param {(object[][]|function(object): object[])} rolled the chains of each pool in order, or a function
 *   that throws a pool when it is needed
 * @returns {object} the public result, with `marks` and `answers` for the kit itself, which JSON leaves out
 */
export function resultOfTree(roll, rolled) {
  const scorer = new TreeScorer(rolled);
  const total = tidy(scorer.score(roll.tree, 1));
  const { dice, words, sets, marks, answers } = scorer;
  const result = { notation: roll.notation, dice, modifier: 0, total, text: '' };
  if (sets.length) result.sets = sets;
  result.text =
    roll.spoken +
    ': ' +
    words.join('; ') +
    (sets.length ? '. Sets: ' + listed(sets.map(signed)) : '') +
    ', total ' +
    signed(roundTo(total, 100));
  return Object.defineProperties(result, { marks: { value: marks }, answers: { value: answers } });
}
