// The solids behind the dice, with a circumradius of 1, and the numbers on their faces.
//
// A kind of solid is 4, 6, 8, 10, 12 or 20, 't' for the tens die of a d100, or a name such as 'd3' or 'dF'
// for a die that borrows one of these.

import { DIE_TRAITS } from './data/die-traits.js';
import { FATE, SIDES } from './data/limits.js';
import { REGULAR_SOLIDS } from './data/solids.js';
import { roomFor } from './digits.js';
import { labelsOf } from './labels.js';
import { endValue, isPrism, prismShape } from './prism.js';
import { centerOf, cross, dot, length, scale, subtract, unit } from './vectors.js';

// A d10 has ten faces shaped like kites. The two poles sit where each kite is flat.
function tenSided() {
  const cosine = Math.cos(Math.PI / 5);
  const height = 0.105573;
  const pole = (height * (1 + cosine)) / (1 - cosine);
  const corners = [];
  for (let k = 0; k < 10; k++) {
    const angle = ((k % 5) * 2 * Math.PI) / 5 + (k < 5 ? 0 : Math.PI / 5);
    corners.push([Math.cos(angle), Math.sin(angle), k < 5 ? height : -height]);
  }
  corners.push([0, 0, pole], [0, 0, -pole]);
  const faces = [];
  for (let i = 0; i < 5; i++) {
    const next = (i + 1) % 5;
    faces.push([10, i, 5 + i, next], [11, 5 + i, next, 5 + next]);
  }
  return { corners, faces };
}

const SHAPES = Object.assign({}, REGULAR_SOLIDS, { 10: tenSided(), prism: prismShape() });

// Dice without a solid of their own, by their kind: the solid they borrow and what its faces mean.
const borrowed = {};

/**
 * The solid a die without one of its own borrows: the smallest that has enough faces.
 * @param {number|string} sides
 * @returns {number}
 */
export function nearestShape(sides) {
  if (sides === FATE || (sides < 6 && sides !== 5)) return 6;
  if (sides === 5) return 10;
  return [6, 8, 10, 12, 20].find(n => n >= sides);
}

// What a face of a borrowed solid counts, or null for a face that stays blank, as on a d13.
function borrowedValue(sides, face) {
  if (sides === FATE) return Math.ceil(face / 2) - 2;
  if (sides === 1) return 1;
  if (sides < 4) return Math.ceil((face * sides) / 6);
  if (sides === 5) return ((face - 1) % 5) + 1;
  return face <= sides ? face : null;
}

// What stands on such a face. A fate die has signs.
function borrowedText(sides, value) {
  if (value === null) return '';
  if (sides !== FATE) return String(value);
  return value ? (value < 0 ? '−' : '+') : '';
}

// The kind for a die that has no solid of its own, such as a d3 or a d14.
function oddKind(sides) {
  if (sides === 7) return 'd7';
  const kind = 'd' + sides;
  borrowed[kind] = borrowed[kind] || { sides, shape: nearestShape(sides) };
  return kind;
}

/**
 * Does this kind borrow the solid of another?
 * @param {string|number} kind
 * @returns {boolean}
 */
export const isBorrowed = kind => !!borrowed[kind];

// The name of the solid a kind is made of.
function shapeOf(kind) {
  if (kind === 't') return 10;
  if (borrowed[kind]) return borrowed[kind].shape;
  return isPrism(kind) ? 'prism' : kind;
}

/**
 * How large a kind is drawn and how it behaves in a throw.
 * @param {string|number} kind
 * @returns {{scale: number, rounding: number, fit: number, inertia: number, glide: number}}
 */
export const traitsOf = kind => DIE_TRAITS[shapeOf(kind)];

/**
 * How large the solid of a die is in a throw, for a die of size 1.
 * @param {string|number} kind
 * @returns {number}
 */
export function bulkOf(kind) {
  const { scale: drawn, fit } = traitsOf(kind);
  return drawn * fit;
}

/**
 * How many sides a die of this kind has, for the page.
 * @param {string|number} kind
 * @returns {number|string}
 */
export function sidesOf(kind) {
  if (kind === 't') return 100;
  if (isPrism(kind)) return 7;
  return borrowed[kind] ? borrowed[kind].sides : kind;
}

/**
 * The solids that stand for one die, and what each shows. Large dice are thrown as dice for their digits.
 * @param {number|string} sides
 * @param {number} value
 * @returns {Array[]} pairs of kind and value
 */
export function solidsFor(sides, value) {
  const digit = n => [10, n || 10];
  if (sides === 100) return [['t', (Math.floor(value / 10) % 10) * 10], digit(value % 10)];
  if (SIDES.includes(sides)) return [[sides, value]];
  if (sides === FATE || sides <= 20) return [[oddKind(sides), value]];
  if (sides < 100) return [['t', Math.floor(value / 10) * 10], digit(value % 10)];
  return [Math.floor(value / 100) % 10, Math.floor(value / 10) % 10, value % 10].map(digit);
}

/**
 * A face of a solid around the middle, turned so that its normal points outward.
 * @param {number[]} ring the places of its corners, in order
 * @param {number[][]} corners all corners of the solid
 * @returns {{ring: number[], normal: number[], distance: number, center: number[]}}
 */
export function faceOf(ring, corners) {
  const own = ring.slice();
  const center = centerOf(own.map(i => corners[i]));
  const [a, b, c] = own.map(i => corners[i]);
  let normal = unit(cross(subtract(b, a), subtract(c, a)));
  if (dot(normal, center) < 0) {
    own.reverse();
    normal = scale(normal, -1);
  }
  return { ring: own, normal, distance: dot(normal, corners[own[0]]), center };
}

// Real dice of six sides: 1 is opposite 6, and so on.
function numberSix(faces) {
  for (const face of faces) {
    const [x, y, z] = face.normal;
    if (z < -0.5) face.value = 1;
    else if (x > 0.5) face.value = 2;
    else if (y < -0.5) face.value = 3;
    else if (y > 0.5) face.value = 4;
    else face.value = x < -0.5 ? 5 : 6;
  }
}

// Numbers the upper half in the order given and the opposite faces so that both add up to `sum`.
function numberPairs(faces, upper, numberAt, sum) {
  const opposite = face =>
    faces.reduce(
      (best, other) => (dot(face.normal, other.normal) < dot(face.normal, best.normal) ? other : best),
      face
    );
  upper.forEach((face, k) => {
    face.value = numberAt(k);
    opposite(face).value = sum - numberAt(k);
  });
}

// The even digits lie around one pole, the odd ones around the other.
function numberTen(faces) {
  const angle = face => Math.atan2(face.center[1], face.center[0]);
  const upper = faces.filter(face => face.normal[2] > 0).sort((a, b) => angle(a) - angle(b));
  numberPairs(faces, upper, k => 2 * k, 9);
}

// Any other solid: row by row around an axis that no face stands square to.
function numberRows(faces) {
  const axis = unit([0.13, 0.31, 0.94]);
  const side = unit(cross(axis, [1, 0, 0]));
  const front = cross(axis, side);
  const angle = face => Math.atan2(dot(face.normal, front), dot(face.normal, side));
  const row = face => Math.round(dot(face.normal, axis) * 4);
  const upper = faces
    .filter(face => dot(face.normal, axis) > 0)
    .sort((a, b) => row(b) - row(a) || angle(a) - angle(b));
  numberPairs(faces, upper, k => k + 1, faces.length + 1);
}

// Opposite faces add up to sides + 1, as on real dice, and to 9 on a d10. A d4 is read at its top corner, so
// its faces have no numbers. The faces of a d12 are listed in order.
function numberFaces({ kind, shape, faces }) {
  if (shape === 'prism') {
    faces.forEach((face, i) => {
      face.value = i < 2 ? endValue(kind, i) : 0;
    });
  } else if (shape === 12) {
    faces.forEach((face, i) => {
      face.value = i + 1;
    });
  } else if (shape === 6) numberSix(faces);
  else if (shape === 10) numberTen(faces);
  else if (shape !== 4) numberRows(faces);
}

// Writes on each face what it shows. A borrowed solid counts its faces from 1, also the ten of a d10.
function writeFaces({ kind, shape, faces }) {
  if (shape === 4) return;
  for (const face of faces) {
    if (borrowed[kind]) {
      const { sides } = borrowed[kind];
      face.shows = borrowedValue(sides, shape === 10 && !face.value ? 10 : face.value);
      face.text = borrowedText(sides, face.shows);
    } else if (kind === 't') face.text = face.value ? String(face.value * 10) : '00';
    else face.text = String(face.value);
  }
}

const solids = {};

/**
 * The solid of a kind: its corners, its faces with their normals, and the numbers on them. Built once.
 * @param {string|number} kind
 * @returns {{kind: (string|number), shape: (string|number), corners: number[][], faces: object[],
 *   innerRadius: number}}
 */
export function solidOf(kind) {
  if (solids[kind]) return solids[kind];
  const shape = shapeOf(kind);
  const raw = SHAPES[shape];
  const reach = Math.max(...raw.corners.map(length));
  const corners = raw.corners.map(corner => scale(corner, 1 / reach));
  const faces = raw.faces.map(ring => faceOf(ring, corners));
  const solid = { kind, shape, corners, faces, innerRadius: Math.min(...faces.map(face => face.distance)) };
  solids[kind] = solid;
  numberFaces(solid);
  writeFaces(solid);
  const room = roomFor(shape === 4 ? ['1'] : faces.map(face => face.text));
  for (const face of faces) face.labels = labelsOf(solid, face, room);
  return solid;
}

/**
 * What a large die shows on top, as it is written there.
 * @param {string|number} kind
 * @param {number|null} value
 * @returns {string}
 */
export function topText(kind, value) {
  if (value === null || value === undefined) return '';
  if (kind === 'd' + FATE) return value ? (value < 0 ? '−' : '+') : '0';
  if (kind === 't' && !value) return '00';
  return kind === 10 && value === 10 ? '0' : String(value);
}
