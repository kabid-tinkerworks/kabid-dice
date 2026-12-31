// The small dice of the color-blind set, as SVG: a solid shape, its number and the mark of its damage type.

import { svgElement } from './browser.js';
import { hexOf } from './colors.js';
import { COLOR_BLIND_LAYOUTS, COLOR_BLIND_OUTLINES } from './data/color-blind-palette.js';
import { INKED_HEIGHT, PEN } from './data/digits.js';
import { FATE } from './data/limits.js';
import { HALF_HEIGHT, strokesOf } from './digits.js';
import { colorBlindTint } from './looks.js';

// The outline and the layout of a die. Dice without their own borrow those of a d100, and a fate die is a
// cube.
function designFor(sides) {
  const outlines = COLOR_BLIND_OUTLINES;
  const layout = COLOR_BLIND_LAYOUTS[sides === FATE ? 8 : sides] || COLOR_BLIND_LAYOUTS.other;
  return { points: outlines[sides === FATE ? 6 : sides] || outlines[100], layout };
}

// Draws the digits, no wider than there is room.
function drawDigits(group, text, ink, [middle, height, room]) {
  const { marks, width } = strokesOf(text);
  const k = height / INKED_HEIGHT;
  const squeezed = Math.min(k, room / width);
  const layer = svgElement(
    'g',
    {
      'class': 'kdice-ink',
      'fill': 'none',
      'stroke': ink,
      'stroke-width': PEN,
      'stroke-linejoin': 'round',
      'stroke-linecap': 'round',
      'transform': `translate(12 ${middle}) scale(${squeezed} ${k}) translate(${-width / 2} ${-HALF_HEIGHT})`
    },
    group
  );
  for (const { x, path } of marks) {
    svgElement('path', { d: path, transform: `translate(${x} 0)` }, layer);
  }
}

/**
 * Draws a small die of the color-blind set. Whatever was in the element goes.
 * @param {SVGElement} element
 * @param {number|string} sides
 * @param {string|null} type the damage type
 * @param {string} text the number, or ''
 * @param {boolean} isDropped
 */
export function drawColorBlindSVG(element, sides, type, text, isDropped) {
  const { name, mark, body, rim, ink: inkColor } = colorBlindTint(type);
  const { points, layout } = designFor(sides);
  const ink = hexOf(inkColor);
  element.textContent = '';
  element.setAttribute('data-solid', name);
  svgElement(
    'polygon',
    {
      points,
      'fill': hexOf(body),
      'stroke': hexOf(rim),
      'paint-order': 'stroke',
      'stroke-width': 3.1,
      'stroke-linejoin': 'round',
      'class': 'kdice-body'
    },
    element
  );
  svgElement(
    'polygon',
    {
      points,
      'fill': 'none',
      'stroke': ink,
      'stroke-width': 1.25,
      'stroke-linejoin': 'round',
      'class': 'kdice-edge'
    },
    element
  );
  if (mark) {
    const [top, height] = layout.mark;
    const transform = `translate(7 ${top}) scale(1 ${height})`;
    svgElement('path', { d: mark, transform, fill: ink, class: 'kdice-mark' }, element);
  }
  if (!text) return;
  const group = svgElement('g', { class: 'kdice-num' }, element);
  drawDigits(group, text, ink, mark ? layout.marked : layout.alone);
  if (!isDropped) return;
  const strike = sides === 4 ? 'M7 16 17 7' : 'M3 21 21 8';
  svgElement('path', { 'd': strike, 'stroke': ink, 'stroke-width': 1.8, 'class': 'kdice-strike' }, group);
}
