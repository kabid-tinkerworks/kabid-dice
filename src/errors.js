// The one kind of error the kit throws on purpose.

/** An error with the input that caused it and, for notation, the place in the text. */
export class KabidDiceError extends Error {
  /**
   * @param {string} message
   * @param {*} [input] what was given
   * @param {number} [position] where in the text it went wrong
   */
  constructor(message, input, position) {
    super(message);
    this.name = 'KabidDiceError';
    this.input = input;
    this.position = position;
  }
}

/**
 * Throws an error of the kit.
 * @param {string} message
 * @param {*} [input]
 * @param {number} [position]
 */
export function fail(message, input, position) {
  throw new KabidDiceError(message, input, position);
}

/**
 * Runs something that may throw an error of the kit. Any other error goes on.
 * @param {function(): *} work
 * @returns {{value: *, error: (KabidDiceError|null)}}
 */
export function attempt(work) {
  try {
    return { value: work(), error: null };
  } catch (error) {
    if (!(error instanceof KabidDiceError)) throw error;
    return { value: null, error };
  }
}

/**
 * The error of a roll that ends without a result.
 * @param {string} notation
 * @returns {KabidDiceError}
 */
export const calledOff = notation =>
  new KabidDiceError('This roll was called off before every die landed.', notation);

/**
 * Keeps the browser from reporting a rejection nobody listens for: it is no fault of the page.
 * @param {Promise} promise
 * @returns {Promise} the same one
 */
export function quietly(promise) {
  promise.catch(() => {});
  return promise;
}
