// Vectors as [x, y, z] and rotations as quaternions [w, x, y, z].

import { clamp, sumBy } from './util.js';

/** The way toward the viewer, out of the table. */
export const UP = [0, 0, 1];

/** The rotation that changes nothing. */
export const NO_TURN = [1, 0, 0, 0];

/**
 * The sum of two vectors.
 * @param {number[]} a
 * @param {number[]} b
 * @returns {number[]}
 */
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/**
 * The way from b to a.
 * @param {number[]} a
 * @param {number[]} b
 * @returns {number[]}
 */
export const subtract = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/**
 * A vector made longer or shorter.
 * @param {number[]} a
 * @param {number} k
 * @returns {number[]}
 */
export const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

/**
 * The dot product.
 * @param {number[]} a
 * @param {number[]} b
 * @returns {number}
 */
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * The cross product.
 * @param {number[]} a
 * @param {number[]} b
 * @returns {number[]}
 */
export const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0]
];

/**
 * The length of a vector.
 * @param {number[]} a
 * @returns {number}
 */
export const length = a => Math.sqrt(dot(a, a));

/**
 * The same direction with length 1.
 * @param {number[]} a
 * @returns {number[]}
 */
export const unit = a => scale(a, 1 / (length(a) || 1));

/**
 * The middle between two points.
 * @param {number[]} a
 * @param {number[]} b
 * @returns {number[]}
 */
export const middle = (a, b) => scale(add(a, b), 0.5);

/**
 * The middle of some points.
 * @param {number[][]} points
 * @returns {number[]}
 */
export const centerOf = points => scale(points.reduce(add, [0, 0, 0]), 1 / points.length);

/**
 * A point on the great circle between two unit vectors.
 * @param {number[]} a
 * @param {number[]} b
 * @param {number} t from 0 to 1
 * @returns {number[]}
 */
export function arc(a, b, t) {
  const angle = Math.acos(clamp(dot(a, b), -1, 1));
  if (angle < 1e-6) return a.slice();
  const s = Math.sin(angle);
  return unit(add(scale(a, Math.sin((1 - t) * angle) / s), scale(b, Math.sin(t * angle) / s)));
}

/**
 * The rotation about an axis by an angle.
 * @param {number[]} axis of any length
 * @param {number} angle
 * @returns {number[]}
 */
export function turnAbout(axis, angle) {
  const s = Math.sin(angle / 2);
  const u = unit(axis);
  return [Math.cos(angle / 2), u[0] * s, u[1] * s, u[2] * s];
}

/**
 * One rotation after another: first b, then a.
 * @param {number[]} a
 * @param {number[]} b
 * @returns {number[]}
 */
export const joinTurns = (a, b) => [
  a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
  a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
  a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
  a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]
];

/**
 * The rotation back.
 * @param {number[]} q
 * @returns {number[]}
 */
export const turnBack = q => [q[0], -q[1], -q[2], -q[3]];

/**
 * Takes the rounding errors out of a rotation.
 * @param {number[]} q
 * @returns {number[]}
 */
export function cleanTurn(q) {
  const size = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return q.map(x => x / size);
}

/**
 * Turns a vector by a rotation.
 * @param {number[]} q
 * @param {number[]} v
 * @returns {number[]}
 */
export function rotate(q, v) {
  const u = [q[1], q[2], q[3]];
  const t = scale(cross(u, v), 2);
  return add(add(v, scale(t, q[0])), cross(u, t));
}

/**
 * A rotation between two others, at an even pace.
 * @param {number[]} a
 * @param {number[]} b
 * @param {number} t from 0 to 1
 * @returns {number[]}
 */
export function turnBetween(a, b, t) {
  let to = b;
  let cosine = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  if (cosine < 0) {
    to = b.map(x => -x);
    cosine = -cosine;
  }
  if (cosine > 0.9995) return cleanTurn(a.map((x, i) => x + t * (to[i] - x)));
  const angle = Math.acos(cosine);
  const s = Math.sin(angle);
  const p = Math.sin((1 - t) * angle) / s;
  const q = Math.sin(t * angle) / s;
  return cleanTurn(a.map((x, i) => x * p + to[i] * q));
}

/**
 * The shortest rotation that brings one direction onto another.
 * @param {number[]} u a unit vector
 * @param {number[]} v a unit vector
 * @returns {number[]}
 */
export function turnOnto(u, v) {
  const cosine = dot(u, v);
  if (cosine < -0.99999) return turnAbout(cross(u, Math.abs(u[0]) > 0.9 ? [0, 1, 0] : [1, 0, 0]), Math.PI);
  return cleanTurn([1 + cosine].concat(cross(u, v)));
}

/**
 * A rotation as a 3 by 3 matrix, column by column, as WebGL wants it.
 * @param {number[]} turn
 * @returns {number[]} nine numbers
 */
export function matrixOf(turn) {
  const [w, x, y, z] = turn;
  return [
    1 - 2 * (y * y + z * z),
    2 * (x * y + w * z),
    2 * (x * z - w * y),
    2 * (x * y - w * z),
    1 - 2 * (x * x + z * z),
    2 * (y * z + w * x),
    2 * (x * z + w * y),
    2 * (y * z - w * x),
    1 - 2 * (x * x + y * y)
  ];
}

/**
 * The convex outline of some points in the plane, in order.
 * @param {number[][]} points they are sorted in place
 * @returns {number[][]}
 */
export function outlineOf(points) {
  const half = list => {
    const out = [];
    // Does the outline turn the wrong way at its last point when it goes on to p?
    const bendsBack = p => {
      const a = out[out.length - 2];
      const b = out[out.length - 1];
      return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) <= 0;
    };
    for (const p of list) {
      while (out.length > 1 && bendsBack(p)) out.pop();
      out.push(p);
    }
    return out.slice(0, -1);
  };
  const sorted = points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return half(sorted).concat(half(sorted.reverse()));
}

/**
 * How large the distance of a point from the axis is, seen from above.
 * @param {number[]} p
 * @returns {number}
 */
export const flatLength = p => Math.hypot(p[0], p[1]);

/**
 * The mean of one coordinate of some points.
 * @param {number[][]} points
 * @param {number} axis 0, 1 or 2
 * @returns {number}
 */
export const meanAlong = (points, axis) => sumBy(points, p => p[axis]) / points.length;
