// Colors as red, green and blue from 0 to 1.

import { fail } from './errors.js';
import { clamp } from './util.js';

/** Black. */
export const BLACK = [0, 0, 0];

/** White. */
export const WHITE = [1, 1, 1];

/**
 * Reads a hex color.
 * @param {string} hex such as #1fb6a0 or #fff
 * @returns {number[]}
 */
export function readColor(hex) {
  let digits = String(hex).trim().replace(/^#/, '');
  if (/^[\da-f]{3}$/i.test(digits)) digits = digits.replace(/./g, '$&$&');
  if (!/^[\da-f]{6}$/i.test(digits)) fail('Use a hex color such as #1fb6a0.', hex);
  const number = parseInt(digits, 16);
  return [((number >> 16) & 255) / 255, ((number >> 8) & 255) / 255, (number & 255) / 255];
}

// One part of a color as a whole number up to 255.
const toByte = part => Math.round(clamp(part, 0, 1) * 255);

/**
 * Writes a color as hex.
 * @param {number[]} color
 * @returns {string}
 */
export const hexOf = color => '#' + color.map(part => ('0' + toByte(part).toString(16)).slice(-2)).join('');

/**
 * Writes a color with an alpha for a canvas.
 * @param {number[]} color
 * @param {number} alpha
 * @returns {string}
 */
export const cssColor = (color, alpha) =>
  'rgba(' + color.map(toByte).join(',') + ',' + alpha.toFixed(3) + ')';

/**
 * Mixes two colors.
 * @param {number[]} a
 * @param {number[]} b
 * @param {number} share how much of b, from 0 to 1
 * @returns {number[]}
 */
export const mix = (a, b, share) => a.map((x, i) => x + (b[i] - x) * share);

/**
 * Makes a color darker or brighter.
 * @param {number[]} color
 * @param {number} factor
 * @returns {number[]}
 */
export const scaleColor = (color, factor) => color.map(part => part * factor);

const LUMINANCE_SHARES = [0.2126, 0.7152, 0.0722];

/**
 * The relative luminance of a color, as WCAG defines it.
 * @param {number[]} color
 * @returns {number}
 */
export const luminance = color =>
  color.reduce(
    (sum, x, i) =>
      sum + (x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)) * LUMINANCE_SHARES[i],
    0
  );

/**
 * The contrast ratio of two colors, as WCAG defines it.
 * @param {number[]} a
 * @param {number[]} b
 * @returns {number} from 1 to 21
 */
export function contrast(a, b) {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
