// The two pictures the dice are printed from: all numbers and marks, and the ornament for the corners. Red is
// what is drawn and green the halo behind it.

import { root, squareCanvas } from './browser.js';
import { COLOR_BLIND_PALETTE } from './data/color-blind-palette.js';
import { drawNumber2D } from './digits.js';
import { COLOR_BLIND_NAMES } from './looks.js';
import { TAU } from './util.js';
import { drawMark2D } from './view.js';

const NUMBERS_SIZE = 1024;
const LACE_SIZE = 256;

/** How many cells the picture of the numbers has in a row. The shader color-blind.frag.glsl counts on it. */
export const CELLS = 8;

// Everything a large die can show, in the order of the cells. The shader knows which of them have two digits.
const TEXTS = [
  ...Array.from({ length: 21 }, (_, i) => String(i)),
  '00',
  ...[3, 4, 5, 6, 7, 8, 9].map(tens => tens + '0'),
  '+',
  '−'
];
const EMPTY_CELL = 31;
const FIRST_MARK = 32;

/**
 * The cell with a text.
 * @param {string} text
 * @returns {number} an empty cell for ''
 */
export const cellOfText = text => (text ? TEXTS.indexOf(text) : EMPTY_CELL);

/**
 * The cell with the mark of a color of the color-blind set.
 * @param {{name: string, mark: string}} tint
 * @returns {number} 0 for none
 */
export const cellOfMark = ({ name, mark }) => (mark ? FIRST_MARK + COLOR_BLIND_NAMES.indexOf(name) : 0);

// A black canvas to draw on.
function blackCanvas(size) {
  const canvas = squareCanvas(size);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  return { canvas, ctx };
}

/**
 * Draws every number a die can show and every mark, each in a cell of its own.
 * @returns {HTMLCanvasElement}
 */
export function drawNumbersPicture() {
  const { canvas, ctx } = blackCanvas(NUMBERS_SIZE);
  const size = NUMBERS_SIZE / CELLS;
  const drawInCell = (cell, draw) => {
    ctx.save();
    ctx.translate(((cell % CELLS) + 0.5) * size, (Math.floor(cell / CELLS) + 0.5) * size);
    draw();
    ctx.restore();
  };
  ctx.globalCompositeOperation = 'lighter'; // so that ink and halo do not cover each other
  TEXTS.forEach((text, cell) =>
    drawInCell(cell, () => {
      ctx.strokeStyle = '#0f0';
      drawNumber2D(ctx, text, size, true);
      ctx.strokeStyle = '#f00';
      drawNumber2D(ctx, text, size, false);
    })
  );
  for (const name of COLOR_BLIND_NAMES) {
    const mark = COLOR_BLIND_PALETTE[name][1];
    if (!mark) continue;
    drawInCell(cellOfMark({ name, mark }), () => {
      ctx.fillStyle = '#f00';
      drawMark2D(ctx, mark, 0.092 * size);
    });
  }
  return canvas;
}

// The leaves beside the scrolls, as [x, y, angle, length, half width].
const SIDE_LEAVES = [
  [120, 70, 0.95, 44, 16],
  [92, 48, 1.15, 38, 14],
  [66, 30, 1.2, 28, 11],
  [148, 86, 0.35, 54, 14],
  [118, 4, 0.62, 56, 16],
  [150, 0, 0.42, 52, 15]
];

// The leaves in the middle.
const MIDDLE_LEAVES = [
  [12, 0, 0, 120, 20],
  [126, 0, 0, 104, 22]
];

// The scrolls, as [line width, path].
const SCROLLS = [
  [13, 'M4 2C40 6 74 34 112 62 142 84 176 92 186 74 194 58 176 44 162 52 152 58 156 70 166 69'],
  [10, 'M60 26C84 26 104 20 112 6'],
  [9, 'M112 62C122 50 124 36 114 28 104 22 96 30 101 37']
];

// Draws one leaf of the ornament.
function drawLeaf(ctx, [x, y, angle, length, width]) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(length * 0.25, -width, length * 0.65, -width * 0.9, length, 0);
  ctx.bezierCurveTo(length * 0.65, width * 0.9, length * 0.25, width, 0, 0);
  ctx.fill();
  ctx.restore();
}

// Draws dots, each as [x, y, radius].
function drawDots(ctx, dots) {
  ctx.beginPath();
  for (const [x, y, radius] of dots) ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
}

/**
 * Draws the ornament for a corner: x runs from the corner into the face, y to both sides. Two scrolls go
 * along the edges with a leaf between them.
 * @returns {HTMLCanvasElement}
 */
export function drawLacePicture() {
  const { canvas, ctx } = blackCanvas(LACE_SIZE);
  ctx.fillStyle = '#f00';
  ctx.strokeStyle = '#f00';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const side of [1, -1]) {
    ctx.save();
    ctx.translate(0, LACE_SIZE / 2);
    ctx.scale(1, side);
    for (const [width, path] of SCROLLS) {
      ctx.lineWidth = width;
      ctx.stroke(new root.Path2D(path));
    }
    for (const leaf of SIDE_LEAVES) drawLeaf(ctx, leaf);
    drawDots(ctx, [
      [206, 50, 6],
      [166, 62, 7]
    ]);
    ctx.restore();
  }
  ctx.translate(0, LACE_SIZE / 2);
  for (const leaf of MIDDLE_LEAVES) drawLeaf(ctx, leaf);
  drawDots(ctx, [
    [236, 0, 7],
    [122, 0, 11]
  ]);
  return canvas;
}
