// The patterns of the long notation. All are matched at one place. Where people write the same thing in
// several ways, all of them are here: in signs as at virtual tables, and in plain English.

import { FACE_PLURALS, SMALL_NUMBERS } from './data/number-words.js';

const ONE_TO_TEN = SMALL_NUMBERS.slice(1, 11).join('|');
const PLURALS = SMALL_NUMBERS.slice(1, 11).map((_, i) => FACE_PLURALS[i + 1]);
const COMPARISON = '>=|=>|<=|=<|<>|!=|==?|>|<|≥|≤';
const ALSO = String.raw`(?:,\s*)?(?:(?:and|then)\s+)?`;

const exact = source => new RegExp(source, 'y');
const anyCase = source => new RegExp(source, 'iy');

/** Around the whole roll. */
export const ROLL = {
  // “/roll …”, “!r …”.
  command: /\s*(?:[/!]\s*r(?:oll)?\b\s*)?/iy,
  sets: anyCase(
    String.raw`(\d+)\s+(?=\d*d(?:%|f|\d)|[({])|(\d+|${ONE_TO_TEN.replace('one|', '')})\s+sets?\s+of\s+`
  ),
  rounded: /,?\s*round(?:ed)?(?:\s+(down|up))?(?![a-z])/iy,
  against: /(?:against|versus|vs\.?|to\s+beat)\s+(\d+)(?![a-z\d])/iy,
  // A damage type has a pattern of its own.
  label: /\s*\[([^[\]]{1,60})\]/y
};

/** Arithmetic. */
export const ARITHMETIC = {
  minus: /-/y,
  plus: /\+/y,
  power: /\*\*|\^/y,
  product: /\*|\/|%|x(?=\s*[\d({d])|(?:times|multiplied by|divided by)(?![a-z])|(?<=\)\s*)(?=\()/iy,
  sum: /\+|-|(?:plus|minus)(?![a-z])/iy,
  open: /\(/y,
  close: /\)/y,
  comma: /,/y,
  openGroup: /\{/y,
  closeGroup: /\}/y,
  call: /(floor|ceil|round|abs|min|max)\s*\(/iy,
  half: /(half|double|twice)\s+(?:of\s+)?/iy,
  repeat: /(\d+)\s*x\s*(?=[({]|\d*d(?:%|f|\d))/iy,
  best: /(?:the\s+)?(better|best|higher|highest|worse|worst|lower|lowest)\s+of\s+/iy,
  nextOfBest: /,?\s*(?:and|or)(?![a-z])|,/iy,
  number: /\d+(?:\.\d+)?/y
};

/** Dice. */
export const DICE = {
  die: /d(%|f(?![a-z])|\d+)/iy,
  dieBehindBrackets: /d(?:%|f|\d)/iy,
  count: /(\d*)(?=d(?:%|f(?![a-z])|\d))/iy,
  digits: /\d+/y,
  countInWords: anyCase(String.raw`(${ONE_TO_TEN})\s+(?=d(?:%|\d))`),
  coinsOrFate: anyCase(String.raw`(\d+|an?|${ONE_TO_TEN})\s+(?:(fate|fudge)\s+(?:dice|die)|coins?)(?![a-z])`)
};

/** Choices: 1d6 > 3 ? 2d6 : 1, or “if 1d6 is more than 3 then 2d6, otherwise 1”. */
export const CHOICE = {
  comparison: exact(COMPARISON),
  if: /if(?![a-z])/iy,
  is: /(?:is|are)(?![a-z])/iy,
  comparisonInWords: anyCase(
    String.raw`(?:is|are)(?![a-z])\s*(?:(at\s+least)|(at\s+most)|` +
      String.raw`((?:more|greater|higher|larger)\s+than|over|above)|` +
      String.raw`((?:less|lower|smaller|fewer)\s+than|under|below)|` +
      String.raw`(not)(?:\s+equal\s+to)?|(?:exactly|equal\s+to))?(?![a-z])`
  ),
  orMore: /or\s+(?:(more|higher|better|above|over|greater)|less|lower|fewer|under|below)(?![a-z])/iy,
  thenAhead: /then(?![a-z])/iy,
  then: /,?\s*then(?![a-z])/iy,
  otherwise: /[,;]?\s*(?:otherwise|or\s+else|else)(?![a-z])/iy,
  question: /\?/y,
  colon: /:/y,
  // Words such as “hit” are no roll.
  answer: anyCase(
    String.raw`(?:d(?:%|f|\d)|if|floor|ceil|round|abs|min|max|half|double|twice|the|` +
      String.raw`better|best|higher|highest|worse|worst|lower|lowest|an?|${ONE_TO_TEN})(?![a-z])|d\d`
  )
};

/** Changes to a pool of dice, in words. */
export const CHANGE_WORDS = {
  // “6”, “sixes”, “each 1”, “9 or higher”, “2 or less”, “5+”.
  face: anyCase(
    String.raw`\s*(?:an?\s+|each\s+|every\s+|the\s+|all\s+)?(?:(\d+)s?|(${PLURALS.join('|')}))` +
      String.raw`(\+|\s+(?:or|and)\s+(?:more|higher|better|up|above|over|less|lower|fewer|under|below))?` +
      String.raw`(?![a-z\d])`
  ),
  keep: anyCase(
    ALSO +
      String.raw`(keep|keeping|take|taking|use|using|drop|dropping|lose)\s+(?:the\s+)?` +
      String.raw`(?:(lowest|highest|worst|best|low|high)\s*)?(?:(\d+|${ONE_TO_TEN})\b)?\s*` +
      String.raw`(lowest|highest)?(?:\s+(?:dice|die|rolls?|results?))?(?![a-z])`
  ),
  advantage: /(?:with\s+)?(advantage|disadvantage|adv|dis)(?![a-z])/iy,
  reroll: anyCase(ALSO + String.raw`re-?roll(?:ing|s)?(?![a-z])`),
  once: /\s+once(?![a-z])/iy,
  explode: anyCase(
    ALSO +
      String.raw`(explod(?:e|es|ing)|compound(?:s|ing)?|pil(?:e|es|ing)\s+up|penetrat(?:e|es|ing))(?![a-z])`
  ),
  on: /\s+on(?![a-z])/iy,
  onlyOnce: /,?\s+(?:only\s+)?once(?![a-z])/iy,
  lessOne: /,?\s*each\s+extra\s+(?:one\s+|die\s+)?less\s+1(?!\d)/iy,
  limit: anyCase(
    String.raw`(?:,\s*)?(?:(?:and|each)\s+)?` +
      String.raw`(at\s+least|minimum(?:\s+of)?|min|at\s+most|maximum(?:\s+of)?|max)\s+` +
      String.raw`(\d+)(?:\s+each)?(?![a-z\d])`
  ),
  count: anyCase(ALSO + String.raw`count(?:ing|s)?(?![a-z])`),
  successes: /\s+(?:the\s+)?(?:successes|hits)(?:\s+(?:on|of|with))?/iy,
  evenOrOdd: /\s+(?:the\s+)?(even|odd)(?:\s+(?:dice|ones|numbers))?(?![a-z])/iy,
  takeOff: anyCase(
    ALSO +
      String.raw`(?:less|minus|subtract|take\s+off)\s+(?=(?:each|every)\s+\d|\d+s(?![a-z])|` +
      String.raw`(?:${PLURALS.slice(0, 6).join('|')})(?![a-z]))`
  )
};

/** Changes to a pool of dice, in signs. */
export const CHANGE_SIGNS = {
  comparison: exact(String.raw`\s*(${COMPARISON})\s*(-?\d+)`),
  bareNumber: /(-?\d+)/y,
  extraDice: /([AD])(\d*)(?![a-z])/y, // 1d20A2: with two more dice, the highest counts
  even: /even(?![a-z])/iy,
  odd: /odd(?![a-z])/iy,
  explode: /(!!p|!!|!p|!o|!|xo(?![a-z])|x(?![a-z({])(?!\d*d(?:\d|%|f))|ie(?![a-z])|e(?![a-z]))/iy,
  reroll: /r(r|o)?(?![a-z])/iy,
  least: /m(?:in?)?(\d+)/iy,
  most: /max?(\d+)/iy,
  sort: /s([ad])?(?![a-z\d])/iy,
  critical: /c([sf])(?![a-z])/iy,
  keep: /(?!d(?:iv|is))(kh|kl|dh|dl|ph|pl|k|d)(\d*)(?=$|[^a-z]|[kdpmrtsceix])/iy,
  target: /t(\d+)/iy,
  failures: /f(?=[\d<>=\s])/iy
};

/** Other ways to write a sign of comparison. */
export const SAME_COMPARISON = { '=>': '>=', '=<': '<=', '<>': '!=', '==': '=', '≥': '>=', '≤': '<=' };

/** Other ways to write an operation. Two brackets side by side are multiplied. */
export const SAME_OPERATION = {
  '^': '**',
  'x': '*',
  '': '*',
  'times': '*',
  'multiplied by': '*',
  'divided by': '/',
  'plus': '+',
  'minus': '-'
};
