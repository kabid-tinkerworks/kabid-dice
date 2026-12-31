// The list of all looks with their colors, for pages that let a reader choose.

import { contrast, hexOf } from './colors.js';
import { DAMAGE_TYPES } from './data/damage-types.js';
import { SIDES } from './data/limits.js';
import { COLOR_BLIND_NAMES, LOOKS, colorBlindTint, tintOf } from './looks.js';
import { withPresentNames } from './settings.js';
import { edgeColor, facetColor, iconOf, rimColor } from './small-dice.js';

// Rounded down, so that the list never promises more than there is.
const floorToHundredths = ratio => Math.floor(ratio * 100) / 100;

// One color of the color-blind set.
function describeColorBlind(name) {
  const { mark, body, ink, rim, line } = colorBlindTint(name);
  return {
    name,
    type: !!mark,
    body: hexOf(body),
    flat: hexOf(body),
    ink: hexOf(ink),
    edge: hexOf(ink),
    rim: hexOf(rim),
    mark,
    line: hexOf(line),
    contrast: floorToHundredths(contrast(ink, body))
  };
}

// One look. On a wrap the number is read against its halo.
function describeLook(name) {
  const tint = tintOf(name);
  const { body, flat, ink, halo } = tint;
  const colors = LOOKS[name].wrap
    ? [halo]
    : SIDES.flatMap(sides => iconOf(sides).facets.map(facet => facetColor(tint, facet)));
  return {
    name,
    rim: hexOf(rimColor(tint)),
    edge: hexOf(edgeColor(tint)),
    contrast: floorToHundredths(Math.min(...colors.map(color => contrast(ink, color)))),
    type: DAMAGE_TYPES.includes(name),
    body: hexOf(body),
    flat: hexOf(flat),
    ink: hexOf(ink),
    halo: hexOf(halo)
  };
}

/**
 * Every look with its colors. `contrast` is the lowest ratio between the number and any facet of any small
 * die in it.
 * @param {{colorBlind: boolean}} [given] with true the colors of the color-blind set
 * @returns {object[]}
 */
export function looks(given) {
  const wantsSet = given && withPresentNames(given).colorBlind;
  return wantsSet ? COLOR_BLIND_NAMES.map(describeColorBlind) : Object.keys(LOOKS).map(describeLook);
}
