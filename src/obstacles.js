// The book to land on and the rock to run into. They stay as long as there are dice.

import { BOOK_SIZE, ROCK_SUNK } from './data/table-items.js';
import { REGULAR_SOLIDS } from './data/solids.js';
import { Body } from './physics.js';
import { faceOf } from './solids.js';
import { stage } from './stage.js';
import { table } from './table.js';
import { clamp } from './util.js';
import { UP, cross, dot, joinTurns, length, scale, subtract, turnAbout, unit } from './vectors.js';
import { LEAN, TILT } from './view.js';
import { speckle } from './wraps.js';

const FADE_IN = 160;
const ROCK_POINTS = 24;
const ROCK_HEIGHT = 1.15;

/** How long dice that rest take to fade, in milliseconds. */
export const FADE = 450;

// The corners of the rock: points spread evenly over an egg, each a little nearer or farther.
function rockCorners() {
  return Array.from({ length: ROCK_POINTS }, (_, i) => {
    const z = 1 - (2 * (i + 0.5)) / ROCK_POINTS;
    const angle = i * 2.39996 + 0.9 * speckle(i, 1, 7);
    const flat = Math.sqrt(1 - z * z);
    const away = 0.88 + 0.24 * speckle(i, 2, 7);
    return [
      Math.cos(angle) * flat * 1.6 * away,
      Math.sin(angle) * flat * 1.25 * away,
      z * ROCK_HEIGHT * away
    ];
  });
}

// The solid around some points, by trying every three of them.
function facesAround(corners) {
  const faces = [];
  for (let a = 0; a < corners.length; a++) {
    for (let b = a + 1; b < corners.length; b++) {
      for (let c = b + 1; c < corners.length; c++) {
        let ring = [a, b, c];
        let normal = unit(cross(subtract(corners[b], corners[a]), subtract(corners[c], corners[a])));
        let distance = dot(normal, corners[a]);
        if (distance < 0) {
          ring = [a, c, b];
          normal = scale(normal, -1);
          distance = -distance;
        }
        const isOutside = corners.every(corner => dot(normal, corner) < distance + 1e-9);
        if (isOutside) faces.push({ ring, normal, distance });
      }
    }
  }
  return faces;
}

const hulls = {};

/**
 * The shape of the book or the rock when dice knock into it. Made once.
 * @param {string} kind book or rock
 * @returns {{corners: number[][], faces: object[], size: number}} the corners for a circumradius of 1, and
 *   the real one
 */
export function obstacleHull(kind) {
  if (hulls[kind]) return hulls[kind];
  const isRock = kind === 'rock';
  const box = REGULAR_SOLIDS[6];
  const raw = isRock ? rockCorners() : box.corners.map(corner => corner.map((x, i) => x * BOOK_SIZE[i]));
  const size = Math.max(...raw.map(length));
  const corners = raw.map(corner => scale(corner, 1 / size));
  const faces = isRock ? facesAround(corners) : box.faces.map(ring => faceOf(ring, corners));
  hulls[kind] = { corners, faces, size };
  return hulls[kind];
}

// Where the book and the rock go, in units that grow with the dice: how far beside the spot the dice are
// meant for, how much room they need, and how they are turned.
const LAYOUT = {
  book: { x: 4.2, y: 2, width: 2.6, depth: 2.1, yaw: way => -0.24 * way },
  rock: {
    x: 0.4,
    y: -2.3,
    width: 1.75,
    depth: 1.45,
    yaw: () => 0.5
  }
};

/**
 * Puts the book and the rock on the table, inside the window.
 * @param {string[]} kinds
 * @param {{x: number, y: number}} goal where the dice are meant to go
 * @param {number} way 1 or −1, the side they come to lie on
 * @param {number} dieRadius
 * @returns {object[]}
 */
export function layOut(kinds, goal, way, dieRadius) {
  const { width, height } = stage;
  const unitSize = Math.min(dieRadius, width / 13, height / 9);
  const inside = (x, half, low, high) => clamp(x, low + half, high - half);
  return kinds.map(kind => {
    const layout = LAYOUT[kind];
    const hull = obstacleHull(kind);
    const isBook = kind === 'book';
    const x = inside(goal.x + way * layout.x * unitSize, layout.width * unitSize, 4, width - 4);
    const y = inside(goal.y + layout.y * unitSize, layout.depth * unitSize, 4 - height, -4);
    const z = isBook ? BOOK_SIZE[2] * unitSize : (ROCK_HEIGHT - ROCK_SUNK) * unitSize * 0.9;
    const yaw = layout.yaw(way);
    const body = new Body(hull, 1, hull.size * unitSize, [x, y, z], turnAbout(UP, yaw));
    body.isObstacle = true;
    body.pin();
    return {
      kind,
      x,
      y,
      yaw,
      unitSize,
      z: isBook ? 0 : z,
      top: isBook ? 2 * BOOK_SIZE[2] * unitSize : 0,
      half: [BOOK_SIZE[0] * unitSize, BOOK_SIZE[1] * unitSize],
      body,
      start: table.clock
    };
  });
}

/**
 * How high the ground is under a point: the table, or the book when the point is over it and above.
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @returns {number}
 */
export function groundUnder(x, y, z) {
  const book = table.obstacles && table.obstacles.find(({ kind }) => kind === 'book');
  if (!book) return 0;
  const dx = x - book.x;
  const dy = y - book.y;
  const cosine = Math.cos(book.yaw);
  const sine = Math.sin(book.yaw);
  const isOver =
    Math.abs(dx * cosine + dy * sine) < book.half[0] && Math.abs(dy * cosine - dx * sine) < book.half[1];
  return z > book.top && isOver ? book.top : 0;
}

/**
 * Where the book and the rock are drawn at this moment. They fade with the last dice.
 * @returns {{obstacle: object, alpha: number, x: number, y: number, turn: number[], floor: number}[]} floor
 *   is the height below which nothing shows
 */
export function obstaclesNow() {
  const { dice, clock } = table;
  const last = Math.max(...dice.map(die => die.rest + die.hold));
  const alpha = dice.some(die => die.isSudden) ? 1 : 1 - clamp((clock - last) / FADE, 0, 1);
  return table.obstacles.map(obstacle => {
    const { x, y, z, unitSize, yaw, start } = obstacle;
    return {
      obstacle,
      alpha: alpha * clamp((clock - start) / FADE_IN, 0, 1),
      x,
      y: -y - (z - 0.75 * unitSize) * LEAN,
      turn: joinTurns(TILT, turnAbout(UP, yaw)),
      floor: -z / unitSize
    };
  });
}
