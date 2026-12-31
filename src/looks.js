// The looks of the dice: those of the kit, those a page adds, and the colors that follow from them.

import { BLACK, WHITE, contrast, luminance, mix, readColor, scaleColor } from './colors.js';
import { COLOR_BLIND_PALETTE } from './data/color-blind-palette.js';
import { DAMAGE_TYPES } from './data/damage-types.js';
import { BUILT_IN_LOOKS } from './data/looks.js';
import { fail } from './errors.js';
import { clamp, has, isFlag, within } from './util.js';
import { PATTERN_NAMES, forgetWraps, isImage, isPattern } from './wraps.js';

/** All looks by name. Only addLooks() and replaceLooks() change them. */
export const LOOKS = Object.assign({}, BUILT_IN_LOOKS);

/** The names in the color-blind set: the damage types, and “plain” for everything else. */
export const COLOR_BLIND_NAMES = Object.keys(COLOR_BLIND_PALETTE);

/** How strong the halo behind a number is. */
export const HALO = 0.88;

/** How bright a number is on the dark side of a die. */
export const LIT = 0.86;

// The contrast a number has on every facet. It is a little over 4.5, to be safe from rounding.
const READABLE = 4.6;

const COLOR_FIELDS = ['body', 'ink', 'flat', 'glow', 'trim'];
const SHARE_FIELDS = ['glowK', 'frost', 'trimWidth', 'facets'];

// Everything a look can have, in the order in which an error lists it.
const LOOK_FIELDS = [
  'body',
  'flat',
  'ink',
  'glow',
  'glowK',
  'frost',
  'wrap',
  'colors',
  'wrapSize',
  'trim',
  'trimWidth',
  'filigree',
  'facets'
];

let version = 0;
let tints = Object.create(null); // no inherited names, so a look may be called anything
const colorBlindTints = new Map();

/**
 * A number that changes whenever the looks do.
 * @returns {number}
 */
export const looksVersion = () => version;

// The colors of the looks have to be worked out again.
function forgetTints() {
  tints = Object.create(null);
  version += 1;
}

/**
 * The colors of a damage type in the color-blind set, made once and kept.
 * @param {string} [type]
 * @returns {object}
 */
export function colorBlindTint(type) {
  const name = DAMAGE_TYPES.includes(type) ? type : 'plain';
  if (colorBlindTints.has(name)) return colorBlindTints.get(name);
  const [face, mark, line] = COLOR_BLIND_PALETTE[name];
  const body = readColor(face);
  const hasLightInk = luminance(body) < 0.18;
  const tint = {
    name,
    colorBlind: true,
    mark,
    body,
    ink: hasLightInk ? WHITE : BLACK,
    rim: hasLightInk ? BLACK : WHITE,
    line: readColor(line)
  };
  colorBlindTints.set(name, tint);
  return tint;
}

/**
 * All colors of a look, made once and kept. Numbers keep at least 4.5:1 on every look, including looks a page
 * adds.
 * @param {string} name
 * @returns {object}
 */
export function tintOf(name) {
  if (tints[name]) return tints[name];
  const look = LOOKS[name];
  const body = readColor(look.body);
  let ink = readColor(look.ink || '#ffffff');
  const isLight = luminance(ink) > 0.18;
  const halo = isLight ? scaleColor(body, 0.1) : mix(body, WHITE, 0.85);
  const behind = mix(isLight ? WHITE : BLACK, halo, HALO);
  if (contrast(scaleColor(ink, LIT), behind) < READABLE) ink = isLight ? WHITE : BLACK;
  // Moves a color away from the ink until the number can be read on it.
  const readable = color => {
    let c = color.map(part => clamp(part, 0, 1));
    for (let i = 0; i < 200 && contrast(ink, c) < READABLE; i++) {
      c = isLight ? scaleColor(c, 0.97) : mix(c, WHITE, 0.04);
    }
    return c;
  };
  tints[name] = {
    name,
    body,
    ink,
    glow: look.glow ? scaleColor(readColor(look.glow), look.glowK === undefined ? 0.2 : look.glowK) : BLACK,
    frost: look.frost || 0,
    halo,
    flat: readColor(look.flat || look.body),
    readable,
    facets: look.facets || 0,
    trim: look.trim ? readColor(look.trim) : null,
    trimWidth: look.trimWidth === undefined ? 0.05 : look.trimWidth * 0.5,
    filigree: !!look.trim && !!look.filigree
  };
  return tints[name];
}

/**
 * The look of a die. Physical damage has no look of its own and uses that of the page.
 * @param {string} [type] the damage type
 * @param {string} fallback the look of the page
 * @returns {string}
 */
export const lookFor = (type, fallback) => (type && has(LOOKS, type) ? type : fallback);

/**
 * Metal under more or less light, for the small dice and the plain canvas.
 * @param {number[]} color
 * @param {number} light from 0 to 1
 * @returns {number[]}
 */
export const metalColor = (color, light) => mix(scaleColor(color, 0.5), mix(color, WHITE, 0.35), light);

/**
 * Replaces all looks and forgets everything drawn from the old ones.
 * @param {object} [looks] those of the kit when left out
 */
export function replaceLooks(looks) {
  for (const name of Object.keys(LOOKS)) delete LOOKS[name];
  Object.assign(LOOKS, looks || BUILT_IN_LOOKS);
  forgetWraps();
  forgetTints();
}

// Checks the picture of a look and its colors.
function checkWrap(look) {
  const { wrap, colors, wrapSize } = look;
  const isAddress = typeof wrap === 'string' && /[./:]/.test(wrap);
  if (wrap !== undefined && !isPattern(wrap) && !isImage(wrap) && !isAddress) {
    fail(
      'A “wrap” is ' + PATTERN_NAMES.join(', ') + ', the address of a picture, or a loaded image or canvas.',
      look
    );
  }
  if (colors !== undefined) {
    if (!Array.isArray(colors) || colors.length < 2 || colors.length > 8) {
      fail('“colors” must be a list of two to eight colors.', look);
    }
    colors.forEach(readColor);
  }
  if (wrapSize !== undefined && !within(0.25, 4)(wrapSize)) {
    fail('“wrapSize” must be a number from 0.25 to 4.', look);
  }
}

// Checks one look of the page.
function checkLook(name, look) {
  if (!/^[a-z][\w-]*$/i.test(name)) fail('Name a look with letters, digits and hyphens.', name);
  if (!look || !look.body) fail('The look “' + name + '” needs a body color.', look);
  for (const field of COLOR_FIELDS) if (look[field] !== undefined) readColor(look[field]);
  for (const field of Object.keys(look)) {
    if (!LOOK_FIELDS.includes(field)) {
      fail('A look has no “' + field + '”. It takes ' + LOOK_FIELDS.join(', ') + '.', look);
    }
  }
  checkWrap(look);
  if (look.filigree !== undefined && !isFlag(look.filigree)) fail('“filigree” must be true or false.', look);
  for (const field of SHARE_FIELDS) {
    if (look[field] !== undefined && !within(0, 1)(look[field])) {
      fail('“' + field + '” must be a number from 0 to 1.', look);
    }
  }
}

/**
 * Checks the page's own looks and adds them. Nothing is added when one of them is wrong.
 * @param {Object<string, object>} looks
 */
export function addLooks(looks) {
  if (typeof looks !== 'object' || !looks) fail('“looks” must be an object of looks.', looks);
  for (const name of Object.keys(looks)) checkLook(name, looks[name]);
  for (const name of Object.keys(looks)) {
    LOOKS[name] = Object.assign({}, looks[name]);
    forgetWraps(name);
  }
  forgetTints();
}
