// The options and their values when a page sets nothing.

import { MAX_ANIMATED } from './limits.js';

export const MODES = ['auto', 'click', 'manual'];

export const DEFAULTS = {
  mode: 'auto',
  look: 'jade',
  colorBlind: false,
  size: 88,
  speed: 1,
  hold: null,
  motion: 'auto',
  renderer: 'auto',
  maxAnimated: MAX_ANIMATED,
  from: 'hand',
  obstacles: [],
  strict: false,
  sound: false,
  seed: null,
  random: null,
  announce: true,
  narrate: 'off',
  narrateSpeed: 1,
  narrateVolume: 1,
  captions: false,
  total: 'auto',
  showNotation: false,
  bare: false,
  skip: '',
  target: null,
  onDie: null,
  onResult: null
};

// The corners of the window that dice can come from, as shares of its width and height.
export const WINDOW_CORNERS = {
  'top left': [0, 0],
  'top right': [1, 0],
  'bottom left': [0, 1],
  'bottom right': [1, 1]
};
