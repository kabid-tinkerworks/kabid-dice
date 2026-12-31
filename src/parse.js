// Reads dice notation. The short form is tried first, then the long one.

import { DAMAGE_TYPES } from './data/damage-types.js';
import { MAX_DICE, MAX_LENGTH, MAX_NUMBER, MAX_TERMS, SIDES } from './data/limits.js';
import { KabidDiceError, attempt, fail } from './errors.js';
import { readLong } from './long-reader.js';
import { finishTerms, readTerms } from './notation.js';
import { settings } from './settings.js';
import { isWhole } from './util.js';

// Reads what the short form does not know. When the long form cannot read it either, the message of the one
// that got further is shown.
function readLongOr(notation, shortError) {
  try {
    return readLong(notation, settings.strict);
  } catch (error) {
    const isHelpful =
      error instanceof KabidDiceError &&
      notation.trim() &&
      !/^Could not read|^Add a die or/.test(error.message);
    throw isHelpful ? error : shortError;
  }
}

/**
 * Reads notation without rolling.
 * @param {string} notation such as "2d6 + 3"
 * @returns {object} notation, spoken, terms, count and modifier. A roll in the long notation has a tree as
 *   well.
 * @throws {KabidDiceError} with a message and a position
 */
export function parse(notation) {
  if (typeof notation !== 'string') fail('Dice notation must be text, such as "2d6 + 3".', notation, 0);
  if (notation.length > MAX_LENGTH) {
    fail('Use at most ' + MAX_LENGTH + ' characters.', notation, MAX_LENGTH);
  }
  const short = attempt(() => finishTerms(readTerms(notation, 0, true).terms, notation));
  if (!short.error) return short.value;
  const long = readLongOr(notation, short.error);
  if (long.tree.kind === 'sets') return long;
  // “5d6 drop lowest 2” is a plain roll once it is written short.
  const plain = attempt(() => {
    const { terms } = readTerms(long.notation, 0, true);
    terms
      .filter(term => term.kind === 'dice')
      .forEach((term, i) => {
        if (long.terms[i].pool.edge && term.keep) term.keep.edge = true;
      });
    return finishTerms(terms, notation);
  });
  return plain.error ? long : plain.value;
}

// Takes over which dice a term keeps, as far as it makes sense.
function checkedKeep({ keep, count }) {
  if (!keep || keep.count >= count) return null;
  const checked = { which: keep.which, count: keep.count };
  if (keep.drop === count - keep.count) checked.drop = keep.drop;
  if (keep.edge === true && keep.count === 1 && count === 2) checked.edge = true;
  return checked;
}

// A clean copy of a term that somebody may have changed.
function checkedTerm(term, refuse) {
  if (!term || (term.sign !== 1 && term.sign !== -1)) refuse();
  const { kind, sign, value, count, sides, keep, type } = term;
  if (type && !DAMAGE_TYPES.includes(type)) refuse();
  const typed = type ? { type } : {};
  if (kind === 'number') {
    if (!isWhole(value, 0, MAX_NUMBER)) refuse();
    return Object.assign({ kind, sign, value }, typed);
  }
  if (kind !== 'dice' || !SIDES.includes(sides) || !isWhole(count, 1, MAX_DICE)) refuse();
  if (keep && (!['high', 'low'].includes(keep.which) || !isWhole(keep.count, 1, count))) refuse();
  return Object.assign({ kind, sign, count, sides, keep: checkedKeep(term) }, typed);
}

/**
 * Accepts text or something parse() returned. Such an object may have been changed, so it is checked again.
 * @param {string|object} given
 * @returns {object} the same as parse() returns
 */
export function parsed(given) {
  if (!given || typeof given !== 'object' || !Array.isArray(given.terms)) return parse(given);
  if (given.tree) return readLong(String(given.notation), false);
  const refuse = () => fail('This parsed roll was changed and no longer makes sense.', given, 0);
  if (!given.terms.length || given.terms.length > MAX_TERMS) refuse();
  return finishTerms(
    given.terms.map(term => checkedTerm(term, refuse)),
    given.notation
  );
}
