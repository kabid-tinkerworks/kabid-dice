// The mean, the lowest and the highest total of a roll.

import { boundsOf, meanOfTree } from './odds.js';
import { parsed } from './parse.js';
import { keptCount, meanOfDice } from './terms.js';

// Adds up a figure for each dice term, together with the fixed numbers.
const sumOfDice = (roll, figureOf) =>
  roll.terms
    .filter(term => term.kind === 'dice')
    .reduce((sum, term) => sum + term.sign * figureOf(term), roll.modifier);

/**
 * The lowest and the highest total of a roll that is read already.
 * @param {object} roll
 * @returns {number[]}
 */
export function boundsOfRoll(roll) {
  if (roll.tree) return boundsOf(roll.tree);
  // Dice that are taken away count the other way round.
  return [1, -1].map(way => sumOfDice(roll, term => keptCount(term) * (term.sign === way ? 1 : term.sides)));
}

/**
 * The mean of the total, including kept and dropped dice.
 * @param {string|object} notation text, or a result of parse()
 * @returns {number}
 */
export function average(notation) {
  const roll = parsed(notation);
  return roll.tree ? meanOfTree(roll.tree) : sumOfDice(roll, meanOfDice);
}

/**
 * The lowest possible total.
 * @param {string|object} notation text, or a result of parse()
 * @returns {number}
 */
export const min = notation => boundsOfRoll(parsed(notation))[0];

/**
 * The highest possible total. Infinity for dice that may explode for ever.
 * @param {string|object} notation text, or a result of parse()
 * @returns {number}
 */
export const max = notation => boundsOfRoll(parsed(notation))[1];
