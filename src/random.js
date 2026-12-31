// Random numbers: the secure generator of the browser, a repeatable stream from a seed, or a source of the
// page's own.

import { root } from './browser.js';
import { fail } from './errors.js';
import { settings } from './settings.js';
import { WORD_RANGE } from './util.js';

const pool = new Uint32Array(64);
let used = pool.length;

// The next 32 random bits of the browser's cryptographic generator, fetched 64 words at a time.
function secureWord() {
  if (used === pool.length) {
    if (!root.crypto || !root.crypto.getRandomValues) {
      fail('No secure random source here. Pass the option “random”.');
    }
    root.crypto.getRandomValues(pool);
    used = 0;
  }
  return pool[used++];
}

// Words past the last whole multiple of `sides` are thrown away, so every face is equally likely.
function faceFrom(nextWord, sides) {
  const limit = WORD_RANGE - (WORD_RANGE % sides);
  let word;
  do word = nextWord();
  while (word >= limit);
  return (word % sides) + 1;
}

// A repeatable stream of words for demos and tests. Never use a seed where fairness matters.
function seededWords(seed) {
  const text = String(seed);
  let hash = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 3432918353);
    hash = (hash << 13) | (hash >>> 19);
  }
  const mixHash = () => {
    hash = Math.imul(hash ^ (hash >>> 16), 2246822507);
    hash = Math.imul(hash ^ (hash >>> 13), 3266489909);
    hash ^= hash >>> 16;
    return hash >>> 0;
  };
  let a = mixHash();
  let b = mixHash();
  let c = mixHash();
  let counter = mixHash();
  const next = () => {
    const word = (((a + b) | 0) + counter) | 0;
    counter = (counter + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (((c << 21) | (c >>> 11)) + word) | 0;
    return word >>> 0;
  };
  for (let i = 0; i < 12; i++) next();
  return next;
}

// Makes the function that draws a face: from the page's own source, from a seed or from the secure generator.
function makeDrawer(options) {
  if (options.random) {
    return sides => {
      const share = options.random();
      if (typeof share !== 'number' || !(share >= 0 && share < 1)) {
        fail('The “random” function must return a number from 0 up to 1.', share);
      }
      return Math.floor(share * sides) + 1;
    };
  }
  const nextWord = options.seed === null ? secureWord : seededWords(options.seed);
  return sides => faceFrom(nextWord, sides);
}

// All calls without a source of their own share this one, so that a seed runs on from roll to roll.
let sharedDrawer = makeDrawer(settings);

/**
 * Starts the shared source again after the settings have changed.
 */
export function renewSharedDrawer() {
  sharedDrawer = makeDrawer(settings);
}

/**
 * The function that draws the faces of a call.
 * @param {object} [given] the options as the page gave them
 * @param {object} options the same with the defaults filled in
 * @returns {function(number): number} takes the number of sides and returns a face from 1
 */
export function drawerFor(given, options) {
  const own = given && (given.seed !== undefined || given.random !== undefined);
  return own ? makeDrawer(options) : sharedDrawer;
}
