// The dice of one term, such as 4d6kh3: how many count, which of them, and what they make on average.

import { sumBy } from './util.js';

/**
 * How many dice of a term count.
 * @param {object} term
 * @returns {number}
 */
export const keptCount = term => (term.keep ? term.keep.count : term.count);

/**
 * Which dice of a term count.
 * @param {object} term
 * @param {number[]} values what each die shows
 * @returns {boolean[]}
 */
export function keptOf(term, values) {
  if (!term.keep) return values.map(() => true);
  const way = term.keep.which === 'high' ? -1 : 1;
  const chosen = values
    .map((_, i) => i)
    .sort((i, j) => way * (values[i] - values[j]) || i - j)
    .slice(0, term.keep.count);
  return values.map((_, i) => chosen.includes(i));
}

/**
 * The mean of the kept dice: the sum over the faces of the expected number of kept dice that show at least
 * that face.
 * @param {object} term
 * @returns {number}
 */
export function meanOfDice(term) {
  const { count: n, sides, keep } = term;
  if (!keep) return (n * (sides + 1)) / 2;
  const k = keep.count;
  const logs = [0]; // the logarithms of the factorials
  for (let i = 1; i <= n; i++) logs.push(logs[i - 1] + Math.log(i));
  let mean = k;
  for (let face = 2; face <= sides; face++) {
    const p = (sides - face + 1) / sides;
    for (let i = 1; i <= n; i++) {
      const chance = Math.exp(logs[n] - logs[i] - logs[n - i] + i * Math.log(p) + (n - i) * Math.log(1 - p));
      mean += chance * (keep.which === 'high' ? Math.min(i, k) : Math.max(0, i - (n - k)));
    }
  }
  return mean;
}

// The mean of a sum of terms.
const meanOfTerms = terms =>
  sumBy(terms, term => term.sign * (term.kind === 'dice' ? meanOfDice(term) : term.value));

/**
 * Is a number the printed average of these dice? Printed averages are rounded, mostly down.
 * @param {number|string} number
 * @param {object[]} terms
 * @returns {boolean}
 */
export const isAverage = (number, terms) => Math.abs(Number(number) - meanOfTerms(terms)) <= 1;
