// The recorded way of a die: its place and rotation at every step, seven numbers each.

import { STEPS } from './physics.js';
import { clamp } from './util.js';
import { cleanTurn } from './vectors.js';

/** How many numbers a step has. */
export const STEP_SIZE = 7;

/**
 * The number of the last step.
 * @param {{steps: Float32Array}} path
 * @returns {number}
 */
export const lastStep = path => path.steps.length / STEP_SIZE - 1;

/**
 * Where a die is at a moment, between two steps.
 * @param {{from: number, end: number, steps: Float32Array}} path
 * @param {number} time on the clock of the table
 * @returns {{place: number[], turn: number[]}}
 */
export function pathAt(path, time) {
  const { steps, from } = path;
  const last = lastStep(path);
  const x = clamp(((time - from) * STEPS) / 1000, 0, last);
  const i = Math.min(Math.floor(x), Math.max(0, last - 1));
  const share = x - i;
  const a = i * STEP_SIZE;
  const b = Math.min(last, i + 1) * STEP_SIZE;
  let cosine = 0;
  for (let k = 3; k < STEP_SIZE; k++) cosine += steps[a + k] * steps[b + k];
  const way = cosine < 0 ? -1 : 1; // the short way around
  const between = k => steps[a + k] + (steps[b + k] - steps[a + k]) * share;
  const turned = k => steps[a + k] + (steps[b + k] * way - steps[a + k]) * share;
  return {
    place: [between(0), between(1), between(2)],
    turn: cleanTurn([turned(3), turned(4), turned(5), turned(6)])
  };
}
