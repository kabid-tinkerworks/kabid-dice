// How the table is seen, for both ways of drawing it, and what they share.
//
// The table is x to the right, y away from the viewer and z up, in pixels. On the screen y points down.

import { root } from './browser.js';
import { solidOf, topText, traitsOf } from './solids.js';
import { readTop } from './poses.js';
import { table } from './table.js';
import { clamp } from './util.js';
import { rotate, turnAbout, turnBack, unit } from './vectors.js';

/** The direction the light comes from. */
export const LIGHT = unit([-0.45, 0.6, 0.75]);

/** The table is seen from a seat at it, a little off straight down. */
export const TILT = turnAbout([1, 0, 0], -0.245);

/** How far the picture of something moves up for each pixel it is above the table. */
export const LEAN = 0.2426;

/** The distance from the eye to the middle of a die, for a die of size 1. */
export const PERSPECTIVE = 3.2;

/** The distance beyond which depth is not told apart, in pixels of the page. */
export const DEPTH = 4000;

/** How clearly a number shows through the glass from the far side. */
export const FAR_INK = 0.15;

/** The same on the plain canvas. */
export const FAR_INK_2D = 0.1;

/** How clearly the numbers that are not on top show at rest. */
export const OTHER_INK = 0.3;

const EYE_HEIGHT = 1500; // above the table, in pixels
const GRAY_TIME = 320; // in milliseconds
const POUR_TIME = 160;

/**
 * How near a place is to the eye.
 * @param {number} y
 * @param {number} z
 * @returns {number}
 */
export const viewDepth = (y, z) => rotate(TILT, [0, y, z])[2];

/**
 * How far a die that does not count has turned gray. It starts when the die lies.
 * @param {object} die
 * @returns {number} from 0 to 1
 */
export const grayOf = die => (die.isDropped ? clamp((table.clock - die.rest) / GRAY_TIME, 0, 1) : 0);

/**
 * How far a die has come out of the vase.
 * @param {object} die
 * @returns {number} from 0 to 1, always 1 without a vase
 */
export const pouredShare = die => (die.pouredAt ? clamp((table.clock - die.pouredAt) / POUR_TIME, 0, 1) : 1);

/**
 * Is this die still in its vase?
 * @param {object} die
 * @returns {boolean}
 */
export const isInVase = die => table.clock < die.pouredAt;

/**
 * Where a die and its shadow are on the canvas.
 * @param {object} die
 * @param {number} ratio canvas pixels for each pixel of the page
 * @param {number} growth how much a die grows on its way up, from 0 to 1
 * @returns {{radius: number, x: number, y: number, lift: number, shadow: {x: number, y: number, radius:
 *   number}}} lift is how high the die is, from 0 to 1
 */
export function placeOnCanvas(die, ratio, growth) {
  const radius = die.radius * ratio * traitsOf(die.kind).scale * (1 + (die.height / EYE_HEIGHT) * growth);
  const x = die.x * ratio;
  const y = (die.y - die.height * LEAN) * ratio;
  const up = die.height - die.below;
  const lift = Math.min(1, up / (die.radius * 2.2));
  const shadow = {
    x: x + radius * 0.1 + up * ratio * 0.3,
    y: y + up * ratio * 0.55 + radius * 0.82,
    radius: radius * (0.95 - 0.3 * lift)
  };
  return { radius, x, y, lift, shadow };
}

/**
 * The way out of the face that counts, for a die that lies as it ended or turns from there.
 * @param {object} die
 * @returns {number[]}
 */
export const topOf = die => rotate(die.turn, rotate(turnBack(die.pose), die.up));

/**
 * What a die of the color-blind set shows. It has one upright number, that of the face on top.
 * @param {object} die
 * @param {number} radius of the die on the canvas
 * @returns {{text: string, room: number}} room is the radius of the circle for the number and the mark
 */
export function readingOf(die, radius) {
  const value = die.isStill ? die.value : readTop(die.kind, die.turn);
  return { text: topText(die.kind, value), room: radius * solidOf(die.kind).innerRadius };
}

/**
 * Finds the edges between two faces that can both be seen, with the real corners drawn in to the tips of the
 * rounding.
 * @param {string|number} kind
 * @param {number[]} matrix how the die is turned
 * @param {number} radius
 * @param {function(number, number, number, number)} draw gets both ends of each edge, from the middle of the
 *   die
 */
export function eachCrease(kind, matrix, radius, draw) {
  const { corners, faces, innerRadius } = solidOf(kind);
  const inset = 1 - traitsOf(kind).rounding * (1 - innerRadius);
  const seen = new Set();
  const points = corners.map(([x, y, z]) => {
    const near = matrix[2] * x + matrix[5] * y + matrix[8] * z;
    const k = (radius * inset * PERSPECTIVE) / (PERSPECTIVE - near * inset);
    return [
      (matrix[0] * x + matrix[3] * y + matrix[6] * z) * k,
      -(matrix[1] * x + matrix[4] * y + matrix[7] * z) * k
    ];
  });
  for (const { normal, ring, distance } of faces) {
    const toEye = PERSPECTIVE * (normal[0] * matrix[2] + normal[1] * matrix[5] + normal[2] * matrix[8]);
    if (toEye <= distance) continue;
    ring.forEach((from, i) => {
      const to = ring[(i + 1) % ring.length];
      // An edge is drawn when its second face comes by, which has it the other way around.
      if (seen.has(to * corners.length + from)) draw(...points[from], ...points[to]);
      seen.add(from * corners.length + to);
    });
  }
}

/**
 * How wide those edges are.
 * @param {number} radius
 * @returns {number}
 */
export const creaseWidth = radius => Math.max(1.25, 0.024 * radius);

/**
 * Draws the mark of a damage type on a canvas, centered at its origin, in its fill color.
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} mark a path in a box 10 by 5
 * @param {number} k how large one unit of that box is
 */
export function drawMark2D(ctx, mark, k) {
  ctx.save();
  ctx.scale(k, k);
  ctx.translate(-5, -2.5);
  ctx.fill(new root.Path2D(mark));
  ctx.restore();
}
