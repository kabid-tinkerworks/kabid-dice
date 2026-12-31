// Messages that are given in more than one place.

import { MAX_DICE, MAX_TERMS } from './limits.js';

export const MESSAGES = {
  tooManyDice: 'Use at most ' + MAX_DICE.toLocaleString('en-US') + ' dice in one roll.',
  tooManyTerms: 'Use at most ' + MAX_TERMS + ' terms.',
  noDice: 'Add at least one die, such as 1d6.',
  noDie: 'Roll at least one die.',
  numberTooLarge: 'Use numbers up to 1,000,000.',
  advantage: 'Advantage is for a single die, such as 1d20 adv. For more dice write 4d6kh3.',
  scanTarget: 'Scan an element, a list of elements or a CSS selector.'
};
