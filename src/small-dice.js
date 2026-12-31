// The small dice in the text, drawn as SVG in a box 24 by 24.

import { setStyles, squareCanvas, svgElement } from './browser.js';
import { WHITE, cssColor, hexOf, luminance, mix, scaleColor } from './colors.js';
import { INKED_HEIGHT, PEN } from './data/digits.js';
import { FATE, SIDES } from './data/limits.js';
import { HALF_HEIGHT, strokesOf } from './digits.js';
import { LOOKS, metalColor, tintOf } from './looks.js';
import { meshOf } from './mesh.js';
import { restingPose, uprightTurn } from './poses.js';
import { nearestShape, solidOf } from './solids.js';
import { UP, add, dot, meanAlong, outlineOf, rotate, turnOnto, unit } from './vectors.js';
import { LIGHT } from './view.js';
import { drawWrap2D } from './wraps.js';

const CENTER = 12; // of the box
const DIE_WIDTH = 22.4;
const DIE_REACH = 11.7; // up and down from the middle

// The look of a die that does not count.
const DROPPED_LOOK = 'slate';

const tintFor = (look, isDropped) => tintOf(isDropped ? DROPPED_LOOK : look);
const twoDigits = number => number.toFixed(2);

// Which solid stands for a die with these sides.
function shapeFor(sides) {
  if (SIDES.includes(sides)) return sides;
  if (sides === 7) return 'd7';
  return sides !== FATE && sides > 20 ? 100 : nearestShape(sides);
}

// How the solid is turned, and which face looks at the reader. A d4 seen from above has no flat face for one
// number, so its small die shows a face.
function frontOf(kind) {
  const { faces } = solidOf(kind);
  if (kind === 4) {
    const [front] = faces;
    const turn = turnOnto(front.normal, UP);
    return { front, turn: uprightTurn(turn, rotate(turn, front.labels[0].up)) };
  }
  let value = kind;
  if (kind === 't') value = 0;
  if (kind === 'd7') value = 7;
  const front = faces.find(face => face.value === (kind === 10 ? 0 : value));
  return { front, turn: restingPose(kind, value) };
}

const icons = {};

/**
 * The outline of a die, made once: its facets with the light on them, and the silhouette.
 * @param {number|string} sides
 * @returns {{facets: object[], hull: string}}
 */
export function iconOf(sides) {
  const shape = shapeFor(sides);
  if (icons[shape]) return icons[shape];
  const kind = shape === 100 ? 't' : shape;
  const { front, turn } = frontOf(kind);
  const mesh = meshOf(kind, 'icon');
  const points = mesh.points.map(point => rotate(turn, point));
  // Seen straight on, so that the die, its face and its number share one middle, and that middle lies on the
  // line of the text.
  const xs = points.map(point => point[0]);
  const ys = points.map(point => point[1]);
  const [left, right, bottom, top] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const x = (left + right) / 2;
  const y = kind === 4 || kind === 'd7' ? rotate(turn, front.center)[1] : (bottom + top) / 2;
  const k = Math.min(DIE_WIDTH / (right - left), DIE_REACH / Math.max(top - y, y - bottom));
  const place = point => [CENTER + (point[0] - x) * k, CENTER - (point[1] - y) * k];
  const write = point => point.map(twoDigits).join(',');
  const halfway = unit(add(LIGHT, UP));
  const facets = mesh.polygons
    .map(({ ids, normal, flat }) => {
      const own = ids.map(id => points[id]);
      return { own, flat, normal: rotate(turn, normal), depth: meanAlong(own, 2) };
    })
    .filter(facet => facet.normal[2] > 0.02)
    .sort((a, b) => a.depth - b.depth)
    .map(({ own, flat, normal }) => ({
      points: own.map(point => write(place(point))).join(' '),
      flat,
      light: Math.max(0, dot(normal, LIGHT)),
      rim: Math.pow(1 - normal[2], 2),
      shine: Math.pow(Math.max(0, dot(normal, halfway)), 40)
    }));
  icons[shape] = { facets, hull: outlineOf(points.map(place)).map(write).join(' ') };
  return icons[shape];
}

/**
 * The color of a facet, dark or light enough for the number on it.
 * @param {object} tint
 * @param {object} facet
 * @returns {number[]}
 */
export const facetColor = (tint, { light, rim, shine }) =>
  tint.readable(
    tint.flat.map((part, i) => part * (0.62 + 0.5 * light) + rim * 0.16 + shine * 0.3 + tint.glow[i] * 0.12)
  );

/**
 * The light line around a small die.
 * @param {object} tint
 * @returns {number[]}
 */
export const rimColor = tint => mix(tint.flat, WHITE, 0.72);

/**
 * The dark line inside that one.
 * @param {object} tint
 * @returns {number[]}
 */
export function edgeColor(tint) {
  let color = scaleColor(tint.flat, 0.35);
  while (luminance(color) > 0.03) color = scaleColor(color, 0.9);
  return color;
}

// Light and shade over a wrap.
function shadeFor(light) {
  const isBright = light > 0.72;
  const opacity = isBright ? (light - 0.72) * 0.5 : (0.72 - light) * 0.75;
  return { 'fill': isBright ? '#fff' : '#000', 'fill-opacity': twoDigits(opacity) };
}

// How a facet is painted. `trim` is the metal on the edges, if there is any.
function facetPaint(tint, trim, isWrapped, facet) {
  const { flat, light } = facet;
  if (trim && !flat) return { 'fill': hexOf(metalColor(trim, light)), 'fill-opacity': 1 };
  const paint = isWrapped ? shadeFor(light) : { fill: hexOf(facetColor(tint, facet)) };
  if (!flat) return paint;
  const line = trim
    ? { 'stroke': hexOf(metalColor(trim, 0.8)), 'stroke-width': 1.1 }
    : { 'stroke': cssColor(mix(tint.flat, WHITE, 0.55), 0.55), 'stroke-width': 0.35 };
  return Object.assign(paint, line, { 'stroke-linejoin': 'round' });
}

// Lays the wrap of a look on a canvas inside the drawing.
function drawWrapSVG(element, look, hull) {
  const box = svgElement('foreignObject', { x: 0, y: 0, width: 24, height: 24 }, element);
  const canvas = squareCanvas(96);
  canvas.className = 'kdice-skin';
  canvas.dataset.look = look;
  canvas.dataset.hull = hull;
  setStyles(canvas, { display: 'block', width: '24px', height: '24px' });
  box.append(canvas);
  drawWrap2D(canvas, look, LOOKS[look]);
}

/**
 * Draws the body of a small die. Whatever was in the element goes.
 * @param {SVGElement} element
 * @param {number|string} sides
 * @param {string} look
 * @param {boolean} isDropped
 */
export function drawBodySVG(element, sides, look, isDropped) {
  const tint = tintFor(look, isDropped);
  const { hull, facets } = iconOf(sides);
  const isWrapped = !isDropped && !!LOOKS[look] && !!LOOKS[look].wrap;
  const trim = isDropped ? null : tint.trim;
  element.textContent = '';
  // A light rim outside the dark edge: one of the two stands out on any page color.
  svgElement(
    'polygon',
    {
      'points': hull,
      'fill': hexOf(scaleColor(tint.flat, 0.4)),
      'stroke': hexOf(rimColor(tint)),
      'stroke-width': 2.1,
      'stroke-linejoin': 'round',
      'class': 'kdice-body'
    },
    element
  );
  if (isWrapped) drawWrapSVG(element, look, hull);
  for (const facet of facets) {
    const paint = facetPaint(tint, trim, isWrapped, facet);
    svgElement('polygon', Object.assign({ points: facet.points, class: 'kdice-facet' }, paint), element);
  }
  svgElement(
    'polygon',
    {
      'points': hull,
      'fill': 'none',
      'stroke': hexOf(edgeColor(tint)),
      'stroke-width': 0.9,
      'stroke-linejoin': 'round',
      'class': 'kdice-edge'
    },
    element
  );
}

// How tall a number of so many digits is.
function heightFor(digits) {
  if (digits < 3) return 9.6;
  return digits < 4 ? 7.6 : 5.8;
}

/**
 * Draws the number of a small die in place of the one it had, struck through when the die was dropped.
 * @param {SVGElement} element
 * @param {string} look
 * @param {string} text nothing is drawn for ''
 * @param {boolean} isDropped
 */
export function drawNumberSVG(element, look, text, isDropped) {
  const before = element.querySelector('.kdice-num');
  if (before) before.remove();
  if (text === '') return;
  const { ink, halo } = tintFor(look, isDropped);
  const { marks, width } = strokesOf(text);
  const k = heightFor(text.length) / INKED_HEIGHT;
  const squeeze = Math.min(1, 16.5 / (width * k));
  const group = svgElement('g', { class: 'kdice-num' }, element);
  if (isDropped) {
    svgElement(
      'path',
      { 'd': 'M3 21 21 3', 'stroke': hexOf(ink), 'stroke-width': 1.6, 'class': 'kdice-strike' },
      group
    );
  }
  const middle = twoDigits(CENTER);
  const scales = (k * squeeze).toFixed(4) + ' ' + k.toFixed(4);
  const toCorner = twoDigits(-width / 2) + ' ' + -HALF_HEIGHT;
  for (const [name, color, pen] of [
    ['kdice-halo', halo, PEN + 2.3 / k],
    ['kdice-ink', ink, PEN]
  ]) {
    const layer = svgElement(
      'g',
      {
        'class': name,
        'fill': 'none',
        'stroke': hexOf(color),
        'stroke-width': twoDigits(pen),
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        'transform': `translate(${middle} ${middle}) scale(${scales}) translate(${toCorner})`
      },
      group
    );
    for (const { x, path } of marks) {
      svgElement('path', { d: path, transform: `translate(${twoDigits(x)} 0)` }, layer);
    }
  }
}
