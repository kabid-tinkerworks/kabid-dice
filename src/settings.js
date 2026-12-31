// The options: their checks, the defaults of the page and the names they had before.

import { doc } from './browser.js';
import { DEFAULTS, MODES, WINDOW_CORNERS } from './data/defaults.js';
import { MAX_ANIMATED } from './data/limits.js';
import { fail } from './errors.js';
import { LOOKS } from './looks.js';
import { has, isFlag, isFunction, within } from './util.js';

// Makes a check for one of several values.
const oneOf =
  (...values) =>
  value =>
    values.includes(value);

// Makes a check that lets null through as well.
const orNull = check => value => value === null || check(value);

// Is this a CSS selector the browser understands?
function isSelector(value) {
  if (typeof value !== 'string') return false;
  try {
    if (doc && value) doc.createDocumentFragment().querySelector(value);
    return true;
  } catch (error) {
    return false;
  }
}

const FLAG = [isFlag, 'true or false'];
const CALLBACK = [orNull(isFunction), 'a function'];

// For every option its check and the words for what it takes.
const CHECKS = {
  mode: [oneOf(...MODES), 'auto, click or manual'],
  look: [value => typeof value === 'string' && has(LOOKS, value), 'the name of a look'],
  colorBlind: FLAG,
  size: [within(24, 400), 'a number of pixels from 24 to 400'],
  speed: [within(0.25, 4), 'a number from 0.25 to 4'],
  hold: [orNull(within(0, 60000)), 'milliseconds from 0 to 60000'],
  motion: [oneOf('auto', 'none'), 'auto or none'],
  renderer: [oneOf('auto', 'webgl', '2d'), 'auto, webgl or 2d'],
  maxAnimated: [within(0, MAX_ANIMATED), 'a number from 0 to ' + MAX_ANIMATED],
  // “cup” is another word for the vase.
  from: [
    value => has(WINDOW_CORNERS, value) || ['hand', 'vase', 'cup'].includes(value),
    'hand, vase or a corner such as top left'
  ],
  strict: FLAG,
  obstacles: [value => Array.isArray(value) && value.every(oneOf('book', 'rock')), 'a list of book and rock'],
  sound: FLAG,
  seed: [orNull(value => ['string', 'number'].includes(typeof value)), 'a string or a number'],
  random: [orNull(isFunction), 'a function that returns a number from 0 up to 1'],
  announce: [oneOf(true, false, 'total', 'roll', 'dice'), 'true, false, total, roll or dice'],
  narrate: [oneOf('off', 'total', 'roll', 'dice'), 'off, total, roll or dice'],
  narrateSpeed: [within(0.5, 2), 'a number from 0.5 to 2'],
  narrateVolume: [within(0, 1), 'a number from 0 to 1'],
  captions: FLAG,
  total: [oneOf(true, false, 'auto'), 'true, false or auto'],
  showNotation: FLAG,
  bare: FLAG,
  skip: [isSelector, 'a CSS selector'],
  target: [value => value === null || typeof value === 'object', 'an element or {x, y}'],
  onDie: CALLBACK,
  onResult: CALLBACK
};

/** The settings now in force. Only replaceSettings() changes them. */
export let settings = Object.assign({}, DEFAULTS);

/**
 * Puts other settings in force.
 * @param {object} [next] complete and checked, or nothing for the defaults
 */
export function replaceSettings(next) {
  settings = Object.assign({}, next || DEFAULTS);
}

/**
 * The settings for the page to read. The old spelling of colorBlind is there as well.
 * @returns {object}
 */
export function publicSettings() {
  const { mode, look, colorBlind, ...others } = settings;
  return { mode, look, colorBlind, colourBlind: colorBlind, ...others };
}

/**
 * Options under their present names. This is the one place that knows the old spelling, colourBlind. An
 * object with both names may be the settings with one of them changed: then the one that changes something
 * counts.
 * @param {object} [given] options as the page gave them
 * @returns {object} the same object, or a copy with the present names
 */
export function withPresentNames(given) {
  if (!given || typeof given !== 'object' || given.colourBlind === undefined) return given;
  const { colourBlind, ...present } = given;
  if (present.colorBlind === undefined || present.colorBlind === settings.colorBlind) {
    present.colorBlind = colourBlind;
  }
  return present;
}

/**
 * Checks one option and throws when its value is wrong.
 * @param {string} name
 * @param {*} value
 * @param {*} input what the error shows as its input
 */
export function checkOption(name, value, input) {
  const [check, wanted] = CHECKS[name];
  if (!check(value)) fail('The option “' + name + '” must be ' + wanted + '.', input);
}

/**
 * The options of one call: the settings with the given ones over them, each checked.
 * @param {object} [given]
 * @returns {object}
 */
export function optionsOf(given) {
  const options = Object.assign({}, settings);
  if (given === undefined || given === null) return options;
  if (typeof given !== 'object') fail('Options must be an object.', given);
  const present = withPresentNames(given);
  for (const name of Object.keys(present)) {
    const value = present[name];
    if (value === undefined) continue;
    if (!has(CHECKS, name)) fail('Unknown option “' + name + '”.', given);
    checkOption(name, value, given);
    options[name] = value;
  }
  return options;
}

/**
 * Are dice of the color-blind set wanted?
 * @param {object} [given] the options of the call, which go before the settings
 * @returns {boolean}
 */
export function wantsColorBlind(given) {
  const own = withPresentNames(given);
  return own && own.colorBlind !== undefined ? own.colorBlind : settings.colorBlind;
}
