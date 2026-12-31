// The result of a roll: the total, every die, and the roll in words.

import { MAX_SINGLE } from './data/limits.js';
import { rollPool } from './dice-chains.js';
import { keptOf } from './terms.js';
import { resultOfTree } from './tree-result.js';
import { listed, signed, sumBy } from './util.js';

// The dice of one term in words: “6 and 5 kept, 2 dropped”.
function diceWords(values, kept, sum) {
  if (values.length > MAX_SINGLE) return values.length + ' dice making ' + sum;
  const dropped = values.filter((_, i) => !kept[i]);
  return (
    listed(values.filter((_, i) => kept[i])) +
    (dropped.length ? ' kept, ' + listed(dropped) + ' dropped' : '')
  );
}

/**
 * Adds up the drawn faces.
 * @param {object} roll what parse() gave
 * @param {(number[][]|object[][]|Function)} rolled for the short notation the faces of each term, for the
 *   long one what resultOfTree() takes
 * @returns {object} the public result
 */
export function resultOf(roll, rolled) {
  if (roll.tree) return resultOfTree(roll, rolled);
  const dice = [];
  const words = [];
  let total = roll.modifier;
  let next = 0;
  roll.terms.forEach((term, i) => {
    const plus = i ? 'plus ' : '';
    const join = term.sign < 0 ? 'minus ' : plus;
    if (term.kind === 'number') {
      words.push(join + term.value);
      return;
    }
    const values = rolled[next++];
    const kept = keptOf(term, values);
    values.forEach((value, k) => {
      dice.push({ sides: term.sides, value, type: term.type || null, kept: kept[k], sign: term.sign });
    });
    const sum = sumBy(values, (value, k) => (kept[k] ? value : 0));
    total += term.sign * sum;
    words.push(join + diceWords(values, kept, sum));
  });
  return {
    notation: roll.notation,
    dice,
    modifier: roll.modifier,
    total,
    text: roll.spoken + ': ' + words.join(', ') + ', total ' + signed(total)
  };
}

/**
 * Throws the dice of a roll and adds them up.
 * @param {object} roll what parse() gave
 * @param {function(number): number} draw
 * @returns {object} the public result
 */
export function drawResult(roll, draw) {
  if (roll.tree) return resultOf(roll, pool => rollPool(pool, draw));
  const dice = roll.terms.filter(term => term.kind === 'dice');
  return resultOf(
    roll,
    dice.map(term => Array.from({ length: term.count }, () => draw(term.sides)))
  );
}
