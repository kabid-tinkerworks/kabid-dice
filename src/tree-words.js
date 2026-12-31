// Writes a tree of the long notation back, as notation and in words.

import { firstPart, highestFace, keeps, picksHigh, poolsOf } from './tree.js';
import { signed, sumBy } from './util.js';

const COMPARISONS = {
  '>': 'more than ',
  '<': 'less than ',
  '>=': 'at least ',
  '<=': 'at most ',
  '=': '',
  '!=': 'not '
};

// A test as notation: >=5, even.
const testNotation = ({ op, n }) => (/\w/.test(op) ? op : op + n);

// A test in words: “5 or higher”.
function testWords({ op, n }) {
  if (op === 'even' || op === 'odd') return op + ' dice';
  if (op === '=') return 'each ' + signed(n);
  if (op === '!=') return 'all but ' + signed(n);
  return signed(n) + (op === '>=' ? ' or higher' : ' or lower');
}

const pickWords = ({ which, n }) =>
  (keeps(which) ? 'keep ' : 'drop ') + (picksHigh(which) ? 'highest' : 'lowest') + (n > 1 ? ' ' + n : '');

// Which dice of a pool or a group stay and what is counted.
function choiceNotation({ picks, count1, fail }) {
  const kept = picks.map(({ which, n }) => which + n).join('');
  return kept + (count1 ? testNotation(count1) : '') + (fail ? 'f' + testNotation(fail) : '');
}

// The same in words.
function choiceWords({ picks, count1, fail }) {
  const kept = picks.map(pick => ', ' + pickWords(pick)).join('');
  return kept + (count1 ? ', count ' + testWords(count1) : '') + (fail ? ', less ' + testWords(fail) : '');
}

// The damage type or the label of a part.
function tagOf({ type, label }, inWords) {
  if (type) return ' ' + type;
  if (!label) return '';
  return inWords ? ' ' + label : '[' + label + ']';
}

// A rule that throws again or throws more, as notation: !, !!p, ro<2. The usual face need not be named.
function ruleNotation({ kind, way, less, once, test }, pool) {
  if (kind === 'again') return (once ? 'ro' : 'r') + testNotation(test);
  const isUsual = test.op === '=' && test.n === highestFace(pool.sides) && !pool.count1;
  let ending = '';
  if (once) ending = 'o';
  if (less) ending = 'p';
  return (way === 'pile' ? '!!' : '!') + ending + (isUsual ? '' : testNotation(test));
}

// The same in words.
function ruleWords({ kind, way, less, once, test }) {
  const on = testWords(test).replace('each ', '');
  if (kind === 'again') return ', reroll ' + on + (once ? ' once' : '');
  return (
    (way === 'pile' ? ', piling up on ' : ', exploding on ') +
    on +
    (less ? ', each extra less 1' : '') +
    (once ? ', once' : '')
  );
}

// A pool with everything that is done to its dice, as notation.
function poolNotation(pool) {
  const { count, sides, rolls, low, high } = pool;
  return (
    count +
    'd' +
    sides +
    rolls.map(rule => ruleNotation(rule, pool)).join('') +
    (low === null ? '' : 'mi' + low) +
    (high === null ? '' : 'ma' + high) +
    choiceNotation(pool) +
    tagOf(pool, false)
  );
}

// The same in words.
function poolWords(pool) {
  const { count, sides, rolls, picks, low, high } = pool;
  const type = pool.type ? ' ' + pool.type : '';
  const rules =
    rolls.map(ruleWords).join('') +
    (low === null ? '' : ', at least ' + low) +
    (high === null ? '' : ', at most ' + high);
  if (pool.edge && picks.length === 1 && count === 2) {
    const edge = picks[0].which === 'kh' ? 'advantage' : 'disadvantage';
    return '1d' + sides + type + ' with ' + edge + rules;
  }
  return count + 'd' + sides + type + rules + choiceWords(pool);
}

// How each kind of node is written, as notation or in words.
const WRITERS = {
  number: (node, inWords) => signed(node.n) + tagOf(node, inWords),
  pool: (node, inWords) => (inWords ? poolWords(node) : poolNotation(node)),
  sum(node, inWords) {
    if (!node.times) return '(' + writeTree(node.a, inWords) + ')' + tagOf(node, inWords);
    let part = firstPart(node);
    if (part.kind === 'sum' && !part.times) part = part.a;
    return node.times + (inWords ? ' times (' : 'x(') + writeTree(part, inWords) + ')';
  },
  sets: (node, inWords) => node.n + (inWords ? ' sets of ' : ' ') + writeTree(node.a, inWords),
  call: (node, inWords) => node.f + '(' + writeList(node.items, inWords) + ')',
  group(node, inWords) {
    const choice = inWords ? choiceWords(node) : choiceNotation(node);
    return '{' + writeList(node.items, inWords) + '}' + choice + tagOf(node, inWords);
  },
  if(node, inWords) {
    const [a, b, yes, no] = [node.a, node.b, ...node.items].map(part => writeTree(part, inWords));
    if (!inWords) return a + ' ' + node.op + ' ' + b + ' ? ' + yes + ' : ' + no;
    return 'if ' + a + ' is ' + COMPARISONS[node.op] + b + ' then ' + yes + ', otherwise ' + no;
  },
  test({ a, test }, inWords) {
    const roll = writeTree(a, inWords);
    if (!inWords) return roll + ' ' + testNotation(test).replace(/(?<=[=])(?=[-\d])/, ' ');
    if (test.op === '>=') return roll + ' against ' + signed(test.n);
    return roll + ' , is it ' + testWords(test) + '?';
  },
  do({ op, a, b }, inWords) {
    const sign = { '-': '−', '*': '×', '/': '÷' }[op] || op;
    return (a ? writeTree(a, inWords) + ' ' + sign + ' ' : sign) + writeTree(b, inWords);
  }
};

// Writes a tree as notation or, with `inWords`, as plain English.
function writeTree(node, inWords) {
  return WRITERS[node.kind](node, inWords);
}

const writeList = (items, inWords) => items.map(item => writeTree(item, inWords)).join(', ');

/**
 * Turns a finished tree into the same shape as the short form gives.
 * @param {object} tree
 * @param {string} input
 * @returns {{notation: string, spoken: string, tree: object, input: string, terms: object[], count: number,
 *   modifier: number}}
 */
export function finishTree(tree, input) {
  const pools = poolsOf(tree);
  for (const pool of pools) pool.words = writeTree(pool, true);
  return {
    notation: writeTree(tree, false).replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/'),
    spoken: writeTree(tree, true),
    tree,
    input,
    terms: pools.map(pool => Object.assign({}, pool, { kind: 'dice', sign: 1, keep: null, pool })),
    count: sumBy(pools, pool => pool.count),
    modifier: 0
  };
}
