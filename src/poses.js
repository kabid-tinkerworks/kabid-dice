// How a die lies when it shows a value, and what it shows as it lies.

import { PRISM_EDGES, edgeValue, isOnEnd, isPrism } from './prism.js';
import { isBorrowed, solidOf } from './solids.js';
import {
  UP,
  add,
  cleanTurn,
  flatLength,
  joinTurns,
  length,
  rotate,
  scale,
  subtract,
  turnAbout,
  turnBack,
  turnOnto,
  unit
} from './vectors.js';

const poses = {};

/**
 * Turns a rotation about the way up until a direction points up on the screen.
 * @param {number[]} turn
 * @param {number[]} up where that direction points after the turn
 * @returns {number[]}
 */
export const uprightTurn = (turn, up) => joinTurns(turnAbout(UP, Math.atan2(up[0], up[1])), turn);

// The turn that brings a value to the top, and where the head of its number points then.
function turnToTop(solid, value) {
  const { kind, shape, corners, faces } = solid;
  if (shape === 'prism' && !isOnEnd(kind, value)) {
    const edge = corners[PRISM_EDGES.find(k => edgeValue(kind, k) === value)];
    const turn = turnOnto(unit([edge[0], edge[1], 0]), UP);
    const along = rotate(turn, UP);
    return { turn, up: [-along[1], along[0], 0] }; // the die lies across, so that the near number is upright
  }
  if (shape === 4) {
    const turn = turnOnto(corners[value - 1], UP);
    const face = faces.find(({ ring }) => ring.includes(value - 1));
    return { turn, up: scale(rotate(turn, face.center), -1) };
  }
  let digit = value;
  if (kind === 't') digit = value / 10;
  else if (shape === 10) digit = value % 10;
  const face = faces.find(side => (isBorrowed(kind) ? side.shows === value : side.value === digit));
  const turn = turnOnto(face.normal, UP);
  return { turn, up: rotate(turn, face.labels[0].up) };
}

/**
 * How a die lies when it shows this value, turned so that the number can be read.
 * @param {string|number} kind
 * @param {number} value
 * @returns {number[]} a rotation
 */
export function restingPose(kind, value) {
  const key = kind + ':' + value;
  if (!poses[key]) {
    const { turn, up } = turnToTop(solidOf(kind), value);
    poses[key] = cleanTurn(uprightTurn(turn, up));
  }
  return poses[key];
}

// The item for which a function gives the most. Of equal ones the first.
const highest = (items, heightOf) =>
  items.reduce((best, item) => (heightOf(item) > heightOf(best) ? item : best));

/**
 * What a rotation shows on top. It does not use the poses above, so tests can compare the two.
 * @param {string|number} kind
 * @param {number[]} turn
 * @returns {number}
 */
export function readTop(kind, turn) {
  const { shape, corners, faces } = solidOf(kind);
  const height = point => rotate(turn, point)[2];
  if (isPrism(kind)) {
    const down = faces.indexOf(highest(faces, face => -height(face.normal)));
    if (down < 2) return faces[1 - down].value;
    return edgeValue(
      kind,
      highest(PRISM_EDGES, k => height(add(corners[k], corners[k + 5])))
    );
  }
  if (shape === 4) return corners.indexOf(highest(corners, height)) + 1;
  const top = highest(faces, face => height(face.normal));
  if (isBorrowed(kind)) return top.shows;
  if (kind === 't') return top.value * 10;
  return shape === 10 && !top.value ? 10 : top.value;
}

/**
 * The turn of a solid onto itself that puts a value where the solid has its top. Of several, the one that
 * reads best.
 * @param {string|number} kind
 * @param {number} value
 * @param {number[]} turn how the die came to rest
 * @returns {number[]|null} null when the solid does not lie flat
 */
export function relabel(kind, value, turn) {
  const { corners } = solidOf(kind);
  const pose = restingPose(kind, value);
  const lying = corners.map(corner => rotate(turn, corner));
  const wanted = corners.map(corner => rotate(pose, corner));
  // A corner far from the axis shows which turns about the axis are worth a try.
  const mark = wanted.reduce((far, point) => (flatLength(point) > flatLength(far) + 1e-6 ? point : far));
  let best = null;
  for (const corner of lying) {
    if (Math.abs(corner[2] - mark[2]) > 0.03) continue;
    if (Math.abs(flatLength(corner) - flatLength(mark)) > 0.03) continue;
    let angle = Math.atan2(corner[1], corner[0]) - Math.atan2(mark[1], mark[0]);
    angle = Math.atan2(Math.sin(angle), Math.cos(angle));
    if (best !== null && Math.abs(angle) >= Math.abs(best)) continue;
    const about = turnAbout(UP, angle);
    const fits = wanted.every(point => {
      const moved = rotate(about, point);
      return lying.some(other => length(subtract(other, moved)) < 0.06);
    });
    if (fits) best = angle;
  }
  if (best === null) return null;
  return cleanTurn(joinTurns(turnBack(turn), joinTurns(turnAbout(UP, best), pose)));
}
