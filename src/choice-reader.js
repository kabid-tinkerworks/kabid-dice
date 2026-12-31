// Reads a choice in the long notation: 1d6 > 3 ? 2d6 : 1, or “if 1d6 is more than 3 then 2d6, otherwise 1”.

import { CHOICE, SAME_COMPARISON } from './long-patterns.js';

const numberNode = n => ({ kind: 'number', n });

/**
 * Is the comparison that starts here the question of a choice? In front of a question mark the last
 * comparison is about the total, and > means more than, as in arithmetic.
 * @param {object} reader a LongReader
 * @returns {boolean}
 */
export function isQuestionAhead(reader) {
  const { text, openIfs } = reader;
  let at = reader.placeAfterSpace();
  const mark = reader.matchAt(CHOICE.comparison, at);
  if (!mark) return false;
  // “then” or “is” as a word of its own, not as the end of another.
  const isWordAt = (pattern, place) =>
    openIfs > 0 && !!reader.matchAt(pattern, place) && !/[a-z]/i.test(text[place - 1]);
  let depth = 0;
  for (at += mark[0].length; at < text.length; at++) {
    const letter = text[at];
    if (/[([{]/.test(letter)) depth++;
    else if (/[)\]}]/.test(letter)) {
      if (depth === 0) return /^\s*\?/.test(text.slice(at + 1));
      depth--;
    } else if (depth === 0) {
      if (letter === '?' || isWordAt(CHOICE.thenAhead, at)) return true;
      if (letter === ':' || (letter === ',' && !openIfs)) return false;
      if (reader.matchAt(CHOICE.comparison, at) || isWordAt(CHOICE.is, at)) return false;
    }
  }
  return false;
}

// Which operation the words of a comparison stand for.
function operationInWords([, atLeast, atMost, moreThan, lessThan, not]) {
  if (atLeast) return '>=';
  if (atMost) return '<=';
  if (moreThan) return '>';
  if (lessThan) return '<';
  return not ? '!=' : '=';
}

// Reads “is at least 10”, “is 10 or more” into the node. Returns the last thing that was read, or null.
function readComparisonInWords(reader, node) {
  const words = reader.eat(CHOICE.comparisonInWords);
  if (!words) {
    reader.refuse('Say what to compare with, as in “if 1d6 is more than 3 then 2d6, otherwise 1”.');
  }
  node.op = operationInWords(words);
  node.b = reader.readSum();
  reader.skipSpace();
  if (node.op !== '=') return words;
  const orMore = reader.eat(CHOICE.orMore);
  if (orMore) node.op = orMore[1] ? '>=' : '<=';
  return orMore;
}

// The comparison inside brackets that came to 1 or 0, as in (1d6 > 3) ? 2d6 : 1. Null when the node is
// something else.
function comparisonInBrackets(node) {
  const inner = node.kind === 'sum' && !node.times ? node.a : null;
  if (!inner || inner.kind !== 'if') return null;
  const isYesOrNo = inner.items.every((item, i) => item.kind === 'number' && item.n === 1 - i);
  return isYesOrNo ? inner : null;
}

// Reads what to roll for an answer. Words such as “hit” are no roll.
function readAnswer(reader) {
  reader.skipSpace();
  const isWord = /[a-z“"']/i.test(reader.text[reader.at] || '');
  if (isWord && !reader.matchAt(CHOICE.answer, reader.at)) {
    reader.refuse('For each answer, write dice or a number, such as 2d6 or 0.');
  }
  return readChoice(reader);
}

// Reads both answers. In words the second may be left out, and is 0 then.
function readAnswers(reader, inWords) {
  const yes = readAnswer(reader);
  reader.skipSpace();
  if (reader.eat(inWords ? CHOICE.otherwise : CHOICE.colon)) return [yes, readAnswer(reader)];
  if (!inWords) {
    reader.refuse('Write : and what to roll when the answer is no, as in 1d6 > 3 ? 2d6 : 1.');
  }
  return [yes, numberNode(0)];
}

/**
 * Reads a sum, and the choice it may begin.
 * @param {object} reader a LongReader
 * @returns {object} the node of the choice, or that of the sum when there is no choice
 */
export function readChoice(reader) {
  reader.skipSpace();
  const start = reader.at;
  const inWords = !!reader.eat(CHOICE.if);
  if (inWords) reader.openIfs++;
  const first = reader.readSum();
  const node = { kind: 'if', op: '!=', a: first, b: numberNode(0), items: null };
  reader.skipSpace();
  let compared = null;
  if (inWords || isQuestionAhead(reader)) compared = reader.eat(CHOICE.comparison);
  if (compared) {
    node.op = SAME_COMPARISON[compared[0]] || compared[0];
    node.b = reader.readSum();
  } else if (inWords) compared = readComparisonInWords(reader, node);
  reader.skipSpace();
  if (!inWords && compared && reader.text[reader.at] === ')') {
    node.items = [numberNode(1), numberNode(0)]; // the first half of (1d6 > 3) ? … : …
    return node;
  }
  const inner = compared ? null : comparisonInBrackets(first);
  if (inner) Object.assign(node, { op: inner.op, a: inner.a, b: inner.b });
  if (inWords) {
    reader.openIfs--;
    if (!reader.eat(CHOICE.then)) {
      reader.refuse('Write “then” and what to roll, as in “if 1d6 is more than 3 then 2d6, otherwise 1”.');
    }
  } else if (!reader.eat(CHOICE.question)) return first;
  node.items = readAnswers(reader, inWords);
  node.index = start;
  return node;
}
