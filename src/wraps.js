// A wrap is a picture that covers a die on all sides: one of the patterns below in the page's own colors, or
// an image or canvas of the page. Clear parts of it stay glass.

import { doc, root, squareCanvas } from './browser.js';
import { mix, readColor } from './colors.js';
import { PATTERN_COLORS } from './data/pattern-colors.js';
import { TAU, WORD_RANGE, clamp, has, smooth } from './util.js';

const WRAP_SIZE = 256;

/**
 * A number from 0 to 1 that belongs to a place and never changes.
 * @param {number} x
 * @param {number} y
 * @param {number} seed
 * @returns {number}
 */
export function speckle(x, y, seed) {
  const n = Math.imul((x * 374761393 + y * 668265263 + seed * 1274126177) | 0, 1103515245) ^ (x * 7919);
  const m = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((m ^ (m >>> 16)) >>> 0) / WORD_RANGE;
}

// Soft noise that meets itself at the edges, a number of cells across.
function softNoise(u, v, cells, seed) {
  const x = u * cells;
  const y = v * cells;
  const i = Math.floor(x);
  const j = Math.floor(y);
  const p = smooth(x - i);
  const q = smooth(y - j);
  const around = n => ((n % cells) + cells) % cells;
  const rowAt = row =>
    speckle(around(i), around(row), seed) * (1 - p) + speckle(around(i + 1), around(row), seed) * p;
  return rowAt(j) * (1 - q) + rowAt(j + 1) * q;
}

// Four layers of soft noise, each finer than the one before.
const cloud = (u, v, cells, seed) =>
  softNoise(u, v, cells, seed) * 0.53 +
  softNoise(u, v, cells * 2, seed + 1) * 0.27 +
  softNoise(u, v, cells * 4, seed + 2) * 0.13 +
  softNoise(u, v, cells * 8, seed + 3) * 0.07;

// What is left of a number without its whole part.
const fraction = x => x - Math.floor(x);

// Rows of scales, each over the one below it.
function scalesAt(u, v) {
  for (let k = 0; k < 3; k++) {
    const row = Math.floor(v * 10) + k;
    const x = fraction(u * 5 - (row % 2 ? 0.5 : 0)) - 0.5;
    const y = (row - v * 10) / 2;
    const away = Math.hypot(x, y * 0.95) / 0.62;
    if (away < 1) return 0.2 + 0.75 * Math.pow(1 - away, 0.7) + (away > 0.86 ? -0.2 : 0);
  }
  return 0;
}

// For every pattern its place on the row of its colors, from 0 to 1, at a point of the picture.
const PATTERNS = {
  marble: (u, v) =>
    Math.pow(1 - Math.abs(Math.sin(((TAU * (u + v)) / 2) * 2 + 9 * cloud(u, v, 3, 5))), 5) * 0.9 +
    cloud(u, v, 4, 11) * 0.25,
  galaxy: (u, v) => {
    const isStar = speckle(Math.floor(u * 86), Math.floor(v * 86), 3) > 0.988;
    return isStar ? 1 : Math.pow(cloud(u, v, 3, 21), 1.7) * 1.25;
  },
  lava: (u, v) => Math.pow(1 - Math.abs(2 * cloud(u, v, 4, 31) - 1), 7),
  wood: (u, v) => 0.7 * fraction(v * 7 + 1.6 * cloud(u, v, 2, 41)) + 0.3 * softNoise(u, v, 48, 44),
  swirl: (u, v) => 0.5 + 0.5 * Math.sin(TAU * (2 * u + v) + 11 * cloud(u, v, 2, 51)),
  scales: scalesAt,
  stone: (u, v) =>
    clamp((cloud(u, v, 5, 71) - 0.5) * 1.7 + 0.38, 0, 1) * 0.72 +
    0.5 * Math.pow(1 - Math.abs(2 * cloud(u, v, 3, 77) - 1), 30),
  camo: (u, v) => smooth(clamp((cloud(u, v, 4, 61) - 0.28) / (0.72 - 0.28), 0, 1)),
  stripes: (u, v) => fraction((u + v) * 4),
  checks: (u, v) => ((Math.floor(u * 6) + Math.floor(v * 6)) % 2 ? 0.75 : 0.25),
  dots: (u, v) => (Math.hypot(fraction(u * 5) - 0.5, fraction(v * 5) - 0.5) < 0.27 ? 0.75 : 0.25)
};

// These go from color to color without a blend.
const HARD_PATTERNS = ['camo', 'stripes', 'checks', 'dots'];

/** The names of all patterns. */
export const PATTERN_NAMES = Object.keys(PATTERNS);

/**
 * Is this the name of a pattern?
 * @param {*} wrap
 * @returns {boolean}
 */
export const isPattern = wrap => typeof wrap === 'string' && has(PATTERNS, wrap);

/**
 * Is this an image or a canvas that has its picture already?
 * @param {*} wrap
 * @returns {boolean}
 */
export const isImage = wrap => !!wrap && typeof wrap === 'object' && (wrap.naturalWidth || wrap.width) > 0;

/**
 * The patterns a look can wear, each with its usual colors.
 * @returns {{name: string, colors: string[]}[]}
 */
export const wraps = () => PATTERN_NAMES.map(name => ({ name, colors: PATTERN_COLORS[name].slice() }));

// Draws a pattern pixel by pixel.
function drawPattern(ctx, name, ownColors) {
  const colors = (ownColors || PATTERN_COLORS[name]).map(readColor);
  const isHard = HARD_PATTERNS.includes(name);
  const last = colors.length - 1;
  const picture = ctx.createImageData(WRAP_SIZE, WRAP_SIZE);
  let i = 0;
  for (let y = 0; y < WRAP_SIZE; y++) {
    for (let x = 0; x < WRAP_SIZE; x++) {
      const t = clamp(PATTERNS[name](x / WRAP_SIZE, y / WRAP_SIZE), 0, 1);
      const place = isHard ? Math.min(last, Math.floor(t * colors.length)) : t * last;
      const from = Math.min(last, Math.floor(place));
      const color = mix(colors[from], colors[Math.min(last, from + 1)], isHard ? 0 : place - from);
      picture.data[i] = color[0] * 255;
      picture.data[i + 1] = color[1] * 255;
      picture.data[i + 2] = color[2] * 255;
      picture.data[i + 3] = 255;
      i += 4;
    }
  }
  ctx.putImageData(picture, 0, 0);
}

// Fills the canvas with an image, cut to a square. False when the image comes from another site that does not
// share it.
function drawCover(ctx, image) {
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  const k = Math.max(WRAP_SIZE / width, WRAP_SIZE / height);
  ctx.drawImage(image, (WRAP_SIZE - width * k) / 2, (WRAP_SIZE - height * k) / 2, width * k, height * k);
  try {
    ctx.getImageData(0, 0, 1, 1);
  } catch (error) {
    return false;
  }
  return true;
}

// The finished pictures by the name of their look. No inherited names, so a look may be called anything.
let pictures = Object.create(null);

/**
 * Forgets the picture of one look, or all of them.
 * @param {string} [name]
 */
export function forgetWraps(name) {
  if (name === undefined) pictures = Object.create(null);
  else delete pictures[name];
}

// Loads the image of a wrap. The small dice that wait for it are painted when it is there.
function loadWrap(picture, name, look) {
  const image = new root.Image();
  image.crossOrigin = 'anonymous';
  image.onload = () => {
    if (pictures[name] !== picture) return;
    picture.ready = drawCover(picture.canvas.getContext('2d'), image);
    if (!picture.ready) return;
    doc.querySelectorAll('.kdice-skin').forEach(canvas => {
      if (canvas.dataset.look === name) drawWrap2D(canvas, name, look);
    });
  };
  image.src = look.wrap;
}

/**
 * The picture of a look: a square canvas that repeats.
 * @param {string} name the name of the look
 * @param {object} [look]
 * @returns {{canvas: HTMLCanvasElement, scale: number}|null} null while an image is on its way
 */
export function wrapPicture(name, look) {
  if (!look || !look.wrap || !doc) return null;
  let picture = pictures[name];
  if (!picture) {
    picture = { ready: false, canvas: squareCanvas(WRAP_SIZE), scale: 1 / (look.wrapSize || 1) };
    pictures[name] = picture;
    const ctx = picture.canvas.getContext('2d');
    if (isPattern(look.wrap)) {
      drawPattern(ctx, look.wrap, look.colors);
      picture.ready = true;
    } else if (isImage(look.wrap)) picture.ready = drawCover(ctx, look.wrap);
    else loadWrap(picture, name, look);
  }
  return picture.ready ? picture : null;
}

/**
 * Draws the wrap of a small die on the canvas under its facets. Until the picture is there, or where it
 * cannot be, the plain color shows.
 * @param {HTMLCanvasElement} canvas its outline is in data-hull
 * @param {string} name the name of the look
 * @param {object} look
 */
export function drawWrap2D(canvas, name, look) {
  const picture = wrapPicture(name, look);
  const ctx = picture && canvas.getContext('2d');
  if (!picture) return;
  const size = canvas.width;
  const k = size / 24;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, size, size);
  ctx.beginPath();
  canvas.dataset.hull.split(' ').forEach(point => {
    const [x, y] = point.split(',');
    ctx.lineTo(x * k, y * k);
  });
  ctx.clip();
  const tile = (size * 0.95) / picture.scale;
  for (let x = 0; x < size; x += tile) {
    for (let y = 0; y < size; y += tile) ctx.drawImage(picture.canvas, x, y, tile, tile);
  }
}
