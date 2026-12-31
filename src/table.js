// What is on the table now: the large dice, the vases they come from, the book and the rock, and the clock of
// it all.

/**
 * The state of the table. Several modules change it, each its own part:
 *   dice       every large die that is on its way or still shown
 *   vases      as made by vase.js
 *   sounds     clicks to come, as {time, strength, size}
 *   obstacles  as made by obstacles.js, or null
 *   clock      milliseconds of the throw. It runs faster or slower with the option “speed”.
 *   pace       how fast it runs now
 */
export const table = { dice: [], vases: [], sounds: [], obstacles: null, clock: 0, pace: 1 };

/**
 * Takes away everything that is there because of the dice.
 */
export function clearTable() {
  table.vases = [];
  table.sounds = [];
  table.obstacles = null;
}
