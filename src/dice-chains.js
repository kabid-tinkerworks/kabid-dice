// The dice of a pool in the long notation. One die may set off others: it is rolled again, or it explodes.
// All that comes from one die of the pool is a chain:
//   rolls  every die that is thrown, as {value, wave}, with `gone` when it is rolled again and `extra` when
//          it exploded
//   parts  what counts, as {value, rolls}
//   sum    of the parts

import { FATE, MAX_EXTRA } from './data/limits.js';
import { explosionOf, passes, withinLimits } from './tree.js';
import { sumBy } from './util.js';

/**
 * Throws one die of a pool with all it sets off.
 * @param {object} pool
 * @param {function(number): number} draw
 * @returns {{rolls: object[], parts: object[], sum: number}}
 */
export function rollChain(pool, draw) {
  const drawFace = () => (pool.sides === FATE ? draw(3) - 2 : draw(pool.sides));
  let last = { value: drawFace(), wave: 0 };
  const rolls = [last];
  const throwNext = extra => {
    last = Object.assign({ value: drawFace(), wave: last.wave + 1 }, extra);
    rolls.push(last);
  };
  for (const rule of pool.rolls) {
    if (rule.kind !== 'again') continue;
    for (let n = 0; n < MAX_EXTRA && passes(rule.test, last.value); n++) {
      last.gone = true;
      throwNext();
      if (rule.once) break;
    }
  }
  const parts = [{ value: withinLimits(pool, last.value), rolls: [last] }];
  const explosion = explosionOf(pool);
  if (explosion) {
    for (let n = 0; n < MAX_EXTRA && passes(explosion.test, last.value); n++) {
      throwNext({ extra: true });
      const value = withinLimits(pool, last.value) - explosion.less;
      if (explosion.way === 'pile') {
        parts[0].value += value;
        parts[0].rolls.push(last);
      } else parts.push({ value, rolls: [last] });
      if (explosion.once) break;
    }
  }
  return { rolls, parts, sum: sumBy(parts, part => part.value) };
}

/**
 * Throws all dice of a pool.
 * @param {object} pool
 * @param {function(number): number} draw
 * @returns {object[]} one chain for each die
 */
export const rollPool = (pool, draw) => Array.from({ length: pool.count }, () => rollChain(pool, draw));
