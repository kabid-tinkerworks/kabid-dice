// Single small dice for a page to place itself.

import { doc, svgElement } from './browser.js';
import { drawColorBlindSVG } from './color-blind-dice.js';
import { DAMAGE_TYPES } from './data/damage-types.js';
import { FATE, MAX_SIDES } from './data/limits.js';
import { fail } from './errors.js';
import { checkOption, settings, withPresentNames } from './settings.js';
import { drawBodySVG, drawNumberSVG } from './small-dice.js';
import { addStyles, styledPlaces } from './styles.js';
import { isFlag, isWhole } from './util.js';

// How to draw each die that follows the setting of the page, by its element.
let painters = new WeakMap();

// The number of sides as the kit writes it.
function readSides(sides) {
  if (sides === '%') return 100;
  return /^f$/i.test(sides) ? FATE : Number(sides);
}

// Checks what somebody asked for.
function checkDie(sides, number, look, options) {
  const { colorBlind, type } = options;
  if (colorBlind !== undefined && !isFlag(colorBlind)) fail('Use true or false for colorBlind.', options);
  if (type !== undefined && !DAMAGE_TYPES.includes(type)) fail('Unknown damage type.', options);
  if (!doc) fail('KabidDice.die() needs a browser.');
  if (number !== FATE && !isWhole(number, 1, MAX_SIDES)) {
    fail('There is no d' + sides + ' here. Dice have 1 to 1,000 sides, or are fate dice, F.', sides);
  }
  checkOption('look', look, look);
}

/**
 * Makes one small die to place yourself.
 * @param {number|string} sides 1 to 1,000, "%" or "F"
 * @param {object} [given] look, value, size, label, type and colorBlind
 * @returns {SVGElement}
 */
export function die(sides, given) {
  const options = withPresentNames(given) || {};
  const { value, label, colorBlind, look = settings.look, size } = options;
  const number = readSides(sides);
  checkDie(sides, number, look, options);
  addStyles(doc);
  const element = svgElement('svg', {
    viewBox: '0 0 24 24',
    class: 'kdice-svg',
    focusable: 'false',
    width: size || 48,
    height: size || 48
  });
  if (label) {
    element.setAttribute('role', 'img');
    element.setAttribute('aria-label', label);
  } else element.setAttribute('aria-hidden', 'true');
  const text = value === undefined || value === null ? '' : String(value);
  const type = options.type || (DAMAGE_TYPES.includes(look) ? look : '');
  const paint = isColorBlind => {
    if (isColorBlind) {
      drawColorBlindSVG(element, number, type, text, false);
      if (type) svgElement('title', {}, element).textContent = type;
      return;
    }
    element.removeAttribute('data-solid');
    drawBodySVG(element, number, look, false);
    drawNumberSVG(element, look, text, false);
  };
  const followsPage = colorBlind === undefined;
  if (followsPage) painters.set(element, paint);
  paint(followsPage ? settings.colorBlind : colorBlind);
  return element;
}

/**
 * Draws all single dice on the page again, after the setting colorBlind has changed.
 */
export function repaintDice() {
  for (const place of styledPlaces()) {
    place.querySelectorAll('svg.kdice-svg').forEach(element => {
      const paint = painters.get(element);
      if (paint) paint(settings.colorBlind);
    });
  }
}

/**
 * Lets go of all single dice. They stay as they are.
 */
export function forgetDice() {
  painters = new WeakMap();
}
