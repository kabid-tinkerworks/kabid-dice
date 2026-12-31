// Small helpers without a home of their own.

/** A full turn. */
export const TAU = Math.PI * 2;

/** The number of values that 32 random bits can have. */
export const WORD_RANGE = 4294967296;

/**
 * Has the object this property itself, not by inheritance?
 * @param {object} object
 * @param {string} key
 * @returns {boolean}
 */
export const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

/**
 * @param {*} value
 * @returns {boolean}
 */
export const isFunction = value => typeof value === 'function';

/**
 * @param {*} value
 * @returns {boolean}
 */
export const isFlag = value => typeof value === 'boolean';

/**
 * Is this a whole number within these limits?
 * @param {*} value
 * @param {number} low
 * @param {number} high
 * @returns {boolean}
 */
export const isWhole = (value, low, high) => Number.isInteger(value) && value >= low && value <= high;

/**
 * Makes a check for a number within limits.
 * @param {number} low
 * @param {number} high
 * @returns {function(*): boolean}
 */
export const within = (low, high) => value => typeof value === 'number' && value >= low && value <= high;

/**
 * Brings a number inside limits. When they cross, the middle between them is taken.
 * @param {number} x
 * @param {number} low
 * @param {number} high
 * @returns {number}
 */
export const clamp = (x, low, high) => (low > high ? (low + high) / 2 : Math.max(low, Math.min(high, x)));

/**
 * A way from 0 to 1 that starts and ends slowly.
 * @param {number} t from 0 to 1
 * @returns {number}
 */
export const smooth = t => t * t * (3 - 2 * t);

/**
 * Adds up what a function gives for every item.
 * @param {Array} list
 * @param {function(*, number): number} valueOf
 * @returns {number}
 */
export const sumBy = (list, valueOf) => list.reduce((sum, item, i) => sum + valueOf(item, i), 0);

/**
 * Writes a number with a real minus sign.
 * @param {number} number
 * @returns {string}
 */
export const signed = number => String(number).replace('-', '−');

/**
 * Lists items as a sentence does: “1, 2 and 3”.
 * @param {Array} items
 * @returns {string}
 */
export const listed = items =>
  items.length < 2 ? String(items[0]) : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];

/**
 * Does nothing. For a promise whose failure is of no interest.
 */
export const ignore = () => {};

/**
 * Rounds a number.
 * @param {number} number
 * @param {number} steps how many steps there are to 1, such as 100 for two decimal places
 * @returns {number}
 */
export const roundTo = (number, steps) => Math.round(number * steps) / steps;
