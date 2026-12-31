// Reads the long notation: everything the short form does not know, such as exploding dice, rerolls,
// successes, groups, arithmetic and odd dice. People write these in several ways, and in plain English. Where
// the ways differ the most common one decides, and what was understood is said in words.

import { numberOf, readChanges, readTest } from './change-reader.js';
import { readChoice } from './choice-reader.js';
import { DAMAGE_TYPES } from './data/damage-types.js';
import { FATE, MAX_DICE, MAX_NUMBER, MAX_SIDES, MAX_TERMS } from './data/limits.js';
import { MESSAGES } from './data/messages.js';
import { fail } from './errors.js';
import { ARITHMETIC, DICE, ROLL, SAME_OPERATION } from './long-patterns.js';
import { NOTATION, matchAt } from './text-patterns.js';
import { calculate, countTerms, partsOf } from './tree.js';
import { finishTree } from './tree-words.js';
import { isWhole } from './util.js';

// Gives every pool under a node this damage type, unless it has one.
function giveType(node, type) {
  if (node.kind === 'pool') node.type = node.type || type;
  else partsOf(node).forEach(part => giveType(part, type));
}

// The value of a part without dice, or null.
function fixedValue(node) {
  if (node.kind === 'number') return node.n;
  if (node.kind === 'sum') return fixedValue(node.a);
  if (node.kind !== 'do') return null;
  const a = node.a ? fixedValue(node.a) : 0;
  const b = fixedValue(node.b);
  return a === null || b === null ? null : calculate(node.op, a, b);
}

// Reads by recursive descent: each method reads one level of the grammar and leaves `at` behind what it read.
class LongReader {
  constructor(input, isStrict) {
    this.input = input;
    this.strict = isStrict; // “>5” means more than 5
    this.text = input.replace(/[−–]/g, '-').replace(/[×]/g, '*').replace(/÷/g, '/');
    this.at = 0;
    this.dice = 0; // so far
    this.parts = 0; // so far
    this.openIfs = 0; // how many “if” still wait for their “then”
  }

  // Fails with a message about a place, which is where the reader stands unless another is given.
  refuse(message, at) {
    return fail(message, this.input, at === undefined ? this.at : at);
  }

  // Matches a pattern at a place without moving on.
  matchAt(pattern, at) {
    return matchAt(pattern, this.text, at);
  }

  // Matches a pattern here and moves behind it.
  eat(pattern) {
    const match = this.matchAt(pattern, this.at);
    if (match) this.at += match[0].length;
    return match;
  }

  // The next place that is not blank.
  placeAfterSpace() {
    let at = this.at;
    while (/\s/.test(this.text[at] || '')) at++;
    return at;
  }

  // Moves over blanks.
  skipSpace() {
    this.at = this.placeAfterSpace();
  }

  // Matches a pattern behind any blanks.
  eatAfterSpace(pattern) {
    this.skipSpace();
    return this.eat(pattern);
  }

  // Takes away what stands around a roll: “/roll …”, “!r …”, “[[ … ]]”, and a remark after #.
  unwrap() {
    this.eat(ROLL.command);
    const start = this.at;
    if (/^\[\[[^]*\]\]\s*$/.test(this.text.slice(this.at))) {
      this.at += 2;
      this.text = this.text.replace(/\]\]\s*$/, '');
    }
    this.text = this.text.replace(/\s+#[^]*$/, '');
    return start;
  }

  // The whole roll.
  read() {
    const start = this.unwrap();
    this.skipSpace();
    const sets = this.readSets(start);
    let tree = readChoice(this);
    this.skipSpace();
    const rounded = this.eat(ROLL.rounded);
    if (rounded) {
      let name = 'round';
      if (rounded[1]) name = /^d/i.test(rounded[1]) ? 'floor' : 'ceil';
      tree = { kind: 'call', f: name, items: [tree] };
      this.skipSpace();
    }
    const against = this.eat(ROLL.against);
    const test = against ? { op: '>=', n: Number(against[1]) } : readTest(this);
    if (test) tree = { kind: 'test', a: tree, test };
    this.skipSpace();
    if (this.at < this.text.length) {
      this.refuse('Could not read “' + this.text.slice(this.at).split(/\s/)[0] + '”.');
    }
    if (!this.dice) this.refuse(MESSAGES.noDice, 0);
    if (countTerms(tree) > MAX_TERMS) this.refuse(MESSAGES.tooManyTerms, 0);
    if (this.dice * sets > MAX_DICE) this.refuse(MESSAGES.tooManyDice, 0);
    return finishTree(sets > 1 ? { kind: 'sets', n: sets, a: tree } : tree, this.input);
  }

  // “6 4d6kh3” or “three sets of 4d6”.
  readSets(start) {
    const match = this.eat(ROLL.sets);
    if (!match) return 1;
    const sets = numberOf(match[1] || match[2]);
    if (!isWhole(sets, 2, 20)) this.refuse('Roll 2 to 20 sets.', start);
    return sets;
  }

  // Plus and minus.
  readSum() {
    return this.readLevel(ARITHMETIC.sum, () => this.readProduct());
  }

  // Times and divided by, which go before plus and minus.
  readProduct() {
    return this.readLevel(ARITHMETIC.product, () => this.readPower());
  }

  // Powers, which go before all others.
  readPower() {
    return this.readLevel(ARITHMETIC.power, () => this.readSigned());
  }

  // Parts joined by operations of the same rank, from left to right.
  readLevel(pattern, readNext) {
    let node = readNext();
    for (;;) {
      const match = this.eatAfterSpace(pattern);
      if (!match) return node;
      const written = match[0].toLowerCase();
      const op = written in SAME_OPERATION ? SAME_OPERATION[written] : match[0];
      node = { kind: 'do', op, a: node, b: readNext() };
    }
  }

  // A part with any signs in front of it.
  readSigned() {
    if (this.eatAfterSpace(ARITHMETIC.minus)) return { kind: 'do', op: '-', a: null, b: this.readSigned() };
    if (this.eat(ARITHMETIC.plus)) return this.readSigned();
    return this.readNamedPart();
  }

  // A part and the damage type or [label] behind it.
  readNamedPart() {
    const node = this.readPart();
    const match = this.eat(NOTATION.type) || this.eat(ROLL.label);
    if (!match) return node;
    const label = match[1].trim();
    const name = label.toLowerCase();
    const type = DAMAGE_TYPES.find(known => name === known || name === known + ' damage');
    if (type) giveType(node, type);
    else node.label = label;
    return node;
  }

  // One part of the arithmetic: dice, a number, or something in brackets. The first way that fits is taken.
  readPart() {
    this.skipSpace();
    this.parts++;
    if (this.parts > MAX_TERMS * 2) this.refuse(MESSAGES.tooManyTerms);
    const start = this.at;
    const node =
      this.readBrackets(start) ||
      this.readCall(start) ||
      this.readDiceInWords(start) ||
      this.readBestOf(start) ||
      this.readHalf() ||
      this.readGroup(start) ||
      this.readRepeat(start) ||
      this.readDice(start) ||
      this.readNumber(start);
    if (node) return node;
    const rest = /^[^\s+\-*/(){},]+|^./.exec(this.text.slice(this.at));
    return this.refuse(rest ? 'Could not read “' + rest[0] + '”.' : 'Add a die or a number at the end.');
  }

  // (2d6 + 3), or (1 + 2)d6.
  readBrackets(start) {
    if (!this.eat(ARITHMETIC.open)) return null;
    const inner = readChoice(this);
    this.closeBracket();
    if (!this.matchAt(DICE.dieBehindBrackets, this.at)) return { kind: 'sum', a: inner };
    const count = fixedValue(inner);
    if (count === null) this.refuse('The number of dice in brackets must be a plain number.', start);
    return this.readPool(count, start);
  }

  // The bracket that must be here.
  closeBracket() {
    if (!this.eatAfterSpace(ARITHMETIC.close)) this.refuse('Close the bracket with ).');
  }

  // The parts of a list, separated by a pattern.
  readList(separator, readItem) {
    const items = [readItem()];
    while (this.eatAfterSpace(separator)) items.push(readItem());
    return items;
  }

  // floor(1d6 / 2), max(1d6, 1d8).
  readCall(start) {
    const match = this.eat(ARITHMETIC.call);
    if (!match) return null;
    const items = this.readList(ARITHMETIC.comma, () => readChoice(this));
    this.closeBracket();
    const name = match[1].toLowerCase();
    const takesMany = name === 'min' || name === 'max';
    if (items.length > 1 !== takesMany) {
      this.refuse('“' + name + '” takes ' + (takesMany ? 'two or more values.' : 'one value.'), start);
    }
    return { kind: 'call', f: name, items };
  }

  // “two d6”, “four fate dice”, “3 coins”.
  readDiceInWords(start) {
    const count = this.eat(DICE.countInWords);
    if (count) return this.readPool(numberOf(count[1]), start);
    const match = this.eat(DICE.coinsOrFate);
    if (!match) return null;
    const [, written, fate] = match;
    const number = /^an?$/i.test(written) ? 1 : numberOf(written);
    // Goes on as if it had been written in signs.
    this.text = this.text.slice(0, start) + number + (fate ? 'dF' : 'd2') + this.text.slice(this.at);
    this.at = start;
    this.eat(DICE.digits);
    return this.readPool(number, start);
  }

  // “the better of 4d6 and 3d8”.
  readBestOf(start) {
    const match = this.eat(ARITHMETIC.best);
    if (!match) return null;
    const picks = [{ which: /^(?:b|h)/i.test(match[1]) ? 'kh' : 'kl', n: 1 }];
    const items = this.readList(ARITHMETIC.nextOfBest, () => this.readSum());
    if (items.length < 2) this.refuse('Name two rolls, such as “the better of 4d6 and 3d8”.', start);
    return { kind: 'group', index: start, items, picks, count1: null, fail: null };
  }

  // “half of 2d6”, “twice 1d8”.
  readHalf() {
    const match = this.eat(ARITHMETIC.half);
    if (!match) return null;
    const op = /^h/i.test(match[1]) ? '/' : '*';
    return { kind: 'do', op, a: this.readNamedPart(), b: { kind: 'number', n: 2 } };
  }

  // {2d6, 1d20}kh1.
  readGroup(start) {
    if (!this.eat(ARITHMETIC.openGroup)) return null;
    const items = this.readList(ARITHMETIC.comma, () => readChoice(this));
    if (!this.eat(ARITHMETIC.closeGroup)) this.refuse('Close the group with }.');
    // {5d6!!}>=8: with a single pool inside, the changes are for its dice.
    const only = items.length === 1 && items[0].kind === 'pool' ? items[0] : null;
    if (only && !only.count1) {
      readChanges(this, only, false);
      return only;
    }
    const group = { kind: 'group', index: start, items, picks: [], count1: null, fail: null };
    readChanges(this, group, true);
    return group;
  }

  // 2x(1d8 + 3): two rolls added together. The dice are thrown for each, so the part is read again each time.
  readRepeat(start) {
    const match = this.eat(ARITHMETIC.repeat);
    if (!match) return null;
    const times = Number(match[1]);
    const again = this.at;
    if (!isWhole(times, 1, 100)) this.refuse('Repeat 1 to 100 times.', start);
    let sum = this.readNamedPart();
    for (let i = 1; i < times; i++) {
      this.at = again;
      const parts = this.parts; // equal parts count once
      const part = this.readNamedPart();
      this.parts = parts;
      sum = { kind: 'do', op: '+', a: sum, b: part };
    }
    return { kind: 'sum', a: sum, times };
  }

  // “2d6” or “d20”.
  readDice(start) {
    const count = this.eat(DICE.count);
    return count && this.readPool(count[1] === '' ? 1 : Number(count[1]), start);
  }

  // A plain number.
  readNumber(start) {
    const match = this.eat(ARITHMETIC.number);
    if (!match) return null;
    const n = Number(match[0]);
    if (n > MAX_NUMBER) this.refuse(MESSAGES.numberTooLarge, start);
    return { kind: 'number', n };
  }

  // The die and its changes. The number of dice is read already.
  readPool(count, start) {
    const match = this.eat(DICE.die);
    if (!match) this.refuse('Write the die after d, such as d6.');
    let sides = Number(match[1]);
    if (match[1] === '%') sides = 100;
    if (/f/i.test(match[1])) sides = FATE;
    if (sides !== FATE && (sides < 1 || sides > MAX_SIDES)) {
      this.refuse('Dice here have 1 to 1,000 sides, or are fate dice, dF.', start);
    }
    if (!isWhole(count, 1, MAX_DICE)) {
      this.refuse(count < 1 ? MESSAGES.noDie : MESSAGES.tooManyDice, start);
    }
    const pool = {
      kind: 'pool',
      index: start,
      count,
      sides,
      rolls: [],
      picks: [],
      low: null,
      high: null,
      count1: null,
      fail: null,
      type: null
    };
    this.dice += count;
    readChanges(this, pool, false);
    pool.end = this.at;
    return pool;
  }
}

/**
 * Reads the long notation.
 * @param {string} input
 * @param {boolean} isStrict whether > and < leave the number out
 * @returns {object} the same shape as the short form gives, and the tree
 * @throws {KabidDiceError}
 */
export const readLong = (input, isStrict) => new LongReader(input, isStrict).read();
