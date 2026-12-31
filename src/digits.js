// How the numbers on the dice are drawn, and how much room they need. Sizes are shares of the square cell of
// a number.

import { root } from './browser.js';
import { DIGIT_HEIGHT, INKED_HEIGHT, PEN, STROKES } from './data/digits.js';

/** The height of a number, its greatest width, the line under a 6 or 9 and the halo around it all. */
export const CELL = {
  height: 0.54,
  oneDigit: 0.44,
  twoDigits: 0.7,
  lineGap: 0.045,
  lineHeight: 0.065,
  lineWidth: 0.36,
  halo: 0.075
};

const DIGIT_GAP = 1.2;

/**
 * Places the digits of a text side by side.
 * @param {string} text
 * @returns {{marks: {x: number, path: string}[], width: number}}
 */
export function strokesOf(text) {
  let x = PEN / 2;
  const marks = Array.from(text, digit => {
    const [width, path] = STROKES[digit];
    const mark = { x, path };
    x += width + PEN + DIGIT_GAP;
    return mark;
  });
  return { marks, width: x - DIGIT_GAP - PEN / 2 };
}

// A 6 and a 9 have a line at the foot, so that nobody reads one for the other.
const isUnderlined = text => text === '6' || text === '9';
const widthOf = text => (text.length > 1 ? CELL.twoDigits : CELL.oneDigit);

/**
 * The room the widest of these texts needs, halo included.
 * @param {string[]} texts
 * @returns {number[]} left, right, bottom and top, from the middle of the cell
 */
export function roomFor(texts) {
  const x = Math.max(...texts.map(widthOf)) / 2 + CELL.halo;
  const y = CELL.height / 2 + CELL.halo;
  return [-x, x, -(y + (texts.some(isUnderlined) ? CELL.lineGap + CELL.lineHeight : 0)), y];
}

/** Moves the middle of a number that strokesOf() has placed to the origin: half its height goes up. */
export const HALF_HEIGHT = DIGIT_HEIGHT / 2;

const strokePaths = {};

// The stroke of a digit as a path for a canvas, made once.
function strokePath(digit, path) {
  strokePaths[digit] = strokePaths[digit] || new root.Path2D(path);
  return strokePaths[digit];
}

/**
 * Draws a number on a canvas, centered at its origin, in its stroke color.
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} text
 * @param {number} cell the width of the cell
 * @param {boolean} isHalo true for the wide line behind the number
 */
export function drawNumber2D(ctx, text, cell, isHalo) {
  const height = CELL.height * cell;
  const k = height / INKED_HEIGHT;
  const { marks, width } = strokesOf(text);
  const squeeze = Math.min(1, (widthOf(text) * cell) / (width * k));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.save();
  ctx.scale(k * squeeze, k);
  ctx.translate(-width / 2, -HALF_HEIGHT);
  ctx.lineWidth = isHalo ? PEN + (2 * CELL.halo * cell) / k : PEN;
  marks.forEach(({ x, path }, i) => {
    ctx.save();
    ctx.translate(x, 0);
    ctx.stroke(strokePath(text[i], path));
    ctx.restore();
  });
  ctx.restore();
  if (!isUnderlined(text)) return;
  const x = ((CELL.lineWidth - CELL.lineHeight) / 2) * cell;
  const y = height / 2 + (CELL.lineGap + CELL.lineHeight / 2) * cell;
  ctx.beginPath();
  ctx.lineWidth = (CELL.lineHeight + (isHalo ? CELL.halo * 2 : 0)) * cell;
  ctx.moveTo(-x, y);
  ctx.lineTo(x, y);
  ctx.stroke();
}
