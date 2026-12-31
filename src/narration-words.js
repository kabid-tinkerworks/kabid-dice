// What the voice says for a roll, as a list of clips.
//
// A clip is named by its words. The clips “,” and “.” are pauses. Numbers come in four ways: “m:” in the
// middle of a sentence, “e:” at its end, “d:” with the D of a die behind it, and “t:” as in thirty-eight. The
// same lists make the sentences for screen readers.

import { FACE_PLURALS, SMALL_NUMBERS, TENS } from './data/number-words.js';
import { COMPARISON_WORDS, OPERATION_WORDS, ROUNDING_WORDS } from './data/spoken-words.js';
import { FATE } from './data/limits.js';
import { firstPart, highestFace } from './tree.js';
import { roundTo } from './util.js';

// Up to this many dice are named one by one.
const MAX_NAMED = 10;

const digitClips = digits => [...digits].map(digit => 'm:' + SMALL_NUMBERS[digit]);

// A number below 1000.
function smallNumberClips(number) {
  const clips = [];
  let rest = number;
  if (rest >= 100) {
    clips.push('m:' + SMALL_NUMBERS[Math.floor(rest / 100)], 'm:hundred');
    rest %= 100;
    if (!rest) return clips;
  }
  if (rest < 20) return clips.concat('m:' + SMALL_NUMBERS[rest]);
  const tens = TENS[Math.floor(rest / 10)];
  rest %= 10;
  return clips.concat(rest ? ['t:' + tens, 'm:' + SMALL_NUMBERS[rest]] : 'm:' + tens);
}

// A whole number, from zero up. A very large one is read digit by digit.
function wholeNumberClips(number) {
  if (number >= 1e9) return digitClips(String(number).replace(/\D/g, '').slice(0, 21));
  const clips = [];
  let rest = number;
  for (const [size, word] of [
    [1e6, 'm:million'],
    [1e3, 'm:thousand']
  ]) {
    if (rest < size) continue;
    clips.push(...smallNumberClips(Math.floor(rest / size)), word);
    rest %= size;
  }
  return rest || !number ? clips.concat(smallNumberClips(rest)) : clips;
}

/**
 * A number in spoken words, with up to two decimal places.
 * @param {number} number
 * @returns {string[]} clips
 */
export function numberClips(number) {
  const size = roundTo(Math.abs(number), 100);
  const whole = Math.floor(size);
  const hundredths = Math.round((size - whole) * 100);
  const clips = (number < 0 ? ['minus'] : []).concat(wholeNumberClips(whole));
  if (!hundredths) return clips;
  return clips.concat('point', digitClips(String(hundredths).padStart(2, '0').replace(/0$/, '')));
}

// Such as “two d six”.
function diceClips(count, sides) {
  const number = numberClips(count);
  if (sides === FATE) return number.concat(count === 1 ? 'fate die' : 'fate dice');
  const last = number.pop().replace('m:', 'd:');
  return number.concat(last, numberClips(sides));
}

// The faces a rule is about.
function faceClips({ op, n }) {
  if (op === 'even' || op === 'odd') return [op + ' numbers'];
  if (op === '=') return FACE_PLURALS[n] ? [FACE_PLURALS[n]] : numberClips(n);
  if (op === '!=') return ['all but'].concat(numberClips(n));
  return numberClips(n).concat(op === '>=' ? 'or higher' : 'or lower');
}

// Which dice are kept or dropped. `which` is kh, kl, dh or dl.
function pickClips(which, n) {
  const words = (which[0] === 'k' ? 'keep' : 'drop') + ' the ' + (which[1] === 'h' ? 'highest' : 'lowest');
  return n > 1 ? [words + ' n'].concat(numberClips(n)) : [words];
}

const edgeClip = isHigh => (isHigh ? 'with advantage' : 'with disadvantage');

// Which dice of a pool or a group stay and what is counted.
function choiceClips({ picks, count1, fail }) {
  const clips = picks.flatMap(({ which, n }) => [','].concat(pickClips(which, n)));
  if (count1) clips.push(',', 'count', ...faceClips(count1));
  if (fail) clips.push(',', 'minus', ...faceClips(fail));
  return clips;
}

// A rule that throws again or throws more. The face that usually explodes is not named.
function ruleClips({ kind, way, less, once, test }, sides) {
  const clips = [','];
  if (kind === 'again') clips.push('reroll', ...faceClips(test));
  else {
    const alone = less ? 'penetrating' : 'exploding';
    clips.push(way === 'pile' ? 'compounding' : alone);
    const isUsual = test.op === '=' && test.n === highestFace(sides);
    if (!isUsual) clips.push('on', ...faceClips(test));
  }
  return once ? clips.concat(',', 'once') : clips;
}

// A pool with everything that is done to its dice.
function poolClips(pool) {
  const { count, sides, type, rolls, picks, low, high } = pool;
  const hasEdge = pool.edge && count === 2 && picks.length === 1;
  const clips = diceClips(hasEdge ? 1 : count, sides);
  if (type) clips.push(type);
  if (hasEdge) clips.push(edgeClip(picks[0].which === 'kh'));
  for (const rule of rolls) clips.push(...ruleClips(rule, sides));
  if (low !== null) clips.push(',', 'each at least', ...numberClips(low));
  if (high !== null) clips.push(',', 'each at most', ...numberClips(high));
  return hasEdge ? clips : clips.concat(choiceClips(pool));
}

const isPlusOrMinus = op => op === '+' || op === '-';

// Is this a sum in brackets that must be announced to be understood?
const isSpokenSum = ({ kind, times, a }) =>
  kind === 'sum' && !times && a.kind === 'do' && !!a.a && isPlusOrMinus(a.op);

// Parts of a list with a word between them.
const listClips = (items, word) => items.flatMap((item, i) => (i ? [',', word] : []).concat(treeClips(item)));

// The words of an operation. Inside a sum that is announced, plus and minus need no pause before them.
function operationClips({ op, a, b }, isTight) {
  if (!a) return ['minus'].concat(treeClips(b));
  const before = treeClips(a);
  const needsPause =
    (isPlusOrMinus(op) && !isTight) || before.includes(',') || isSpokenSum(a) || a.kind === 'do';
  return before.concat(needsPause ? ',' : [], OPERATION_WORDS[op], treeClips(b));
}

const betterClip = isHigher => (isHigher ? 'the higher of' : 'the lower of');

// Floor, the higher of two, and the other functions.
function callClips({ f: name, items }) {
  if (name === 'max' || name === 'min') return [betterClip(name === 'max')].concat(listClips(items, 'or'));
  if (name === 'abs') return ['the absolute value of'].concat(treeClips(items[0]));
  return treeClips(items[0]).concat(',', ROUNDING_WORDS[name]);
}

// Several rolls of which some are kept.
function groupClips(group) {
  const { items, picks, count1 } = group;
  const keepsOne = picks.length === 1 && picks[0].n === 1 && picks[0].which[0] === 'k' && !count1;
  if (keepsOne) return [betterClip(picks[0].which === 'kh')].concat(listClips(items, 'or'));
  return ['a group of'].concat(listClips(items, 'and'), choiceClips(group));
}

// A sum in brackets, or one that stands for equal parts.
function sumClips(node) {
  if (node.times) return numberClips(node.times).concat('times', ',', treeClips(firstPart(node)));
  return isSpokenSum(node) ? ['the total of'].concat(treeClips(node.a, true)) : treeClips(node.a);
}

const TREE_CLIPS = {
  number: node => numberClips(node.n),
  pool: poolClips,
  sum: sumClips,
  do: operationClips,
  call: callClips,
  group: groupClips,
  sets: node => numberClips(node.n).concat('sets of', treeClips(node.a)),
  test: ({ a, test }) =>
    treeClips(a).concat(test.op === '>=' ? [',', 'against'] : COMPARISON_WORDS[test.op], numberClips(test.n)),
  if: ({ op, a, b, items }) => [
    'if',
    ...treeClips(a),
    COMPARISON_WORDS[op],
    ...treeClips(b),
    ',',
    'then',
    ...treeClips(items[0]),
    ',',
    'otherwise',
    ...treeClips(items[1])
  ]
};

// The words of a whole tree.
function treeClips(node, isTight) {
  return TREE_CLIPS[node.kind](node, isTight);
}

// The words of one term of the short notation. `next` is the term behind it, which may name the damage for
// both.
function termClips(term, next) {
  const { kind, value, count, sides, keep, type } = term;
  const hasEdge = keep && keep.edge;
  const clips = kind === 'number' ? numberClips(value) : diceClips(hasEdge ? 1 : count, sides);
  const isNamedLater = next && next.kind === 'number' && next.type === type;
  if (type && !isNamedLater) clips.push(type);
  if (!keep) return clips;
  const isHigh = keep.which === 'high';
  if (hasEdge) return clips.concat(edgeClip(isHigh));
  if (keep.drop) return clips.concat(',', pickClips(isHigh ? 'dl' : 'dh', keep.drop));
  return clips.concat(',', pickClips(isHigh ? 'kh' : 'kl', keep.count));
}

/**
 * The roll as it was asked for.
 * @param {object} roll
 * @returns {string[]} clips
 */
export function nameClips(roll) {
  if (roll.tree) return treeClips(roll.tree);
  return roll.terms.flatMap((term, i) => {
    const sign = term.sign < 0 ? 'minus' : 'plus';
    let join = term.sign < 0 ? [sign] : [];
    if (i) join = [',', sign];
    return join.concat(termClips(term, roll.terms[i + 1]));
  });
}

// Numbers in a row: “4, 5 and 6”.
const rowClips = numbers =>
  numbers.flatMap((number, i) => {
    const join = i === numbers.length - 1 ? 'and' : ',';
    return (i ? [join] : []).concat(numberClips(number));
  });

/**
 * What came of a roll.
 * @param {object} roll
 * @param {object} result
 * @param {string} level how much to say: total, roll or dice
 * @returns {string[]} clips
 */
export function resultClips({ tree }, result, level) {
  const { dice, answers, sets, total } = result;
  const clips = [];
  if (level === 'dice' && dice.length > 1 && dice.length <= MAX_NAMED) {
    const kept = dice.filter(die => die.kept);
    const dropped = dice.filter(die => !die.kept && !die.rerolled);
    const counted = die => (die.counts === undefined ? die.value : die.counts);
    if (kept.length) clips.push('the dice show', ...rowClips(kept.map(counted)), '.');
    if (dropped.length) clips.push('dropped', ...rowClips(dropped.map(die => die.value)), '.');
  }
  const kind = tree ? tree.kind : null;
  if (kind === 'test') return clips.concat(total ? 'yes' : 'no');
  if (kind === 'if' && answers) clips.push(answers.get(tree) ? 'yes' : 'no', '.');
  clips.push('rolled');
  if (sets) return clips.concat(rowClips(sets));
  clips.push(...numberClips(total));
  if (tree && tree.count1) clips.push(total === 1 ? 'success' : 'successes');
  return clips;
}

/**
 * Lets the voice fall on the last word of each sentence.
 * @param {string[]} clips
 * @returns {string[]}
 */
export const withEndings = clips =>
  clips.map((clip, i) => {
    const isLast = i === clips.length - 1 || clips[i + 1] === '.';
    return isLast && clip.startsWith('m:') ? clip.replace('m:', 'e:') : clip;
  });

/**
 * A clip in letters, as a caption shows it.
 * @param {string} clip
 * @returns {string}
 */
export const lettersOf = clip =>
  clip
    .replace(/^d:(.*)$/, '$1 d')
    .replace(/^t:(.*)$/, '$1-')
    .replace(/^[me]:/, '')
    .replace(/ n$/, '');

// Clips as sentences.
const sentencesOf = clips =>
  clips
    .map(clip => (/^[.,]$/.test(clip) ? clip : ' ' + lettersOf(clip)))
    .join('')
    .replace(/- /g, '-')
    .trim()
    .replace(/(^|\. )([a-z])/g, (_, before, letter) => before + letter.toUpperCase());

/**
 * The words for a roll before it is thrown.
 * @param {object} roll
 * @returns {string}
 */
export const nameInWords = roll => (roll.tree ? sentencesOf(nameClips(roll)) : roll.spoken);

/**
 * The same sentences for a screen reader, which says them in the voice its owner knows and shows them in
 * braille.
 * @param {object} roll
 * @param {object} result
 * @param {boolean|string} announce the option: true, total, roll or dice
 * @returns {string}
 */
export function resultInWords(roll, result, announce) {
  const level = announce === true ? 'dice' : announce;
  const name = level === 'total' ? [] : nameClips(roll).concat('.');
  return sentencesOf(name.concat(resultClips(roll, result, level)));
}
