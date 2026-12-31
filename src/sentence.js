// Does a sentence choose among the dice of a roll? Then their sum would be wrong, and the notation stays
// text.
//
// What the dice are decides how much it takes. An amount, “2d6 fire damage” or “regains 2d8 hit points”, is a
// sum unless the sentence plainly names dice to choose: “the higher”, “the best three”, “one die”. Bare dice,
// “Roll 2d20”, already stay text when something is chosen, kept, dropped or counted, unless that is clearly
// another thing: “choose one target”. The sentence is read word by word: a verb that chooses, then what it
// chooses.

import { WORDS, isMark, isTotal, thingAt, wordsOf } from './named-thing.js';
import { isAverage } from './terms.js';
import { TEXT, WINDOW } from './text-patterns.js';
import { sumBy } from './util.js';

const SENTENCE_END = /[.!?]["”’)\]]*(?:\s+|$)/;
const NEXT_DICE = /\d*d(?:%|\d)/i;
const APART = /^(?:separately|individually)$/;

// The first words as far as the next dice.
const upToDice = text => wordsOf(text.split(NEXT_DICE)[0]);

// What a verb does with the dice, or '' when it is no such verb.
function verbKind(word) {
  if (WORDS.choose.test(word)) return 'choose';
  if (WORDS.add.test(word)) return 'add';
  return WORDS.weak.test(word) ? 'weak' : '';
}

// Is what a verb picks out one or some of the dice?
function picksDice(kind, verb, thing, isAmount) {
  if (!isAmount && thing.whichever) return true;
  if (thing.other) return false;
  if (thing.rank) return true;
  const isLeftOpen = !thing.next || thing.next === 'between'; // “2d20 and choose”
  if (!isAmount && isLeftOpen && /^(?:choos|pick|select)/.test(verb)) return true;
  if (thing.face && /^(?:count|re-?roll)/.test(verb)) return true;
  if (isAmount) return kind !== 'add' && thing.die && (thing.many || thing.each || thing.pointer);
  if (kind === 'add') return thing.number;
  return thing.many || thing.die || thing.face || thing.each || (kind === 'choose' && thing.pointer);
}

// Does the verb at this word pick dice, as in “choose one”, and not something else?
function choosesAt(words, at, isAmount) {
  const verb = words[at];
  const kind = verbKind(verb);
  if (!kind) return false;
  if (at > 0 && WORDS.article.test(words[at - 1]) && kind !== 'weak') return false; // “the use of it”
  // “goes first”
  if (/^go/.test(verb) && /^(?:first|second|third|last)$/.test(words[at + 1] || '')) return false;
  return picksDice(kind, verb, thingAt(words, at + 1), isAmount);
}

// Without a verb: “higher counts”, “best three”, “one for each attack”, “each die on its own”.
function startsWithChoice(words, at, isAmount) {
  const thing = thingAt(words, at);
  if (thing.other) return false;
  if (thing.rank) {
    // “Highest total goes first”
    if (isTotal(words[at + 1]) && !WORDS.rank.test(words[at + 2] || '')) return false;
    const decides = /^(?:counts?|wins?|applies|stands?)$/.test(thing.next);
    return !isAmount || thing.die || !thing.next || decides;
  }
  if (thing.each) {
    if (!isAmount) return thing.die || thing.many || thing.face;
    return thing.die && (words.includes('separately') || words.includes('individually'));
  }
  if (isAmount || !thing.many || /^\d+$/.test(words[at])) return false;
  return thing.die || /^(?:to|for|per|as|is|are|counts?)$/.test(thing.next);
}

// How many words to pass over that only link two parts of a sentence.
function skipLinks(words) {
  const isLink = (word, i) => {
    if (isMark(word)) return !/[.!?]/.test(word);
    return WORDS.link.test(word) && (word !== 'the' || !!verbKind(words[i + 1] || ''));
  };
  const first = words.findIndex((word, i) => !isLink(word, i));
  return first < 0 ? words.length : first;
}

// “if the dice match”, “if both show the same number”: compared, not added up.
function isMatching(words, at) {
  if (words[at] === 'same') return WORDS.die.test(words[at + 1] || '');
  if (!/^match(?:es|ing)?$/.test(words[at])) return false;
  const before = words.slice(Math.max(0, at - 4), at);
  return before.some(word => WORDS.die.test(word) || /^(?:they|both|two)$/.test(word));
}

// Words that no plain sum has beside it.
const isNoSum = (words, at) =>
  /^(?:explod.*|separately|individually|differences?|doubles)$/.test(words[at]) || isMatching(words, at);

// Do the words behind the dice make them an amount, such as “extra damage”?
function isAmountBehind(words) {
  let at = 0;
  while (at < 4 && WORDS.unitPrefix.test(words[at] || '')) at++;
  const isUnit = WORDS.unit.test(words[at] || '');
  if (isUnit && (words[at] !== 'hit' || /^points?$/.test(words[at + 1] || ''))) return true;
  return at > 0 && WORDS.unit.test(words[at - 1]);
}

// Do the words in front of the dice make them an amount, as “deals” does?
function isAmountAhead(words) {
  let at = words.length - 1;
  while (at >= 0 && words.length - at <= 4 && WORDS.givesFiller.test(words[at])) at--;
  if (at < 0) return false;
  const word = words[at];
  const before = words[at - 1];
  if (WORDS.gives.test(word)) return !(word === 'hit' && before === 'to');
  return word === 'take' && at > 0 && !WORDS.link.test(before) && !isMark(before);
}

// “the higher of 2d20”, “the best three of 4d6”, “one of 2d20”
function isChoiceOf(words, isAmount) {
  let at = words.length - 1;
  while (at >= 0 && (/^(?:the|a|your|my|these|those|:)$/.test(words[at]) || WORDS.die.test(words[at]))) at--;
  if (at <= 0 || !/^(?:of|from|among|on)$/.test(words[at])) return false;
  let hasRank = false;
  let hasMany = false;
  let hasDie = false;
  for (at--; at >= 0; at--) {
    const word = words[at];
    if (WORDS.rank.test(word)) hasRank = true;
    else if (WORDS.many.test(word)) hasMany = hasMany || !/^\d+$/.test(word);
    else if (WORDS.die.test(word)) hasDie = true;
    else if (!/^(?:the|of|your)$/.test(word)) break;
  }
  return hasRank || (hasMany && (hasDie || !isAmount));
}

// “Take the higher when you roll 2d20.”
const isChosenBefore = words =>
  words.some((word, i) => verbKind(word) && thingAt(words, i + 1).rank && choosesAt(words, i, false));

// Does this word tell the dice apart, whatever the verb: “settle on one”, “compare the two”, “with the lowest
// dropped”?
function tellsApart(words, at) {
  const word = words[at];
  const before = words[at - 1] || '';
  const isAlone =
    /^(?:one|either|neither|another)$/.test(word) &&
    !/^(?:for|per|than|of|by|from|no|every|each|level)$/.test(before);
  const isPair = /^(?:two|three|both)$/.test(word) && before === 'the';
  const thing = thingAt(words, at);
  if (thing.other) return false;
  if ((isAlone || isPair) && /^(?:|and|or|to|as)$/.test(thing.next)) return true;
  if (/^(?:the|your)$/.test(word) && (thing.rank || (thing.many && thing.die))) return true;
  return WORDS.each.test(word) && !/^(?:for|on|per|to)$/.test(before) && (thing.die || thing.pointer);
}

// Does the rest of the sentence with the dice choose among them?
function choosesInRest(words, isAmount) {
  const first = skipLinks(words);
  if (startsWithChoice(words, first, isAmount)) return true;
  const text = words.slice(words.findIndex(word => !isMark(word))).join(' ');
  if (!isAmount && /^(?:your|(?:the )?\S+['’]s) choice\b/i.test(text)) return true;
  return words.some((word, i) => {
    if (choosesAt(words, i, isAmount)) return true;
    if (!isAmount) return isNoSum(words, i) || tellsApart(words, i);
    return APART.test(word) && words.slice(Math.max(0, i - 3), i).some(before => WORDS.die.test(before));
  });
}

// Do the first words of the next sentence choose among the dice?
function choosesInNext(text, isAmount) {
  const all = upToDice(text);
  const stop = all.findIndex(word => /[.!?;]/.test(word));
  const words = stop < 0 ? all : all.slice(0, stop);
  const first = skipLinks(words);
  // “On a hit, choose one from the list” is about something else, unless dice are named.
  const needsDice =
    isAmount || /^(?:on|if|when|whenever|after|before|at|once|unless|with|in|for)$/.test(words[first] || '');
  if (startsWithChoice(words, first, isAmount)) return true;
  // “The player may choose one.”
  for (let i = first; i < Math.min(words.length, first + 5); i++) {
    if (choosesAt(words, i, needsDice)) return true;
  }
  return !isAmount && words.some((_, i) => isNoSum(words, i));
}

/**
 * Does the text around a roll ask the reader to choose among its dice?
 * @param {object} roll what the notation says
 * @param {string} before the text in front of it
 * @param {string} after the text behind it
 * @param {string} below the next line
 * @returns {boolean}
 */
export function choosesDice(roll, before, after, below) {
  const loose = roll.terms.filter(term => term.kind === 'dice' && !term.keep);
  if (sumBy(loose, term => term.count) < 2) return false; // nothing to choose from
  const type = TEXT.typed.exec(after);
  const rest = type ? after.slice(type[0].length) : after;
  const behind = rest.slice(0, WINDOW * 2) + (below ? '. ' + below.slice(0, WINDOW) : '');
  const near = before.slice(-WINDOW);
  const ahead = near.replace(/[(\[]\s*$/, '');
  const isInBrackets = ahead.length < near.length;
  const sentenceAhead = ahead.split(/[.!?]["”’)\]]*\s+/).pop();
  const wordsAhead = wordsOf(sentenceAhead);
  const printed = TEXT.average.exec(ahead);
  const isAmount =
    !!type ||
    roll.terms.some(term => term.type) ||
    isAmountBehind(wordsOf(behind)) ||
    isAmountAhead(wordsAhead) ||
    (isInBrackets && !!printed && isAverage(printed[1], roll.terms));

  if (isChoiceOf(wordsAhead, isAmount)) return true;
  // What stands before earlier dice is theirs.
  if (!isAmount && !NEXT_DICE.test(sentenceAhead) && isChosenBefore(wordsAhead)) return true;
  // The rest of this sentence as far as the next dice, then only the first words of the next sentence.
  const end = SENTENCE_END.exec(behind);
  const sentence = end ? behind.slice(0, end.index) : behind;
  if (choosesInRest(upToDice(sentence), isAmount)) return true;
  if (!end || NEXT_DICE.test(sentence)) return false;
  return choosesInNext(behind.slice(end.index + end[0].length), isAmount);
}
