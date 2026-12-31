// The die of seven sides: a prism with five long sides and two ends.

import { TAU } from './util.js';

// On a long side of a prism an edge points up, not a face. So five numbers stand at the edges, on both sides
// of each, and two on the ends. Which numbers are on the ends is settled when the die lies. This table lists
// the ways to number it, so that any number can be had either way.
const PRISM_ENDS = { d7: [6, 7], d7b: [1, 2], d7c: [3, 4], d7d: [5, 6] };

/**
 * The number on an end of a prism.
 * @param {string} kind
 * @param {number} end 0 or 1
 * @returns {number}
 */
export const endValue = (kind, end) => PRISM_ENDS[kind][end];

/** The places of the long edges of a prism. */
export const PRISM_EDGES = [0, 1, 2, 3, 4];

/**
 * Is this kind of solid a prism?
 * @param {string|number} kind
 * @returns {boolean}
 */
export const isPrism = kind => !!PRISM_ENDS[kind];

/**
 * Does this number stand on an end of the prism?
 * @param {string} kind
 * @param {number} value
 * @returns {boolean}
 */
export const isOnEnd = (kind, value) => PRISM_ENDS[kind].includes(value);

/**
 * The number at a long edge of a prism: one of those its ends leave.
 * @param {string} kind
 * @param {number} edge from 0 to 4
 * @returns {number}
 */
export const edgeValue = (kind, edge) => [1, 2, 3, 4, 5, 6, 7].filter(n => !isOnEnd(kind, n))[edge];

/**
 * The same die, numbered so that a value is on an end, or at an edge.
 * @param {number} value
 * @param {boolean} onEnd
 * @returns {string} the kind
 */
export const prismFor = (value, onEnd) =>
  Object.keys(PRISM_ENDS).find(kind => isOnEnd(kind, value) === onEnd);

/**
 * The corners and faces of the prism. The two ends come first.
 * @returns {{corners: number[][], faces: number[][]}}
 */
export function prismShape() {
  const half = 0.64; // of its length
  const corners = [];
  for (const z of [half, -half]) {
    for (let k = 0; k < 5; k++) corners.push([Math.sin((k * TAU) / 5), Math.cos((k * TAU) / 5), z]);
  }
  const faces = [
    [0, 1, 2, 3, 4],
    [5, 6, 7, 8, 9]
  ];
  for (let k = 0; k < 5; k++) {
    const next = (k + 1) % 5;
    faces.push([k, next, 5 + next, 5 + k]);
  }
  return { corners, faces };
}
