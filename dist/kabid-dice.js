/*!
 * Kabid Dice 1.10.0 · https://kabid.com/dice/kit/
 * Copyright (c) 2026 Scott Ashman · MIT License
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else if (!root.KabidDice) root.KabidDice = factory();
})(typeof globalThis === 'undefined' ? self : globalThis, function () {
'use strict';
// src/browser.js
var root = typeof globalThis === "undefined" ? self : globalThis;
var doc = root.document;
var SVG = "http://www.w3.org/2000/svg";
var media = (query) => !!(root.matchMedia && root.matchMedia(query).matches);
var holdLoosely = (object) => root.WeakRef ? new root.WeakRef(object) : { deref: () => object };
function setStyles(element, styles) {
  for (const name of Object.keys(styles)) element.style.setProperty(name, styles[name]);
}
function svgElement(name, attributes, parent) {
  const element = doc.createElementNS(SVG, name);
  for (const key of Object.keys(attributes)) element.setAttribute(key, attributes[key]);
  if (parent) parent.appendChild(element);
  return element;
}
function squareCanvas(size) {
  const canvas = doc.createElement("canvas");
  canvas.height = size;
  canvas.width = size;
  return canvas;
}

// src/errors.js
var KabidDiceError = class extends Error {
  /**
   * @param {string} message
   * @param {*} [input] what was given
   * @param {number} [position] where in the text it went wrong
   */
  constructor(message, input, position) {
    super(message);
    this.name = "KabidDiceError";
    this.input = input;
    this.position = position;
  }
};
function fail(message, input, position) {
  throw new KabidDiceError(message, input, position);
}
function attempt(work) {
  try {
    return { value: work(), error: null };
  } catch (error) {
    if (!(error instanceof KabidDiceError)) throw error;
    return { value: null, error };
  }
}
var calledOff = (notation) => new KabidDiceError("This roll was called off before every die landed.", notation);
function quietly(promise) {
  promise.catch(() => {
  });
  return promise;
}

// src/util.js
var TAU = Math.PI * 2;
var WORD_RANGE = 4294967296;
var has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
var isFunction = (value) => typeof value === "function";
var isFlag = (value) => typeof value === "boolean";
var isWhole = (value, low, high) => Number.isInteger(value) && value >= low && value <= high;
var within = (low, high) => (value) => typeof value === "number" && value >= low && value <= high;
var clamp = (x, low, high) => low > high ? (low + high) / 2 : Math.max(low, Math.min(high, x));
var smooth = (t) => t * t * (3 - 2 * t);
var sumBy = (list, valueOf) => list.reduce((sum, item, i) => sum + valueOf(item, i), 0);
var signed = (number) => String(number).replace("-", "−");
var listed = (items) => items.length < 2 ? String(items[0]) : items.slice(0, -1).join(", ") + " and " + items[items.length - 1];
var ignore = () => {
};
var roundTo = (number, steps) => Math.round(number * steps) / steps;

// src/colors.js
var BLACK = [0, 0, 0];
var WHITE = [1, 1, 1];
function readColor(hex) {
  let digits = String(hex).trim().replace(/^#/, "");
  if (/^[\da-f]{3}$/i.test(digits)) digits = digits.replace(/./g, "$&$&");
  if (!/^[\da-f]{6}$/i.test(digits)) fail("Use a hex color such as #1fb6a0.", hex);
  const number = parseInt(digits, 16);
  return [(number >> 16 & 255) / 255, (number >> 8 & 255) / 255, (number & 255) / 255];
}
var toByte = (part) => Math.round(clamp(part, 0, 1) * 255);
var hexOf = (color) => "#" + color.map((part) => ("0" + toByte(part).toString(16)).slice(-2)).join("");
var cssColor = (color, alpha) => "rgba(" + color.map(toByte).join(",") + "," + alpha.toFixed(3) + ")";
var mix = (a, b, share) => a.map((x, i) => x + (b[i] - x) * share);
var scaleColor = (color, factor) => color.map((part) => part * factor);
var LUMINANCE_SHARES = [0.2126, 0.7152, 0.0722];
var luminance = (color) => color.reduce(
  (sum, x, i) => sum + (x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)) * LUMINANCE_SHARES[i],
  0
);
function contrast(a, b) {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

// src/data/digits.js
var DIGIT_HEIGHT = 13;
var PEN = 2.7;
var INKED_HEIGHT = DIGIT_HEIGHT + PEN;
var CHECK_MARK = "✓";
var STROKES = {
  "0": [8, "M4 0C1.4 0 0 2.6 0 6.5S1.4 13 4 13 8 10.4 8 6.5 6.6 0 4 0Z"],
  "1": [4.4, "M0 2.7 4.4 0V13"],
  "2": [8, "M.3 3.3C.5 1.3 2 0 4.1 0 6.3 0 7.7 1.3 7.7 3.3 7.7 6.2 3.8 8.4.2 13H8"],
  "3": [
    8,
    "M.5 1.5C1.4.5 2.6 0 4 0 6.2 0 7.6 1.2 7.6 3 7.6 4.9 6.1 6 3.2 6 6.3 6 8 7.4 8 9.5 8 11.6 6.4 13 4 13 2.3 13 .9 12.4 0 11.3"
  ],
  "4": [8.6, "M6.2 13V0L0 9.2H8.6"],
  "5": [
    8,
    "M7.3 0H1.5L.9 6C1.8 5.2 2.9 4.9 4 4.9 6.4 4.9 8 6.5 8 8.9 8 11.4 6.3 13 3.9 13 2.3 13 1 12.4 0 11.4"
  ],
  "6": [
    8,
    "M7 1.1C6.3.4 5.4 0 4.4 0 1.5 0 0 2.8 0 7.3 0 11 1.5 13 4 13 6.4 13 8 11.3 8 8.9 8 6.5 6.4 4.9 4.2 4.9 2 4.9.4 6.3 0 8.3"
  ],
  "7": [8, "M0 0H8L2.9 13"],
  "8": [
    8,
    "M4 6C1.8 6 .5 4.8.5 3 .5 1.2 1.8 0 4 0S7.5 1.2 7.5 3 6.2 6 4 6 0 7.4 0 9.5 1.5 13 4 13 8 11.6 8 9.5 6.5 6 4 6Z"
  ],
  "9": [
    8,
    "M1 11.9C1.7 12.6 2.6 13 3.6 13 6.5 13 8 10.2 8 5.7 8 2 6.5 0 4 0 1.6 0 0 1.7 0 4.1 0 6.5 1.6 8.1 3.8 8.1 6 8.1 7.6 6.7 8 4.7"
  ],
  "+": [8.6, "M0 6.5H8.6M4.3 2.2V10.8"],
  "−": [8.6, "M0 6.5H8.6"],
  [CHECK_MARK]: [10, "M0 7.4 3.6 11.6 10 1.8"]
};

// src/digits.js
var CELL = {
  height: 0.54,
  oneDigit: 0.44,
  twoDigits: 0.7,
  lineGap: 0.045,
  lineHeight: 0.065,
  lineWidth: 0.36,
  halo: 0.075
};
var DIGIT_GAP = 1.2;
function strokesOf(text) {
  let x = PEN / 2;
  const marks = Array.from(text, (digit) => {
    const [width, path] = STROKES[digit];
    const mark = { x, path };
    x += width + PEN + DIGIT_GAP;
    return mark;
  });
  return { marks, width: x - DIGIT_GAP - PEN / 2 };
}
var isUnderlined = (text) => text === "6" || text === "9";
var widthOf = (text) => text.length > 1 ? CELL.twoDigits : CELL.oneDigit;
function roomFor(texts) {
  const x = Math.max(...texts.map(widthOf)) / 2 + CELL.halo;
  const y = CELL.height / 2 + CELL.halo;
  return [-x, x, -(y + (texts.some(isUnderlined) ? CELL.lineGap + CELL.lineHeight : 0)), y];
}
var HALF_HEIGHT = DIGIT_HEIGHT / 2;
var strokePaths = {};
function strokePath(digit, path) {
  strokePaths[digit] = strokePaths[digit] || new root.Path2D(path);
  return strokePaths[digit];
}
function drawNumber2D(ctx, text, cell, isHalo) {
  const height = CELL.height * cell;
  const k = height / INKED_HEIGHT;
  const { marks, width } = strokesOf(text);
  const squeeze = Math.min(1, widthOf(text) * cell / (width * k));
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.save();
  ctx.scale(k * squeeze, k);
  ctx.translate(-width / 2, -HALF_HEIGHT);
  ctx.lineWidth = isHalo ? PEN + 2 * CELL.halo * cell / k : PEN;
  marks.forEach(({ x: x2, path }, i) => {
    ctx.save();
    ctx.translate(x2, 0);
    ctx.stroke(strokePath(text[i], path));
    ctx.restore();
  });
  ctx.restore();
  if (!isUnderlined(text)) return;
  const x = (CELL.lineWidth - CELL.lineHeight) / 2 * cell;
  const y = height / 2 + (CELL.lineGap + CELL.lineHeight / 2) * cell;
  ctx.beginPath();
  ctx.lineWidth = (CELL.lineHeight + (isHalo ? CELL.halo * 2 : 0)) * cell;
  ctx.moveTo(-x, y);
  ctx.lineTo(x, y);
  ctx.stroke();
}

// src/data/color-blind-palette.js
var COLOR_BLIND_PALETTE = {
  plain: ["#00134b", "", "#5c688c"],
  acid: ["#2dcc8a", "M5 0 10 2.5 5 5 0 2.5Z", "#176947"],
  bludgeoning: ["#f28868", "M2 0H8V5H2Z", "#784333"],
  cold: ["#a0dfff", "M4 0H6V1.5H9V3.5H6V5H4V3.5H1V1.5H4Z", "#57798b"],
  fire: ["#fab942", "M0 5 5 0 10 5Z", "#856223"],
  force: ["#59556e", "M0 0H2V5H0ZM4 0H6V5H4ZM8 0H10V5H8Z", "#aeacb9"],
  lightning: ["#f0ee9e", "M0 3 6 0V2L10 2 4 5V3Z", "#858458"],
  necrotic: ["#000000", "M.5 0H3.5L5 1.4 6.5 0H9.5L6.7 2.5 9.5 5H6.5L5 3.6 3.5 5H.5L3.3 2.5Z", "#5d5d5d"],
  piercing: ["#002ab8", "M0 1.5H5V0L10 2.5 5 5V3.5H0Z", "#529af6"],
  poison: ["#063b29", "M0 2.5a2 2 0 1 0 4 0 2 2 0 1 0-4 0M6 2.5a2 2 0 1 0 4 0 2 2 0 1 0-4 0", "#67877c"],
  psychic: ["#8e1b5a", "M0 0H2.5V3H7.5V0H10V5H0Z", "#f275a0"],
  radiant: ["#ffffff", "M2.5 2.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0", "#909090"],
  slashing: ["#97969c", "M0 5 3 0H5.5L2.5 5ZM4.5 5 7.5 0H10L7 5Z", "#464649"],
  thunder: ["#371e2f", "M0 0H10V1.7H0ZM0 3.3H10V5H0Z", "#7f6f7a"]
};
var COLOR_BLIND_OUTLINES = {
  4: "11,1.6 13,1.6 22.4,22.4 1.6,22.4",
  6: "1.6,1.6 22.4,1.6 22.4,22.4 1.6,22.4",
  8: "6.5,1.6 17.5,1.6 22.4,12 17.5,22.4 6.5,22.4 1.6,12",
  10: "5.5,1.6 18.5,1.6 22.4,13 12,22.4 1.6,13",
  12: "12,1.6 18.6,3.6 22.4,9 22.4,15 18.6,20.4 12,22.4 5.4,20.4 1.6,15 1.6,9 5.4,3.6",
  20: "12,1.6 21.6,5.9 21.6,18.1 12,22.4 2.4,18.1 2.4,5.9",
  100: "6,3 18,3 22.4,7.4 22.4,16.6 18,21 6,21 1.6,16.6 1.6,7.4"
};
var COLOR_BLIND_LAYOUTS = {
  4: { mark: [16.6, 0.82], marked: [11.25, 7.8, 5.2], alone: [14.6, 10, 7] },
  6: { mark: [3.4, 1], marked: [14.65, 10, 16], alone: [12, 12, 16] },
  8: { mark: [3.4, 1], marked: [14.65, 10, 12], alone: [12, 12, 12] },
  10: { mark: [3.4, 0.82], marked: [12.9, 8.4, 8], alone: [10.8, 12, 8] },
  20: { mark: [5.2, 0.82], marked: [14.6, 8.4, 10.4], alone: [12, 12, 10.4] },
  other: { mark: [5, 0.82], marked: [14.6, 8.4, 12], alone: [12, 12, 12] }
};

// src/data/damage-types.js
var DAMAGE_TYPES = [
  "acid",
  "bludgeoning",
  "cold",
  "fire",
  "force",
  "lightning",
  "necrotic",
  "piercing",
  "poison",
  "psychic",
  "radiant",
  "slashing",
  "thunder"
];

// src/data/looks.js
var BUILT_IN_LOOKS = {
  jade: { body: "#22b8a2", flat: "#0c766a" },
  ruby: { body: "#d8281c", flat: "#b3231a" },
  sapphire: { body: "#2e6ae6", flat: "#2457c4" },
  amethyst: { body: "#9046e0", flat: "#7a37c4" },
  slate: { body: "#8a93a6", flat: "#59627a" },
  fire: { body: "#ff6a14", ink: "#fff6e8", glow: "#ff4a00", glowK: 0.38, flat: "#c2440a" },
  cold: { body: "#b4e2ff", frost: 0.6, flat: "#2a72ac" },
  lightning: { body: "#6f63ff", ink: "#f7f5ff", glow: "#9ec4ff", glowK: 0.3, flat: "#5a4fe0" },
  thunder: { body: "#4a6596", ink: "#eef3ff", frost: 0.15, flat: "#3d5683" },
  acid: { body: "#a6e830", ink: "#fbffe6", glow: "#8cff20", glowK: 0.14, flat: "#4b7d0d" },
  poison: { body: "#3e8f44", ink: "#f4fff0", glow: "#9a40d8", glowK: 0.2, flat: "#2f7436" },
  necrotic: { body: "#4a2468", ink: "#f1e8ff", frost: 0.45, flat: "#3e1f58" },
  radiant: { body: "#ffe07a", glow: "#fff1b0", glowK: 0.32, flat: "#8f6200" },
  force: { body: "#e23ad6", ink: "#fff0fd", glow: "#ff70f0", glowK: 0.2, flat: "#a82a9e" },
  psychic: { body: "#d985ef", ink: "#fff5ff", glow: "#ffb0f4", glowK: 0.12, flat: "#9544ae" },
  marble: { body: "#8c8890", wrap: "marble", flat: "#5f5c66" },
  galaxy: { body: "#3b2a8c", wrap: "galaxy", flat: "#35226f" },
  lava: { body: "#7a1d0a", wrap: "lava", flat: "#7a1d0a" },
  dragon: { body: "#0f6b4f", wrap: "scales", flat: "#0f5f47" },
  wood: { body: "#8a5228", wrap: "wood", flat: "#7a4722" },
  candy: { body: "#c2185b", wrap: "swirl", flat: "#b01552" },
  emerald: { body: "#0a9468", ink: "#fff0c4", facets: 1, trim: "#e3a93c", filigree: true, flat: "#0b6a4c" },
  garnet: { body: "#b3122e", ink: "#fff0c4", facets: 1, trim: "#e3a93c", filigree: true, flat: "#8f1027" },
  midnight: {
    body: "#2347b8",
    ink: "#f4f7ff",
    facets: 1,
    trim: "#c9d2dc",
    filigree: true,
    flat: "#1d3a94"
  },
  gilded: { body: "#4b5360", ink: "#fff0c4", wrap: "stone", trim: "#e3a93c", flat: "#454d59" }
};

// src/data/pattern-colors.js
var PATTERN_COLORS = {
  marble: ["#f4f1ea", "#d9d4ca", "#6d6a72"],
  galaxy: ["#0b0a24", "#2a1b6b", "#b13d9c", "#ffd9f4"],
  lava: ["#160b0a", "#3a120b", "#e2420c", "#ffd35a"],
  wood: ["#6b3d1e", "#a5683a", "#caa06a"],
  swirl: ["#c2185b", "#ff8fbf", "#fff4fa"],
  scales: ["#06231c", "#0f6b4f", "#3fd39b", "#d9ffe9"],
  stone: ["#232a33", "#3d4651", "#59636f", "#c3c9d0"],
  camo: ["#3b4a2a", "#6b7a45", "#a39a6b", "#26301d"],
  stripes: ["#b3231a", "#ffffff"],
  checks: ["#15181f", "#f2f2ee"],
  dots: ["#1f57c4", "#ffffff"]
};

// src/wraps.js
var WRAP_SIZE = 256;
function speckle(x, y, seed) {
  const n = Math.imul(x * 374761393 + y * 668265263 + seed * 1274126177 | 0, 1103515245) ^ x * 7919;
  const m = Math.imul(n ^ n >>> 13, 1274126177);
  return ((m ^ m >>> 16) >>> 0) / WORD_RANGE;
}
function softNoise(u, v, cells, seed) {
  const x = u * cells;
  const y = v * cells;
  const i = Math.floor(x);
  const j = Math.floor(y);
  const p = smooth(x - i);
  const q = smooth(y - j);
  const around = (n) => (n % cells + cells) % cells;
  const rowAt = (row) => speckle(around(i), around(row), seed) * (1 - p) + speckle(around(i + 1), around(row), seed) * p;
  return rowAt(j) * (1 - q) + rowAt(j + 1) * q;
}
var cloud = (u, v, cells, seed) => softNoise(u, v, cells, seed) * 0.53 + softNoise(u, v, cells * 2, seed + 1) * 0.27 + softNoise(u, v, cells * 4, seed + 2) * 0.13 + softNoise(u, v, cells * 8, seed + 3) * 0.07;
var fraction = (x) => x - Math.floor(x);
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
var PATTERNS = {
  marble: (u, v) => Math.pow(1 - Math.abs(Math.sin(TAU * (u + v) / 2 * 2 + 9 * cloud(u, v, 3, 5))), 5) * 0.9 + cloud(u, v, 4, 11) * 0.25,
  galaxy: (u, v) => {
    const isStar = speckle(Math.floor(u * 86), Math.floor(v * 86), 3) > 0.988;
    return isStar ? 1 : Math.pow(cloud(u, v, 3, 21), 1.7) * 1.25;
  },
  lava: (u, v) => Math.pow(1 - Math.abs(2 * cloud(u, v, 4, 31) - 1), 7),
  wood: (u, v) => 0.7 * fraction(v * 7 + 1.6 * cloud(u, v, 2, 41)) + 0.3 * softNoise(u, v, 48, 44),
  swirl: (u, v) => 0.5 + 0.5 * Math.sin(TAU * (2 * u + v) + 11 * cloud(u, v, 2, 51)),
  scales: scalesAt,
  stone: (u, v) => clamp((cloud(u, v, 5, 71) - 0.5) * 1.7 + 0.38, 0, 1) * 0.72 + 0.5 * Math.pow(1 - Math.abs(2 * cloud(u, v, 3, 77) - 1), 30),
  camo: (u, v) => smooth(clamp((cloud(u, v, 4, 61) - 0.28) / (0.72 - 0.28), 0, 1)),
  stripes: (u, v) => fraction((u + v) * 4),
  checks: (u, v) => (Math.floor(u * 6) + Math.floor(v * 6)) % 2 ? 0.75 : 0.25,
  dots: (u, v) => Math.hypot(fraction(u * 5) - 0.5, fraction(v * 5) - 0.5) < 0.27 ? 0.75 : 0.25
};
var HARD_PATTERNS = ["camo", "stripes", "checks", "dots"];
var PATTERN_NAMES = Object.keys(PATTERNS);
var isPattern = (wrap) => typeof wrap === "string" && has(PATTERNS, wrap);
var isImage = (wrap) => !!wrap && typeof wrap === "object" && (wrap.naturalWidth || wrap.width) > 0;
var wraps = () => PATTERN_NAMES.map((name) => ({ name, colors: PATTERN_COLORS[name].slice() }));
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
var pictures = /* @__PURE__ */ Object.create(null);
function forgetWraps(name) {
  if (name === void 0) pictures = /* @__PURE__ */ Object.create(null);
  else delete pictures[name];
}
function loadWrap(picture, name, look) {
  const image = new root.Image();
  image.crossOrigin = "anonymous";
  image.onload = () => {
    if (pictures[name] !== picture) return;
    picture.ready = drawCover(picture.canvas.getContext("2d"), image);
    if (!picture.ready) return;
    doc.querySelectorAll(".kdice-skin").forEach((canvas) => {
      if (canvas.dataset.look === name) drawWrap2D(canvas, name, look);
    });
  };
  image.src = look.wrap;
}
function wrapPicture(name, look) {
  if (!look || !look.wrap || !doc) return null;
  let picture = pictures[name];
  if (!picture) {
    picture = { ready: false, canvas: squareCanvas(WRAP_SIZE), scale: 1 / (look.wrapSize || 1) };
    pictures[name] = picture;
    const ctx = picture.canvas.getContext("2d");
    if (isPattern(look.wrap)) {
      drawPattern(ctx, look.wrap, look.colors);
      picture.ready = true;
    } else if (isImage(look.wrap)) picture.ready = drawCover(ctx, look.wrap);
    else loadWrap(picture, name, look);
  }
  return picture.ready ? picture : null;
}
function drawWrap2D(canvas, name, look) {
  const picture = wrapPicture(name, look);
  const ctx = picture && canvas.getContext("2d");
  if (!picture) return;
  const size = canvas.width;
  const k = size / 24;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, size, size);
  ctx.beginPath();
  canvas.dataset.hull.split(" ").forEach((point) => {
    const [x, y] = point.split(",");
    ctx.lineTo(x * k, y * k);
  });
  ctx.clip();
  const tile = size * 0.95 / picture.scale;
  for (let x = 0; x < size; x += tile) {
    for (let y = 0; y < size; y += tile) ctx.drawImage(picture.canvas, x, y, tile, tile);
  }
}

// src/looks.js
var LOOKS = Object.assign({}, BUILT_IN_LOOKS);
var COLOR_BLIND_NAMES = Object.keys(COLOR_BLIND_PALETTE);
var HALO = 0.88;
var LIT = 0.86;
var READABLE = 4.6;
var COLOR_FIELDS = ["body", "ink", "flat", "glow", "trim"];
var SHARE_FIELDS = ["glowK", "frost", "trimWidth", "facets"];
var LOOK_FIELDS = [
  "body",
  "flat",
  "ink",
  "glow",
  "glowK",
  "frost",
  "wrap",
  "colors",
  "wrapSize",
  "trim",
  "trimWidth",
  "filigree",
  "facets"
];
var version = 0;
var tints = /* @__PURE__ */ Object.create(null);
var colorBlindTints = /* @__PURE__ */ new Map();
var looksVersion = () => version;
function forgetTints() {
  tints = /* @__PURE__ */ Object.create(null);
  version += 1;
}
function colorBlindTint(type) {
  const name = DAMAGE_TYPES.includes(type) ? type : "plain";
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
function tintOf(name) {
  if (tints[name]) return tints[name];
  const look = LOOKS[name];
  const body = readColor(look.body);
  let ink = readColor(look.ink || "#ffffff");
  const isLight = luminance(ink) > 0.18;
  const halo = isLight ? scaleColor(body, 0.1) : mix(body, WHITE, 0.85);
  const behind = mix(isLight ? WHITE : BLACK, halo, HALO);
  if (contrast(scaleColor(ink, LIT), behind) < READABLE) ink = isLight ? WHITE : BLACK;
  const readable = (color) => {
    let c = color.map((part) => clamp(part, 0, 1));
    for (let i = 0; i < 200 && contrast(ink, c) < READABLE; i++) {
      c = isLight ? scaleColor(c, 0.97) : mix(c, WHITE, 0.04);
    }
    return c;
  };
  tints[name] = {
    name,
    body,
    ink,
    glow: look.glow ? scaleColor(readColor(look.glow), look.glowK === void 0 ? 0.2 : look.glowK) : BLACK,
    frost: look.frost || 0,
    halo,
    flat: readColor(look.flat || look.body),
    readable,
    facets: look.facets || 0,
    trim: look.trim ? readColor(look.trim) : null,
    trimWidth: look.trimWidth === void 0 ? 0.05 : look.trimWidth * 0.5,
    filigree: !!look.trim && !!look.filigree
  };
  return tints[name];
}
var lookFor = (type, fallback) => type && has(LOOKS, type) ? type : fallback;
var metalColor = (color, light) => mix(scaleColor(color, 0.5), mix(color, WHITE, 0.35), light);
function replaceLooks(looks2) {
  for (const name of Object.keys(LOOKS)) delete LOOKS[name];
  Object.assign(LOOKS, looks2 || BUILT_IN_LOOKS);
  forgetWraps();
  forgetTints();
}
function checkWrap(look) {
  const { wrap, colors, wrapSize } = look;
  const isAddress = typeof wrap === "string" && /[./:]/.test(wrap);
  if (wrap !== void 0 && !isPattern(wrap) && !isImage(wrap) && !isAddress) {
    fail(
      "A “wrap” is " + PATTERN_NAMES.join(", ") + ", the address of a picture, or a loaded image or canvas.",
      look
    );
  }
  if (colors !== void 0) {
    if (!Array.isArray(colors) || colors.length < 2 || colors.length > 8) {
      fail("“colors” must be a list of two to eight colors.", look);
    }
    colors.forEach(readColor);
  }
  if (wrapSize !== void 0 && !within(0.25, 4)(wrapSize)) {
    fail("“wrapSize” must be a number from 0.25 to 4.", look);
  }
}
function checkLook(name, look) {
  if (!/^[a-z][\w-]*$/i.test(name)) fail("Name a look with letters, digits and hyphens.", name);
  if (!look || !look.body) fail("The look “" + name + "” needs a body color.", look);
  for (const field of COLOR_FIELDS) if (look[field] !== void 0) readColor(look[field]);
  for (const field of Object.keys(look)) {
    if (!LOOK_FIELDS.includes(field)) {
      fail("A look has no “" + field + "”. It takes " + LOOK_FIELDS.join(", ") + ".", look);
    }
  }
  checkWrap(look);
  if (look.filigree !== void 0 && !isFlag(look.filigree)) fail("“filigree” must be true or false.", look);
  for (const field of SHARE_FIELDS) {
    if (look[field] !== void 0 && !within(0, 1)(look[field])) {
      fail("“" + field + "” must be a number from 0 to 1.", look);
    }
  }
}
function addLooks(looks2) {
  if (typeof looks2 !== "object" || !looks2) fail("“looks” must be an object of looks.", looks2);
  for (const name of Object.keys(looks2)) checkLook(name, looks2[name]);
  for (const name of Object.keys(looks2)) {
    LOOKS[name] = Object.assign({}, looks2[name]);
    forgetWraps(name);
  }
  forgetTints();
}

// src/data/die-traits.js
var DIE_TRAITS = {
  4: { scale: 1.5, rounding: 0.22, fit: 0.95, inertia: 0.133, glide: 0.5 },
  6: { scale: 0.94, rounding: 0.17, fit: 1.21, inertia: 0.222, glide: 0.58 },
  8: { scale: 1.04, rounding: 0.21, fit: 1.16, inertia: 0.2, glide: 0.53 },
  10: { scale: 1, rounding: 0.17, fit: 1.19, inertia: 0.25, glide: 0.63 },
  12: { scale: 1, rounding: 0.15, fit: 1.1, inertia: 0.31, glide: 0.7 },
  20: { scale: 1, rounding: 0.15, fit: 1.11, inertia: 0.32, glide: 0.73 },
  prism: { scale: 1.04, rounding: 0.15, fit: 1.17, inertia: 0.24, glide: 0.55 }
};

// src/data/limits.js
var SIDES = [4, 6, 8, 10, 12, 20, 100];
var FATE = "F";
var MAX_DICE = 1e3;
var MAX_SIDES = 1e3;
var MAX_TERMS = 40;
var MAX_NUMBER = 1e6;
var MAX_LENGTH = 2e3;
var MAX_ROLLS = 12;
var MAX_EXTRA = 100;
var MAX_ANIMATED = 50;
var MAX_SINGLE = 20;
var MAX_IN_TEXT = 100;

// src/data/solids.js
var GOLDEN = (1 + Math.sqrt(5)) / 2;
var INVERSE = 1 / GOLDEN;
var REGULAR_SOLIDS = {
  4: {
    corners: [
      [1, 1, 1],
      [-1, -1, 1],
      [-1, 1, -1],
      [1, -1, -1]
    ],
    faces: [
      [1, 0, 2],
      [0, 1, 3],
      [0, 3, 2],
      [1, 2, 3]
    ]
  },
  6: {
    corners: [
      [-1, -1, -1],
      [1, -1, -1],
      [-1, 1, -1],
      [1, 1, -1],
      [-1, -1, 1],
      [1, -1, 1],
      [-1, 1, 1],
      [1, 1, 1]
    ],
    faces: [
      [0, 2, 3, 1],
      [4, 5, 7, 6],
      [0, 1, 5, 4],
      [2, 6, 7, 3],
      [0, 4, 6, 2],
      [1, 3, 7, 5]
    ]
  },
  8: {
    corners: [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
      [0, 0, 1],
      [0, 0, -1]
    ],
    faces: [
      [0, 2, 4],
      [0, 4, 3],
      [0, 3, 5],
      [0, 5, 2],
      [1, 3, 4],
      [1, 4, 2],
      [1, 2, 5],
      [1, 5, 3]
    ]
  },
  12: {
    corners: [
      [0, INVERSE, GOLDEN],
      [0, INVERSE, -GOLDEN],
      [0, -INVERSE, GOLDEN],
      [0, -INVERSE, -GOLDEN],
      [GOLDEN, 0, INVERSE],
      [GOLDEN, 0, -INVERSE],
      [-GOLDEN, 0, INVERSE],
      [-GOLDEN, 0, -INVERSE],
      [INVERSE, GOLDEN, 0],
      [INVERSE, -GOLDEN, 0],
      [-INVERSE, GOLDEN, 0],
      [-INVERSE, -GOLDEN, 0],
      [1, 1, 1],
      [1, 1, -1],
      [1, -1, 1],
      [1, -1, -1],
      [-1, 1, 1],
      [-1, 1, -1],
      [-1, -1, 1],
      [-1, -1, -1]
    ],
    faces: [
      [2, 14, 4, 12, 0],
      [15, 9, 11, 19, 3],
      [16, 10, 17, 7, 6],
      [6, 7, 19, 11, 18],
      [6, 18, 2, 0, 16],
      [18, 11, 9, 14, 2],
      [1, 17, 10, 8, 13],
      [1, 13, 5, 15, 3],
      [13, 8, 12, 4, 5],
      [5, 4, 14, 9, 15],
      [0, 12, 8, 10, 16],
      [3, 19, 7, 17, 1]
    ]
  },
  20: {
    corners: [
      [-1, GOLDEN, 0],
      [1, GOLDEN, 0],
      [-1, -GOLDEN, 0],
      [1, -GOLDEN, 0],
      [0, -1, GOLDEN],
      [0, 1, GOLDEN],
      [0, -1, -GOLDEN],
      [0, 1, -GOLDEN],
      [GOLDEN, 0, -1],
      [GOLDEN, 0, 1],
      [-GOLDEN, 0, -1],
      [-GOLDEN, 0, 1]
    ],
    faces: [
      [0, 11, 5],
      [0, 5, 1],
      [0, 1, 7],
      [0, 7, 10],
      [0, 10, 11],
      [1, 5, 9],
      [5, 11, 4],
      [11, 10, 2],
      [10, 7, 6],
      [7, 1, 8],
      [3, 9, 4],
      [3, 4, 2],
      [3, 2, 6],
      [3, 6, 8],
      [3, 8, 9],
      [4, 9, 5],
      [2, 4, 11],
      [6, 2, 10],
      [8, 6, 7],
      [9, 8, 1]
    ]
  }
};

// src/prism.js
var PRISM_ENDS = { d7: [6, 7], d7b: [1, 2], d7c: [3, 4], d7d: [5, 6] };
var endValue = (kind, end) => PRISM_ENDS[kind][end];
var PRISM_EDGES = [0, 1, 2, 3, 4];
var isPrism = (kind) => !!PRISM_ENDS[kind];
var isOnEnd = (kind, value) => PRISM_ENDS[kind].includes(value);
var edgeValue = (kind, edge) => [1, 2, 3, 4, 5, 6, 7].filter((n) => !isOnEnd(kind, n))[edge];
var prismFor = (value, onEnd) => Object.keys(PRISM_ENDS).find((kind) => isOnEnd(kind, value) === onEnd);
function prismShape() {
  const half = 0.64;
  const corners = [];
  for (const z of [half, -half]) {
    for (let k = 0; k < 5; k++) corners.push([Math.sin(k * TAU / 5), Math.cos(k * TAU / 5), z]);
  }
  const faces = [
    [0, 1, 2, 3, 4],
    [5, 6, 7, 8, 9]
  ];
  for (let k = 0; k < 5; k++) {
    const next = (k + 1) % 5;
    faces.push([k, next, 5 + next, 5 + k]);
  }
  return { corners, faces };
}

// src/vectors.js
var UP = [0, 0, 1];
var NO_TURN = [1, 0, 0, 0];
var add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
var subtract = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
var scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
var dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
var cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0]
];
var length = (a) => Math.sqrt(dot(a, a));
var unit = (a) => scale(a, 1 / (length(a) || 1));
var middle = (a, b) => scale(add(a, b), 0.5);
var centerOf = (points) => scale(points.reduce(add, [0, 0, 0]), 1 / points.length);
function arc(a, b, t) {
  const angle = Math.acos(clamp(dot(a, b), -1, 1));
  if (angle < 1e-6) return a.slice();
  const s = Math.sin(angle);
  return unit(add(scale(a, Math.sin((1 - t) * angle) / s), scale(b, Math.sin(t * angle) / s)));
}
function turnAbout(axis, angle) {
  const s = Math.sin(angle / 2);
  const u = unit(axis);
  return [Math.cos(angle / 2), u[0] * s, u[1] * s, u[2] * s];
}
var joinTurns = (a, b) => [
  a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
  a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
  a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
  a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]
];
var turnBack = (q) => [q[0], -q[1], -q[2], -q[3]];
function cleanTurn(q) {
  const size = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return q.map((x) => x / size);
}
function rotate(q, v) {
  const u = [q[1], q[2], q[3]];
  const t = scale(cross(u, v), 2);
  return add(add(v, scale(t, q[0])), cross(u, t));
}
function turnBetween(a, b, t) {
  let to = b;
  let cosine = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  if (cosine < 0) {
    to = b.map((x) => -x);
    cosine = -cosine;
  }
  if (cosine > 0.9995) return cleanTurn(a.map((x, i) => x + t * (to[i] - x)));
  const angle = Math.acos(cosine);
  const s = Math.sin(angle);
  const p = Math.sin((1 - t) * angle) / s;
  const q = Math.sin(t * angle) / s;
  return cleanTurn(a.map((x, i) => x * p + to[i] * q));
}
function turnOnto(u, v) {
  const cosine = dot(u, v);
  if (cosine < -0.99999) return turnAbout(cross(u, Math.abs(u[0]) > 0.9 ? [0, 1, 0] : [1, 0, 0]), Math.PI);
  return cleanTurn([1 + cosine].concat(cross(u, v)));
}
function matrixOf(turn2) {
  const [w, x, y, z] = turn2;
  return [
    1 - 2 * (y * y + z * z),
    2 * (x * y + w * z),
    2 * (x * z - w * y),
    2 * (x * y - w * z),
    1 - 2 * (x * x + z * z),
    2 * (y * z + w * x),
    2 * (x * z + w * y),
    2 * (y * z - w * x),
    1 - 2 * (x * x + y * y)
  ];
}
function outlineOf(points) {
  const half = (list) => {
    const out = [];
    const bendsBack = (p) => {
      const a = out[out.length - 2];
      const b = out[out.length - 1];
      return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) <= 0;
    };
    for (const p of list) {
      while (out.length > 1 && bendsBack(p)) out.pop();
      out.push(p);
    }
    return out.slice(0, -1);
  };
  const sorted = points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return half(sorted).concat(half(sorted.reverse()));
}
var flatLength = (p) => Math.hypot(p[0], p[1]);
var meanAlong = (points, axis) => sumBy(points, (p) => p[axis]) / points.length;

// src/labels.js
var TRIES = 80;
var heightShare = (shape) => shape === 4 ? 0.62 : shape === 6 ? 0.5 : 0.56;
var slideAt = (slide, i) => slide * (i / (TRIES / 2) - 1);
function sidesOf(outline) {
  const x = meanAlong(outline, 0);
  const y = meanAlong(outline, 1);
  return outline.map((from, i) => {
    const to = outline[(i + 1) % outline.length];
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const size = Math.hypot(dx, dy);
    const inward = -dy * (x - from[0]) + dx * (y - from[1]) < 0 ? -1 : 1;
    return { x: -dy / size * inward, y: dx / size * inward, from };
  });
}
function cellSizes(outline, room, margin) {
  const [left, right, bottom, top] = room;
  const corners = [
    [left, bottom],
    [right, bottom],
    [right, top],
    [left, top]
  ];
  const sides = sidesOf(outline);
  return (t) => {
    let size = Infinity;
    for (const side of sides) {
      const free = -side.x * side.from[0] + side.y * (t - side.from[1]) - margin;
      for (const corner of corners) {
        const reach = side.x * corner[0] + side.y * corner[1];
        if (reach < 0) size = Math.min(size, free / -reach);
        else if (free < 0) size = -1;
      }
    }
    return size;
  };
}
function bestPlace(sizeAt, slide) {
  let best = { size: -1, t: 0 };
  for (let i = 0; i <= TRIES; i++) {
    const t = slideAt(slide, i);
    const size = sizeAt(t);
    if (size > best.size + 1e-12) best = { size, t };
  }
  return best;
}
function calmPlace(sizeAt, slide, size, fallback) {
  const free = [];
  for (let i = 0; i <= TRIES; i++) {
    const t = slideAt(slide, i);
    if (sizeAt(t) >= size) free.push(t);
  }
  if (!free.length) return fallback;
  const first = free[0];
  const last = free[free.length - 1];
  return first <= 0 && last >= 0 ? 0 : (first + last) / 2;
}
function distanceToSides(points, center) {
  const distances = points.map((point, i) => {
    const side = unit(subtract(points[(i + 1) % points.length], point));
    const away = subtract(center, point);
    return length(subtract(away, scale(side, dot(away, side))));
  });
  return Math.min(...distances);
}
function labelsOf(solid, face, room) {
  const { kind, shape, corners } = solid;
  const { ring, center, normal } = face;
  const points = ring.map((i) => corners[i]);
  const inner = distanceToSides(points, center);
  const largest = heightShare(shape) * 2 * inner / CELL.height;
  const place = (text, outline, near, toward, slide) => {
    const up = unit(subtract(toward, scale(normal, dot(toward, normal))));
    const right = cross(up, normal);
    const flat = outline.map((point) => {
      const way = subtract(point, near);
      return [dot(way, right), dot(way, up)];
    });
    const sizeAt = cellSizes(flat, room, 0.035 * inner);
    const best = bestPlace(sizeAt, slide);
    const size = Math.min(best.size, largest);
    const t = size < best.size ? calmPlace(sizeAt, slide, size, best.t) : best.t;
    return { text, center: add(near, scale(up, t)), up, right, size };
  };
  if (shape === 4) {
    return ring.map((corner, k) => {
      const own = corners[corner];
      const way = subtract(own, center);
      const before = corners[ring[(k + 2) % 3]];
      const after = corners[ring[(k + 1) % 3]];
      const outline = [center, middle(before, own), own, middle(own, after)];
      return place(String(corner + 1), outline, add(center, scale(way, 0.5)), way, length(way) * 0.3);
    });
  }
  if (shape === "prism" && ring.length === 4) {
    const edges = [...new Set(ring.map((i) => i % 5))];
    return edges.map((edge, k) => {
      const other = edges[1 - k];
      const near = corners[edge];
      const far = corners[edge + 5];
      const middleOfEdge = middle(near, far);
      const way = subtract(middleOfEdge, center);
      const outline = [near, far, middle(far, corners[other + 5]), middle(near, corners[other])];
      return place(
        String(edgeValue(kind, edge)),
        outline,
        middle(center, middleOfEdge),
        way,
        length(way) * 0.2
      );
    });
  }
  let head = points[0];
  if (shape === 6) head = middle(points[0], points[1]);
  if (shape === 10) head = points.find((point) => Math.abs(point[2]) > 0.9);
  return [place(face.text, points, center, subtract(head, center), inner * 0.6)];
}

// src/solids.js
function tenSided() {
  const cosine = Math.cos(Math.PI / 5);
  const height = 0.105573;
  const pole = height * (1 + cosine) / (1 - cosine);
  const corners = [];
  for (let k = 0; k < 10; k++) {
    const angle = k % 5 * 2 * Math.PI / 5 + (k < 5 ? 0 : Math.PI / 5);
    corners.push([Math.cos(angle), Math.sin(angle), k < 5 ? height : -height]);
  }
  corners.push([0, 0, pole], [0, 0, -pole]);
  const faces = [];
  for (let i = 0; i < 5; i++) {
    const next = (i + 1) % 5;
    faces.push([10, i, 5 + i, next], [11, 5 + i, next, 5 + next]);
  }
  return { corners, faces };
}
var SHAPES = Object.assign({}, REGULAR_SOLIDS, { 10: tenSided(), prism: prismShape() });
var borrowed = {};
function nearestShape(sides) {
  if (sides === FATE || sides < 6 && sides !== 5) return 6;
  if (sides === 5) return 10;
  return [6, 8, 10, 12, 20].find((n) => n >= sides);
}
function borrowedValue(sides, face) {
  if (sides === FATE) return Math.ceil(face / 2) - 2;
  if (sides === 1) return 1;
  if (sides < 4) return Math.ceil(face * sides / 6);
  if (sides === 5) return (face - 1) % 5 + 1;
  return face <= sides ? face : null;
}
function borrowedText(sides, value) {
  if (value === null) return "";
  if (sides !== FATE) return String(value);
  return value ? value < 0 ? "−" : "+" : "";
}
function oddKind(sides) {
  if (sides === 7) return "d7";
  const kind = "d" + sides;
  borrowed[kind] = borrowed[kind] || { sides, shape: nearestShape(sides) };
  return kind;
}
var isBorrowed = (kind) => !!borrowed[kind];
function shapeOf(kind) {
  if (kind === "t") return 10;
  if (borrowed[kind]) return borrowed[kind].shape;
  return isPrism(kind) ? "prism" : kind;
}
var traitsOf = (kind) => DIE_TRAITS[shapeOf(kind)];
function bulkOf(kind) {
  const { scale: drawn, fit } = traitsOf(kind);
  return drawn * fit;
}
function sidesOf2(kind) {
  if (kind === "t") return 100;
  if (isPrism(kind)) return 7;
  return borrowed[kind] ? borrowed[kind].sides : kind;
}
function solidsFor(sides, value) {
  const digit = (n) => [10, n || 10];
  if (sides === 100) return [["t", Math.floor(value / 10) % 10 * 10], digit(value % 10)];
  if (SIDES.includes(sides)) return [[sides, value]];
  if (sides === FATE || sides <= 20) return [[oddKind(sides), value]];
  if (sides < 100) return [["t", Math.floor(value / 10) * 10], digit(value % 10)];
  return [Math.floor(value / 100) % 10, Math.floor(value / 10) % 10, value % 10].map(digit);
}
function faceOf(ring, corners) {
  const own = ring.slice();
  const center = centerOf(own.map((i) => corners[i]));
  const [a, b, c] = own.map((i) => corners[i]);
  let normal = unit(cross(subtract(b, a), subtract(c, a)));
  if (dot(normal, center) < 0) {
    own.reverse();
    normal = scale(normal, -1);
  }
  return { ring: own, normal, distance: dot(normal, corners[own[0]]), center };
}
function numberSix(faces) {
  for (const face of faces) {
    const [x, y, z] = face.normal;
    if (z < -0.5) face.value = 1;
    else if (x > 0.5) face.value = 2;
    else if (y < -0.5) face.value = 3;
    else if (y > 0.5) face.value = 4;
    else face.value = x < -0.5 ? 5 : 6;
  }
}
function numberPairs(faces, upper, numberAt, sum) {
  const opposite = (face) => faces.reduce(
    (best, other) => dot(face.normal, other.normal) < dot(face.normal, best.normal) ? other : best,
    face
  );
  upper.forEach((face, k) => {
    face.value = numberAt(k);
    opposite(face).value = sum - numberAt(k);
  });
}
function numberTen(faces) {
  const angle = (face) => Math.atan2(face.center[1], face.center[0]);
  const upper = faces.filter((face) => face.normal[2] > 0).sort((a, b) => angle(a) - angle(b));
  numberPairs(faces, upper, (k) => 2 * k, 9);
}
function numberRows(faces) {
  const axis = unit([0.13, 0.31, 0.94]);
  const side = unit(cross(axis, [1, 0, 0]));
  const front = cross(axis, side);
  const angle = (face) => Math.atan2(dot(face.normal, front), dot(face.normal, side));
  const row = (face) => Math.round(dot(face.normal, axis) * 4);
  const upper = faces.filter((face) => dot(face.normal, axis) > 0).sort((a, b) => row(b) - row(a) || angle(a) - angle(b));
  numberPairs(faces, upper, (k) => k + 1, faces.length + 1);
}
function numberFaces({ kind, shape, faces }) {
  if (shape === "prism") {
    faces.forEach((face, i) => {
      face.value = i < 2 ? endValue(kind, i) : 0;
    });
  } else if (shape === 12) {
    faces.forEach((face, i) => {
      face.value = i + 1;
    });
  } else if (shape === 6) numberSix(faces);
  else if (shape === 10) numberTen(faces);
  else if (shape !== 4) numberRows(faces);
}
function writeFaces({ kind, shape, faces }) {
  if (shape === 4) return;
  for (const face of faces) {
    if (borrowed[kind]) {
      const { sides } = borrowed[kind];
      face.shows = borrowedValue(sides, shape === 10 && !face.value ? 10 : face.value);
      face.text = borrowedText(sides, face.shows);
    } else if (kind === "t") face.text = face.value ? String(face.value * 10) : "00";
    else face.text = String(face.value);
  }
}
var solids = {};
function solidOf(kind) {
  if (solids[kind]) return solids[kind];
  const shape = shapeOf(kind);
  const raw = SHAPES[shape];
  const reach = Math.max(...raw.corners.map(length));
  const corners = raw.corners.map((corner) => scale(corner, 1 / reach));
  const faces = raw.faces.map((ring) => faceOf(ring, corners));
  const solid = { kind, shape, corners, faces, innerRadius: Math.min(...faces.map((face) => face.distance)) };
  solids[kind] = solid;
  numberFaces(solid);
  writeFaces(solid);
  const room = roomFor(shape === 4 ? ["1"] : faces.map((face) => face.text));
  for (const face of faces) face.labels = labelsOf(solid, face, room);
  return solid;
}
function topText(kind, value) {
  if (value === null || value === void 0) return "";
  if (kind === "d" + FATE) return value ? value < 0 ? "−" : "+" : "0";
  if (kind === "t" && !value) return "00";
  return kind === 10 && value === 10 ? "0" : String(value);
}

// src/mesh.js
var DETAILS = { fine: [5, 3], coarse: [2, 1], icon: [1, 1] };
var meshes = {};
var MeshBuilder = class {
  constructor(core, radius) {
    this.core = core;
    this.radius = radius;
    this.points = [];
    this.normals = [];
    this.polygons = [];
  }
  // Adds a point over a corner and returns its number.
  point(corner, normal) {
    this.points.push(add(this.core[corner], scale(normal, this.radius)));
    this.normals.push(normal);
    return this.points.length - 1;
  }
  // Adds a polygon and turns it so that it faces outward. One without a surface is left out.
  polygon(ids, isFlat) {
    const sum = ids.map((id) => this.normals[id]).reduce(add, [0, 0, 0]);
    let surface = [0, 0, 0];
    ids.forEach((id, i) => {
      surface = add(surface, cross(this.points[id], this.points[ids[(i + 1) % ids.length]]));
    });
    if (length(surface) < 1e-12) return;
    const outward = dot(surface, sum) < 0 ? ids.slice().reverse() : ids;
    this.polygons.push({ ids: outward, normal: unit(sum), flat: !!isFlat });
  }
};
function addFaces(builder, solid) {
  for (const face of solid.faces) {
    builder.polygon(
      face.ring.map((corner) => builder.point(corner, face.normal)),
      true
    );
  }
}
function edgeOwners(solid) {
  const owners = {};
  solid.faces.forEach((face, i) => {
    face.ring.forEach((corner, k) => {
      owners[corner + ">" + face.ring[(k + 1) % face.ring.length]] = i;
    });
  });
  return owners;
}
function addEdges(builder, solid, owners, steps) {
  for (const { ring, normal } of solid.faces) {
    ring.forEach((from, k) => {
      const to = ring[(k + 1) % ring.length];
      if (from > to) return;
      const other = solid.faces[owners[to + ">" + from]].normal;
      let before = null;
      for (let i = 0; i <= steps; i++) {
        const way = arc(normal, other, i / steps);
        const row = [builder.point(from, way), builder.point(to, way)];
        if (before) builder.polygon([before[0], before[1], row[1], row[0]]);
        before = row;
      }
    });
  }
}
function normalsAround(solid, owners, corner) {
  const first = solid.faces.findIndex((face) => face.ring.includes(corner));
  const around = [];
  let at = first;
  do {
    const { ring, normal } = solid.faces[at];
    around.push(normal);
    at = owners[corner + ">" + ring[(ring.indexOf(corner) - 1 + ring.length) % ring.length]];
  } while (at !== first);
  return around;
}
function addCorners(builder, solid, owners, steps, rings) {
  solid.corners.forEach((_, corner) => {
    const around = normalsAround(solid, owners, corner);
    const rim = [];
    around.forEach((normal, i) => {
      for (let k = 0; k < steps; k++) rim.push(arc(normal, around[(i + 1) % around.length], k / steps));
    });
    const mean = unit(rim.reduce(add, [0, 0, 0]));
    const tip = builder.point(corner, mean);
    let inner = null;
    for (let r = 1; r <= rings; r++) {
      const ring = rim.map((way) => builder.point(corner, arc(mean, way, r / rings)));
      ring.forEach((id, i) => {
        const next = (i + 1) % ring.length;
        builder.polygon(inner ? [inner[i], id, ring[next], inner[next]] : [tip, id, ring[next]]);
      });
      inner = ring;
    }
  });
}
function meshOf(kind, detail) {
  const key = kind + detail;
  if (meshes[key]) return meshes[key];
  const solid = solidOf(kind);
  const [steps, rings] = DETAILS[detail];
  const radius = traitsOf(kind).rounding * solid.innerRadius;
  const shrink = 1 - radius / solid.innerRadius;
  const builder = new MeshBuilder(
    solid.corners.map((corner) => scale(corner, shrink)),
    radius
  );
  const owners = edgeOwners(solid);
  addFaces(builder, solid);
  addEdges(builder, solid, owners, steps);
  addCorners(builder, solid, owners, steps, rings);
  const faces = solid.faces.map(({ normal, labels }) => ({
    normal,
    labels: labels.map(
      (label) => Object.assign({}, label, {
        center: add(scale(label.center, shrink), scale(normal, radius)),
        size: label.size * shrink
      })
    )
  }));
  meshes[key] = { points: builder.points, normals: builder.normals, polygons: builder.polygons, faces };
  return meshes[key];
}

// src/poses.js
var poses = {};
var uprightTurn = (turn2, up) => joinTurns(turnAbout(UP, Math.atan2(up[0], up[1])), turn2);
function turnToTop(solid, value) {
  const { kind, shape, corners, faces } = solid;
  if (shape === "prism" && !isOnEnd(kind, value)) {
    const edge = corners[PRISM_EDGES.find((k) => edgeValue(kind, k) === value)];
    const turn3 = turnOnto(unit([edge[0], edge[1], 0]), UP);
    const along = rotate(turn3, UP);
    return { turn: turn3, up: [-along[1], along[0], 0] };
  }
  if (shape === 4) {
    const turn3 = turnOnto(corners[value - 1], UP);
    const face2 = faces.find(({ ring }) => ring.includes(value - 1));
    return { turn: turn3, up: scale(rotate(turn3, face2.center), -1) };
  }
  let digit = value;
  if (kind === "t") digit = value / 10;
  else if (shape === 10) digit = value % 10;
  const face = faces.find((side) => isBorrowed(kind) ? side.shows === value : side.value === digit);
  const turn2 = turnOnto(face.normal, UP);
  return { turn: turn2, up: rotate(turn2, face.labels[0].up) };
}
function restingPose(kind, value) {
  const key = kind + ":" + value;
  if (!poses[key]) {
    const { turn: turn2, up } = turnToTop(solidOf(kind), value);
    poses[key] = cleanTurn(uprightTurn(turn2, up));
  }
  return poses[key];
}
var highest = (items, heightOf) => items.reduce((best, item) => heightOf(item) > heightOf(best) ? item : best);
function readTop(kind, turn2) {
  const { shape, corners, faces } = solidOf(kind);
  const height = (point) => rotate(turn2, point)[2];
  if (isPrism(kind)) {
    const down = faces.indexOf(highest(faces, (face) => -height(face.normal)));
    if (down < 2) return faces[1 - down].value;
    return edgeValue(
      kind,
      highest(PRISM_EDGES, (k) => height(add(corners[k], corners[k + 5])))
    );
  }
  if (shape === 4) return corners.indexOf(highest(corners, height)) + 1;
  const top = highest(faces, (face) => height(face.normal));
  if (isBorrowed(kind)) return top.shows;
  if (kind === "t") return top.value * 10;
  return shape === 10 && !top.value ? 10 : top.value;
}
function relabel(kind, value, turn2) {
  const { corners } = solidOf(kind);
  const pose = restingPose(kind, value);
  const lying = corners.map((corner) => rotate(turn2, corner));
  const wanted = corners.map((corner) => rotate(pose, corner));
  const mark = wanted.reduce((far, point) => flatLength(point) > flatLength(far) + 1e-6 ? point : far);
  let best = null;
  for (const corner of lying) {
    if (Math.abs(corner[2] - mark[2]) > 0.03) continue;
    if (Math.abs(flatLength(corner) - flatLength(mark)) > 0.03) continue;
    let angle = Math.atan2(corner[1], corner[0]) - Math.atan2(mark[1], mark[0]);
    angle = Math.atan2(Math.sin(angle), Math.cos(angle));
    if (best !== null && Math.abs(angle) >= Math.abs(best)) continue;
    const about = turnAbout(UP, angle);
    const fits = wanted.every((point) => {
      const moved = rotate(about, point);
      return lying.some((other) => length(subtract(other, moved)) < 0.06);
    });
    if (fits) best = angle;
  }
  if (best === null) return null;
  return cleanTurn(joinTurns(turnBack(turn2), joinTurns(turnAbout(UP, best), pose)));
}

// src/table.js
var table = { dice: [], vases: [], sounds: [], obstacles: null, clock: 0, pace: 1 };
function clearTable() {
  table.vases = [];
  table.sounds = [];
  table.obstacles = null;
}

// src/view.js
var LIGHT = unit([-0.45, 0.6, 0.75]);
var TILT = turnAbout([1, 0, 0], -0.245);
var LEAN = 0.2426;
var PERSPECTIVE = 3.2;
var DEPTH = 4e3;
var FAR_INK = 0.15;
var FAR_INK_2D = 0.1;
var OTHER_INK = 0.3;
var EYE_HEIGHT = 1500;
var GRAY_TIME = 320;
var POUR_TIME = 160;
var viewDepth = (y, z) => rotate(TILT, [0, y, z])[2];
var grayOf = (die2) => die2.isDropped ? clamp((table.clock - die2.rest) / GRAY_TIME, 0, 1) : 0;
var pouredShare = (die2) => die2.pouredAt ? clamp((table.clock - die2.pouredAt) / POUR_TIME, 0, 1) : 1;
var isInVase = (die2) => table.clock < die2.pouredAt;
function placeOnCanvas(die2, ratio, growth) {
  const radius = die2.radius * ratio * traitsOf(die2.kind).scale * (1 + die2.height / EYE_HEIGHT * growth);
  const x = die2.x * ratio;
  const y = (die2.y - die2.height * LEAN) * ratio;
  const up = die2.height - die2.below;
  const lift = Math.min(1, up / (die2.radius * 2.2));
  const shadow = {
    x: x + radius * 0.1 + up * ratio * 0.3,
    y: y + up * ratio * 0.55 + radius * 0.82,
    radius: radius * (0.95 - 0.3 * lift)
  };
  return { radius, x, y, lift, shadow };
}
var topOf = (die2) => rotate(die2.turn, rotate(turnBack(die2.pose), die2.up));
function readingOf(die2, radius) {
  const value = die2.isStill ? die2.value : readTop(die2.kind, die2.turn);
  return { text: topText(die2.kind, value), room: radius * solidOf(die2.kind).innerRadius };
}
function eachCrease(kind, matrix, radius, draw) {
  const { corners, faces, innerRadius } = solidOf(kind);
  const inset = 1 - traitsOf(kind).rounding * (1 - innerRadius);
  const seen = /* @__PURE__ */ new Set();
  const points = corners.map(([x, y, z]) => {
    const near = matrix[2] * x + matrix[5] * y + matrix[8] * z;
    const k = radius * inset * PERSPECTIVE / (PERSPECTIVE - near * inset);
    return [
      (matrix[0] * x + matrix[3] * y + matrix[6] * z) * k,
      -(matrix[1] * x + matrix[4] * y + matrix[7] * z) * k
    ];
  });
  for (const { normal, ring, distance } of faces) {
    const toEye = PERSPECTIVE * (normal[0] * matrix[2] + normal[1] * matrix[5] + normal[2] * matrix[8]);
    if (toEye <= distance) continue;
    ring.forEach((from, i) => {
      const to = ring[(i + 1) % ring.length];
      if (seen.has(to * corners.length + from)) draw(...points[from], ...points[to]);
      seen.add(from * corners.length + to);
    });
  }
}
var creaseWidth = (radius) => Math.max(1.25, 0.024 * radius);
function drawMark2D(ctx, mark, k) {
  ctx.save();
  ctx.scale(k, k);
  ctx.translate(-5, -2.5);
  ctx.fill(new root.Path2D(mark));
  ctx.restore();
}

// src/canvas-dice.js
var NUMBER_CELL = 128;
var HALFWAY = unit(add(LIGHT, UP));
var STRIKE_FROM = 0.25;
var STRIKE = [
  [0.132, [0.05, 0.06, 0.08]],
  [0.072, [1, 0.98, 0.94]]
];
function tracePath(ctx, points) {
  ctx.beginPath();
  points.forEach(([x, y], i) => {
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  });
}
function grayTint(tint, gray) {
  const faded = (color) => {
    const light = 0.32 * color[0] + 0.54 * color[1] + 0.14 * color[2];
    return mix(color, [light * 0.84, light * 0.88, light * 0.93], gray);
  };
  return Object.assign({}, tint, {
    body: faded(tint.body),
    glow: faded(tint.glow),
    trim: tint.trim && faded(tint.trim)
  });
}
function drawShadow2D(ctx, die2, tint, alpha, { radius, shadow, lift }) {
  const strength = alpha * die2.ground * pouredShare(die2);
  const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
  const light = tint.colorBlind ? BLACK : tint.body;
  shade.addColorStop(0, cssColor(light, 0.3 * (1 - lift) * strength));
  shade.addColorStop(0.35, cssColor(BLACK, 0.26 * strength));
  shade.addColorStop(1, cssColor(BLACK, 0));
  ctx.save();
  ctx.translate(shadow.x, shadow.y);
  ctx.scale(1, 0.38 - 0.1 * lift);
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(0, 0, shadow.radius, 0, TAU);
  ctx.fill();
  ctx.restore();
}
function drawColorBlind2D(ctx, die2, points, alpha, { radius, x, y }) {
  const { tint, kind, turn: turn2 } = die2;
  const { text, room } = readingOf(die2, radius);
  const ink = hexOf(tint.ink);
  const edge = Math.max(1.15, radius * 0.036);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineJoin = "round";
  tracePath(ctx, outlineOf(points));
  ctx.closePath();
  for (const [width, color] of [
    [edge * 4, hexOf(tint.rim)],
    [edge * 2, ink]
  ]) {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  ctx.fillStyle = hexOf(tint.body);
  ctx.fill();
  ctx.translate(x, y);
  ctx.beginPath();
  eachCrease(kind, matrixOf(joinTurns(TILT, turn2)), radius, (x0, y0, x1, y1) => {
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
  });
  ctx.strokeStyle = hexOf(tint.line);
  ctx.lineWidth = creaseWidth(radius);
  ctx.stroke();
  if (tint.mark) {
    ctx.fillRect(-0.5 * room, -0.77 * room, room, 0.56 * room);
    ctx.save();
    ctx.fillStyle = ink;
    ctx.translate(0, -0.49 * room);
    drawMark2D(ctx, tint.mark, 0.092 * 0.88 * room);
    ctx.restore();
    ctx.translate(0, 0.22 * room);
  }
  if (text) {
    const pad = (text.length > 1 ? 0.44 : 0.22) * room;
    ctx.fillRect(-pad, -0.39 * room, pad * 2, 0.78 * room);
    ctx.strokeStyle = ctx.fillStyle;
    drawNumber2D(ctx, text, room * 1.32, true);
    ctx.strokeStyle = ink;
    drawNumber2D(ctx, text, room * 1.32, false);
  }
  ctx.restore();
}
function drawNumbers2D(ctx, die2, turn2, faces, project, { isFarSide, alpha, rest }) {
  const { tint } = die2;
  const step = 0.05;
  for (const { normal, labels } of faces) {
    const facing = rotate(turn2, normal)[2];
    if (isFarSide ? facing > -0.1 : facing < 0.2) continue;
    for (const label of labels) {
      if (!label.text) continue;
      const placeOf = (point) => project(rotate(turn2, point));
      const center = placeOf(label.center);
      const right = placeOf(add(label.center, scale(label.right, step)));
      const up = placeOf(add(label.center, scale(label.up, step)));
      const k = label.size / NUMBER_CELL / step;
      ctx.save();
      ctx.setTransform(
        (right[0] - center[0]) * k,
        (right[1] - center[1]) * k,
        -(up[0] - center[0]) * k,
        -(up[1] - center[1]) * k,
        center[0],
        center[1]
      );
      if (isFarSide) {
        ctx.strokeStyle = cssColor(tint.ink, FAR_INK_2D * alpha);
        drawNumber2D(ctx, label.text, NUMBER_CELL, false);
      } else {
        const isOther = rest && dot(rotate(die2.turn, label.center), topOf(die2)) < die2.topLevel - 0.04;
        const share = isOther ? 1 - (1 - OTHER_INK) * rest : 1;
        ctx.strokeStyle = cssColor(tint.halo, HALO * alpha * share);
        drawNumber2D(ctx, label.text, NUMBER_CELL, true);
        ctx.strokeStyle = cssColor(tint.ink, alpha * share);
        drawNumber2D(ctx, label.text, NUMBER_CELL, false);
      }
      ctx.restore();
    }
  }
}
function paintFar2D(ctx, { body, glow, frost }, alpha) {
  ctx.fillStyle = cssColor(
    body.map((part, i) => part * part * 1.4 + part * 0.25 + glow[i] * 0.9),
    (0.36 + 0.2 * frost) * alpha
  );
  ctx.fill();
}
function paintNear2D(ctx, tint, { normal, isFlat }, radius, alpha) {
  const { body, glow, frost, trim } = tint;
  const light = Math.max(0, dot(normal, LIGHT));
  const mirror = 0.06 + 0.94 * Math.pow(1 - normal[2], 3);
  const shine = Math.pow(Math.max(0, dot(normal, HALFWAY)), 60);
  const glass = () => cssColor(
    body.map(
      (part, i) => (part * (0.38 + 0.5 * light) + glow[i] * 0.8) * (1 - mirror) + mirror * 0.75 + shine * 1.2
    ),
    Math.min(1, 0.4 + 0.25 * frost + 0.5 * mirror + 0.3 * shine) * alpha
  );
  const metal = trim && cssColor(metalColor(trim, light), alpha);
  const color = trim && !isFlat ? metal : glass();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.6;
  ctx.fill();
  ctx.stroke();
  if (!trim || !isFlat) return;
  ctx.strokeStyle = metal;
  ctx.lineWidth = radius * tint.trimWidth * 0.5;
  ctx.lineJoin = "round";
  ctx.stroke();
}
function drawGlass2D(ctx, die2, tint, mesh2, turn2, project, { alpha, rest, radius }) {
  const points = mesh2.points.map((point) => project(rotate(turn2, point)));
  const polygons = mesh2.polygons.map(({ ids, normal, flat }) => {
    const own = ids.map((id) => points[id]);
    return { points: own, isFlat: flat, normal: rotate(turn2, normal), depth: meanAlong(own, 2) };
  }).sort((a, b) => a.depth - b.depth);
  for (const isFarSide of [true, false]) {
    for (const polygon of polygons) {
      if (polygon.normal[2] > 0 === isFarSide) continue;
      tracePath(ctx, polygon.points);
      ctx.closePath();
      if (isFarSide) paintFar2D(ctx, tint, alpha);
      else paintNear2D(ctx, tint, polygon, radius, alpha);
    }
    drawNumbers2D(ctx, die2, turn2, mesh2.faces, project, { isFarSide, alpha, rest: isFarSide ? 0 : rest });
  }
}
function drawStrike2D(ctx, gray, alpha, { radius, x, y }) {
  const reach = 0.7 * radius;
  const end = (gray - STRIKE_FROM) / (1 - STRIKE_FROM) * 2 - 1;
  ctx.lineCap = "round";
  for (const [width, color] of STRIKE) {
    ctx.beginPath();
    ctx.moveTo(x - reach, y + reach);
    ctx.lineTo(x + reach * end, y - reach * end);
    ctx.lineWidth = width * radius;
    ctx.strokeStyle = cssColor(color, alpha);
    ctx.stroke();
  }
}
function drawDie2D(ctx, ratio, { die: die2, alpha, rest }) {
  const place = placeOnCanvas(die2, ratio, 1);
  const { radius, x, y } = place;
  const gray = grayOf(die2);
  const tint = gray && !die2.tint.colorBlind ? grayTint(die2.tint, gray) : die2.tint;
  const mesh2 = meshOf(die2.kind, "coarse");
  const turn2 = joinTurns(TILT, die2.turn);
  const project = (point) => {
    const k = PERSPECTIVE / (PERSPECTIVE - point[2]);
    return [x + point[0] * radius * k, y - point[1] * radius * k, point[2]];
  };
  drawShadow2D(ctx, die2, tint, alpha, place);
  if (tint.colorBlind) {
    const points = mesh2.points.map((point) => project(rotate(turn2, point)));
    drawColorBlind2D(ctx, die2, points, alpha, place);
  } else drawGlass2D(ctx, die2, tint, mesh2, turn2, project, { alpha, rest, radius });
  if (gray > STRIKE_FROM) drawStrike2D(ctx, gray, alpha, place);
}

// src/data/table-items.js
var VASE_WALL = [
  [0, 0.5],
  [0.06, 0.6],
  [0.4, 0.79],
  [0.95, 0.95],
  [1.35, 0.92],
  [1.85, 0.72],
  [2.15, 0.6],
  [2.35, 0.58],
  [2.7, 0.7]
];
var VASE_FOOT = [
  [0, 0],
  [0.5, 0],
  [0.58, 0.05],
  [0.64, 0.1]
];
var VASE_PROFILE = [
  [0.1, 0.64],
  [0.55, 0.92],
  [0.98, 1.02],
  [1.4, 0.95],
  [1.85, 0.76],
  [2.2, 0.655],
  [2.4, 0.655],
  [2.7, 0.79]
];
var VASE_HEIGHT = 2.7;
var VASE_TIMES = { shake: 820, tip: 640, pour: 640, away: 300 };
var BOOK_SIZE = [2.25, 1.6, 0.31];
var ROCK_SUNK = 0.3;
var VASE_GLASS = [0.1, 0.42, 0.52];
var GILT = [0.8, 0.58, 0.24];
var BOOK_COVER = [0.42, 0.1, 0.11];
var BOOK_PAGES = [0.9, 0.83, 0.66];

// src/physics.js
var STEPS = 120;
var SMOOTH = 0.25;
var GRAVITY = 62;
var BOUNCE = 0.34;
var EDGE_BOUNCE = 0.45;
var GRIP = 0.42;
var SLIP = 0.12;
var ROUNDS = 10;
var Body = class {
  /**
   * @param {{corners: number[][], faces: object[]}} hull
   * @param {number} inertia how hard it is to turn, for a size of 1
   * @param {number} radius
   * @param {number[]} place
   * @param {number[]} turn
   */
  constructor(hull, inertia, radius, place, turn2) {
    const push = 1 / (radius * radius * radius);
    this.hull = hull;
    this.inertia = inertia;
    this.radius = radius;
    this.place = place;
    this.turn = turn2;
    this.velocity = [0, 0, 0];
    this.spin = [0, 0, 0];
    this.push = push;
    this.pushFlat = push;
    this.pushUp = push;
    this.spinOver = push / (inertia * radius * radius);
    this.spinFlat = this.spinOver;
    this.points = new Float64Array(hull.corners.length * 3);
    this.normals = new Float64Array(hull.faces.length * 3);
    this.gravity = GRAVITY * radius;
    this.isSet = false;
    this.isPinned = false;
    this.isObstacle = false;
    this.isHeld = false;
    this.isDone = false;
    this.calm = 0;
    this.rest = 0;
    this.isInsideX = false;
    this.isInsideY = false;
    this.isFar = false;
    this.vase = null;
    this.leftVaseAt = 0;
    this.die = null;
    this.until = Infinity;
    this.path = null;
    this.turnPoints();
  }
  /** Works out the corners and the normals after the rotation has changed. */
  turnPoints() {
    const { points, normals, radius } = this;
    const { corners, faces } = this.hull;
    const m = matrixOf(this.turn);
    for (let i = 0; i < corners.length; i++) {
      const p = corners[i];
      points[i * 3] = (m[0] * p[0] + m[3] * p[1] + m[6] * p[2]) * radius;
      points[i * 3 + 1] = (m[1] * p[0] + m[4] * p[1] + m[7] * p[2]) * radius;
      points[i * 3 + 2] = (m[2] * p[0] + m[5] * p[1] + m[8] * p[2]) * radius;
    }
    for (let i = 0; i < faces.length; i++) {
      const p = faces[i].normal;
      normals[i * 3] = m[0] * p[0] + m[3] * p[1] + m[6] * p[2];
      normals[i * 3 + 1] = m[1] * p[0] + m[4] * p[1] + m[7] * p[2];
      normals[i * 3 + 2] = m[2] * p[0] + m[5] * p[1] + m[8] * p[2];
    }
  }
  /** From now on it slides and turns flat, and does not tip over any more. */
  setDown() {
    this.isSet = true;
    this.pushFlat = this.push * 0.55;
    this.spinFlat *= 0.55;
    this.pushUp = 0;
    this.spinOver = 0;
    this.velocity[2] = 0;
    this.spin[0] = 0;
    this.spin[1] = 0;
  }
  /** From now on nothing moves it. */
  pin() {
    this.isPinned = true;
    this.pushFlat = 0;
    this.pushUp = 0;
    this.spinOver = 0;
    this.spinFlat = 0;
  }
  /** Takes the pin out of a die that has come to the end of its path. It stays set down. */
  unpin() {
    this.isPinned = false;
    this.spinFlat = this.push / (this.inertia * this.radius * this.radius);
    this.setDown();
    this.stop();
  }
  /** Stops it where it is. */
  stop() {
    this.velocity = [0, 0, 0];
    this.spin = [0, 0, 0];
  }
  /**
   * Is it set down and left alone?
   * @returns {boolean}
   */
  isUndisturbed() {
    return this.isSet && !this.velocity[0] && !this.velocity[1] && !this.spin[2];
  }
  /**
   * Which way its lowest face looks, and how steeply down.
   * @returns {{down: number, normal: number[], distance: number}} down is 1 for a face that lies flat
   */
  lowestFace() {
    const { normals, hull } = this;
    let low = 0;
    let at = 0;
    for (let i = 0; i < normals.length; i += 3) {
      if (normals[i + 2] < low) {
        low = normals[i + 2];
        at = i;
      }
    }
    return {
      down: -low,
      normal: [normals[at], normals[at + 1], normals[at + 2]],
      distance: hull.faces[at / 3].distance
    };
  }
};
var dieBody = (kind, radius, place, turn2) => new Body(solidOf(kind), traitsOf(kind).inertia, radius, place, turn2);
function easeOf(body, x, y, z, nx, ny, nz) {
  const cx = y * nz - z * ny;
  const cy = z * nx - x * nz;
  const cz = x * ny - y * nx;
  return body.pushFlat * (nx * nx + ny * ny) + body.pushUp * nz * nz + body.spinOver * (cx * cx + cy * cy) + body.spinFlat * cz * cz;
}
function massAlong(contact, x, y, z) {
  const { a, b, ax, ay, az, bx, by, bz } = contact;
  const ease = easeOf(a, ax, ay, az, x, y, z) + (b ? easeOf(b, bx, by, bz, x, y, z) : 0);
  return 1 / (ease || 1);
}
function speedAlong(contact, x, y, z) {
  const { a, b } = contact;
  let vx = a.velocity[0] + a.spin[1] * contact.az - a.spin[2] * contact.ay - contact.vx;
  let vy = a.velocity[1] + a.spin[2] * contact.ax - a.spin[0] * contact.az - contact.vy;
  let vz = a.velocity[2] + a.spin[0] * contact.ay - a.spin[1] * contact.ax - contact.vz;
  if (b) {
    vx -= b.velocity[0] + b.spin[1] * contact.bz - b.spin[2] * contact.by;
    vy -= b.velocity[1] + b.spin[2] * contact.bx - b.spin[0] * contact.bz;
    vz -= b.velocity[2] + b.spin[0] * contact.by - b.spin[1] * contact.bx;
  }
  return vx * x + vy * y + vz * z;
}
function touch(contacts, a, b, x, y, z, nx, ny, nz, depth2, friction, bounce, vx = 0, vy = 0, vz = 0) {
  const contact = {
    a,
    b,
    nx,
    ny,
    nz,
    ax: x - a.place[0],
    ay: y - a.place[1],
    az: z - a.place[2],
    bx: b ? x - b.place[0] : 0,
    by: b ? y - b.place[1] : 0,
    bz: b ? z - b.place[2] : 0,
    vx,
    vy,
    vz,
    // Two directions along the surface.
    tx: 0,
    ty: 0,
    tz: 0,
    ux: 0,
    uy: 0,
    uz: 0,
    friction,
    // The weight and the push so far, for each of the three directions.
    normalMass: 0,
    tangentMass: 0,
    sideMass: 0,
    normalPush: 0,
    tangentPush: 0,
    sidePush: 0,
    goal: 0,
    // the speed at which they should part
    hit: 0
    // how hard they met
  };
  if (Math.abs(nz) > 0.7) {
    const size = Math.hypot(nx, nz);
    contact.tx = nz / size;
    contact.tz = -nx / size;
  } else {
    const size = Math.hypot(nx, ny);
    contact.tx = -ny / size;
    contact.ty = nx / size;
  }
  contact.ux = ny * contact.tz - nz * contact.ty;
  contact.uy = nz * contact.tx - nx * contact.tz;
  contact.uz = nx * contact.ty - ny * contact.tx;
  contact.normalMass = massAlong(contact, nx, ny, nz);
  contact.tangentMass = massAlong(contact, contact.tx, contact.ty, contact.tz);
  contact.sideMass = massAlong(contact, contact.ux, contact.uy, contact.uz);
  const radius = b ? Math.min(a.radius, b.radius) : a.radius;
  const speed = speedAlong(contact, nx, ny, nz);
  const allowed = 0.012 * radius;
  if (depth2 < 0) contact.goal = depth2 * STEPS;
  else if (depth2 > allowed) contact.goal = Math.min(0.16 * (depth2 - allowed) * STEPS, 5 * radius);
  if (speed < -1.6 * radius && depth2 - speed / STEPS > 0) {
    contact.goal = Math.max(contact.goal, -bounce * speed);
    contact.hit = -speed / radius;
  }
  contacts.push(contact);
}
function pushBody(body, x, y, z, jx, jy, jz) {
  const { velocity, spin } = body;
  velocity[0] += jx * body.pushFlat;
  velocity[1] += jy * body.pushFlat;
  velocity[2] += jz * body.pushUp;
  spin[0] += (y * jz - z * jy) * body.spinOver;
  spin[1] += (z * jx - x * jz) * body.spinOver;
  spin[2] += (x * jy - y * jx) * body.spinFlat;
}
function pushApart(contact, x, y, z, j) {
  const { b } = contact;
  pushBody(contact.a, contact.ax, contact.ay, contact.az, x * j, y * j, z * j);
  if (b) pushBody(b, contact.bx, contact.by, contact.bz, -x * j, -y * j, -z * j);
}
function settle(contacts) {
  for (let round = 0; round < ROUNDS; round++) {
    for (const contact of contacts) {
      const { nx, ny, nz, tx, ty, tz, ux, uy, uz } = contact;
      const before = contact.normalPush;
      const needed = (contact.goal - speedAlong(contact, nx, ny, nz)) * contact.normalMass;
      contact.normalPush = Math.max(0, before + needed);
      pushApart(contact, nx, ny, nz, contact.normalPush - before);
      const most2 = contact.friction * contact.normalPush;
      const along = contact.tangentPush;
      const aside = contact.sidePush;
      contact.tangentPush = clamp(along - speedAlong(contact, tx, ty, tz) * contact.tangentMass, -most2, most2);
      pushApart(contact, tx, ty, tz, contact.tangentPush - along);
      contact.sidePush = clamp(aside - speedAlong(contact, ux, uy, uz) * contact.sideMass, -most2, most2);
      pushApart(contact, ux, uy, uz, contact.sidePush - aside);
    }
  }
}
function frontFace(a, b, dx, dy, dz, margin) {
  const { normals, hull } = a;
  const { points } = b;
  let widest = -Infinity;
  let at = -1;
  for (let i = 0; i < hull.faces.length; i++) {
    const x = normals[i * 3];
    const y = normals[i * 3 + 1];
    const z = normals[i * 3 + 2];
    const away = dx * x + dy * y + dz * z;
    if (away <= 0) continue;
    let low = Infinity;
    for (let k = 0; k < points.length; k += 3) {
      const s = points[k] * x + points[k + 1] * y + points[k + 2] * z;
      if (s < low) low = s;
    }
    const gap = away + low - hull.faces[i].distance * a.radius;
    if (gap > margin) return null;
    if (gap > widest) {
      widest = gap;
      at = i;
    }
  }
  return { gap: widest, at };
}
function lowestAlong(list, nx, ny, nz) {
  let low = Infinity;
  let at = 0;
  for (let i = 0; i < list.length; i += 3) {
    const s = list[i] * nx + list[i + 1] * ny + list[i + 2] * nz;
    if (s < low) {
      low = s;
      at = i;
    }
  }
  return at;
}
function cutToFace(outline, { points }, ring, nx, ny, nz) {
  let left = outline;
  for (let k = 0; k < ring.length && left.length; k++) {
    const from = ring[k] * 3;
    const to = ring[(k + 1) % ring.length] * 3;
    const x = points[from];
    const y = points[from + 1];
    const z = points[from + 2];
    const ex = points[to] - x;
    const ey = points[to + 1] - y;
    const ez = points[to + 2] - z;
    const cx = ey * nz - ez * ny;
    const cy = ez * nx - ex * nz;
    const cz = ex * ny - ey * nx;
    const outside = (p) => (p[0] - x) * cx + (p[1] - y) * cy + (p[2] - z) * cz;
    const kept = [];
    for (let i = 0; i < left.length; i++) {
      const p = left[i];
      const q = left[(i + 1) % left.length];
      const u = outside(p);
      const v = outside(q);
      if (u <= 0) kept.push(p);
      if (u < 0 && v > 0 || u > 0 && v < 0) {
        const t = u / (u - v);
        kept.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]);
      }
    }
    left = kept;
  }
  return left;
}
var frictionOf = (a, b) => a.isObstacle || b.isObstacle || a.calm && b.calm ? GRIP : SLIP;
function touchEachOther(contacts, a, b) {
  const dx = b.place[0] - a.place[0];
  const dy = b.place[1] - a.place[1];
  const dz = b.place[2] - a.place[2];
  const reach = a.radius + b.radius;
  const margin = 0.06 * Math.min(a.radius, b.radius);
  if (dx * dx + dy * dy + dz * dz > reach * reach) return;
  const frontOfA = frontFace(a, b, dx, dy, dz, margin);
  if (!frontOfA) return;
  const frontOfB = frontFace(b, a, -dx, -dy, -dz, margin);
  if (!frontOfB) return;
  const isFaceOfA = frontOfA.gap >= frontOfB.gap - 0.01 * a.radius;
  const owner = isFaceOfA ? a : b;
  const other = isFaceOfA ? b : a;
  const at = isFaceOfA ? frontOfA.at : frontOfB.at;
  const face = owner.hull.faces[at];
  const nx = owner.normals[at * 3];
  const ny = owner.normals[at * 3 + 1];
  const nz = owner.normals[at * 3 + 2];
  const ox = other.place[0] - owner.place[0];
  const oy = other.place[1] - owner.place[1];
  const oz = other.place[2] - owner.place[2];
  const { points } = other;
  const cornerAt = (i) => [points[i] + ox, points[i + 1] + oy, points[i + 2] + oz];
  const top = face.distance * owner.radius;
  const way = isFaceOfA ? -1 : 1;
  const friction = frictionOf(a, b);
  let hasTouched = false;
  const touchAt = (p) => {
    const gap = p[0] * nx + p[1] * ny + p[2] * nz - top;
    if (gap > margin) return;
    hasTouched = true;
    const [x, y, z] = owner.place;
    touch(contacts, a, b, p[0] + x, p[1] + y, p[2] + z, way * nx, way * ny, way * nz, -gap, friction, BOUNCE);
  };
  const facing = other.hull.faces[lowestAlong(other.normals, nx, ny, nz) / 3];
  const outline = facing.ring.map((i) => cornerAt(i * 3));
  cutToFace(outline, owner, face.ring, nx, ny, nz).forEach(touchAt);
  if (!hasTouched) touchAt(cornerAt(lowestAlong(points, nx, ny, nz)));
}
function touchTable(contacts, body, { left, right, bottom, top }) {
  const { points, place, radius } = body;
  const near = 0.06 * radius;
  const isHigh = place[2] - radius > near;
  const touchEdge = (x, y, z, nx, ny, depth2) => touch(contacts, body, null, x, y, z, nx, ny, 0, depth2, SMOOTH, EDGE_BOUNCE);
  for (let i = 0; i < points.length; i += 3) {
    const x = points[i] + place[0];
    const y = points[i + 1] + place[1];
    const z = points[i + 2] + place[2];
    if (!body.isSet && !isHigh && z < near) touch(contacts, body, null, x, y, z, 0, 0, 1, -z, GRIP, BOUNCE);
    if (body.isInsideX && x < left + near) touchEdge(x, y, z, 1, 0, left - x);
    if (body.isInsideX && x > right - near) touchEdge(x, y, z, -1, 0, x - right);
    if (body.isInsideY && y < bottom + near) touchEdge(x, y, z, 0, 1, bottom - y);
    if (body.isInsideY && y > top - near) touchEdge(x, y, z, 0, -1, y - top);
  }
}

// src/shaders/body.frag.glsl
var body_frag_default = "// The glass of a die, with its wrap, its cut and the metal on its edges.\nuniform vec3 uGlow;\nuniform float uFrost;\nuniform sampler2D uWrap;\nuniform float uWrapScale;\nuniform vec4 uTrim;\nuniform float uPixel;\nuniform float uFacets;\nvarying vec3 vPosition;\nvarying vec3 vOwnNormal;\nvarying float vRim;\n\n// Light broken by planes inside the stone: flat patches with sharp sides that change as the die turns.\nfloat shards(vec3 q) {\n  float s = 0.0;\n  s += sign(dot(q, vec3(0.62, 0.41, 0.67)) - 0.12);\n  s -= sign(dot(q, vec3(-0.35, 0.86, 0.37)) - 0.2) * 0.9;\n  s += sign(dot(q, vec3(0.81, -0.52, 0.27)) + 0.16) * 0.8;\n  s -= sign(dot(q, vec3(0.12, -0.31, 0.94)) - 0.05) * 0.8;\n  s += sign(dot(q, vec3(-0.71, -0.63, 0.31)) - 0.28) * 0.7;\n  s -= sign(dot(q, vec3(0.45, 0.18, -0.87)) - 0.33) * 0.7;\n  s += sign(dot(q, vec3(-0.9, 0.3, -0.31)) + 0.05) * 0.6;\n  return clamp(0.5 + s / 6.0, 0.0, 1.0);\n}\n\n// The wrap, laid on from three sides and blended where they meet.\nvec4 wrapColor() {\n  vec3 b = pow(abs(normalize(vOwnNormal)), vec3(6.0));\n  b /= b.x + b.y + b.z;\n  return texture2D(uWrap, vPosition.zy * 0.5 * uWrapScale + 0.5) * b.x + texture2D(uWrap, vPosition.xz * 0.5 * uWrapScale + 0.5) * b.y + texture2D(uWrap, vPosition.xy * 0.5 * uWrapScale + 0.5) * b.z;\n}\n\n// The far side of the die, seen from inside.\nvec4 farSide(vec3 N, vec3 V, float trim) {\n  float through = 0.6 + 0.4 * clamp(0.4 - dot(N, KEY), 0.0, 1.0);\n  vec3 deep = uBody * uBody * 1.5 + uBody * 0.28 + uGlow * 0.9;\n  float a = (0.36 + 0.2 * uFrost) * uAlpha;\n  if (uFacets > 0.0) {\n    float s = shards(vPosition * 1.25 + 0.2);\n    deep *= mix(1.0, 0.3 + 1.7 * s * s, uFacets);\n    a = mix(a, 0.72 * uAlpha, uFacets);\n  }\n  vec4 glass = blended(deep * through * a, a);\n  if (trim > 0.0) glass = mix(glass, vec4(metal(uTrim.rgb, -N, V, vPosition) * 0.5, 1.0) * 0.85 * uAlpha, trim);\n  return glass;\n}\n\n// The side toward the eye.\nvec4 nearSide(vec3 N, vec3 V, vec4 wrap, float trim) {\n  float c = max(dot(N, V), 0.0);\n  float mirror = 0.06 + 0.94 * pow(1.0 - c, 3.0);\n  vec3 room = studio(reflect(-V, N));\n  vec3 T = refract(-V, N, 0.66);\n  float k = sin(T.x * 9.0 + T.y * 4.0 + 0.7) * sin(T.y * 7.0 - T.z * 5.0 + 1.3) * sin(T.z * 6.0 + T.x * 3.0 + 2.1);\n  float caustic = k * k * (1.0 - 0.7 * uFrost);\n  float light = max(dot(N, KEY), 0.0);\n  vec3 body = uBody * (0.34 + 0.36 * light + 0.75 * caustic) + vec3(0.35 * caustic * caustic) + uGlow * (0.6 + 0.4 * c);\n  float shine = pow(max(dot(N, normalize(KEY + V)), 0.0), 140.0) * 1.8 + pow(max(dot(N, normalize(normalize(vec3(0.7, -0.35, 0.6)) + V)), 0.0), 48.0) * 0.3;\n  if (uFacets > 0.0) {\n    float s = shards(vPosition + T * 0.55);\n    float glint = s * shards(vPosition.zxy * 1.4 - T * 0.8);\n    vec3 stone = uBody * (0.16 + 0.75 * s * s + 0.35 * light) + mix(uBody, vec3(1.0), 0.35) * pow(glint, 2.5) * 1.5;\n    body = mix(body, stone + uGlow * 0.4, uFacets);\n  }\n  float solid = mix(0.22 + 0.2 * (1.0 - c) + 0.3 * uFrost + 0.36 * uFacets, 0.98, wrap.a);\n  body = mix(body, wrap.rgb * (0.46 + 0.7 * light) + uGlow * 0.15, wrap.a);\n  shine *= 1.0 - 0.6 * wrap.a;\n  float a = clamp(solid * (1.0 - mirror) + mirror + shine * 0.6, 0.0, 1.0) * uAlpha;\n  vec3 rgb = (body * solid * (1.0 - mirror) + uGlow * c * (1.0 - mirror) * 0.5 + room * mirror + vec3(shine)) * uAlpha;\n  vec4 face = blended(rgb, a);\n  if (trim > 0.0) {\n    // The inner side of the band falls away into the stone.\n    float fall = smoothstep(uTrim.a * 0.55, uTrim.a, vRim);\n    float top = 1.0 - smoothstep(0.0, uTrim.a * 0.35, abs(vRim - uTrim.a * 0.4));\n    vec3 gold = metal(uTrim.rgb, normalize(N + vec3(0.0, -0.35 * fall, 0.0)), V, vPosition) * (1.0 - 0.45 * fall) + uTrim.rgb * top * 0.12;\n    face = mix(face, vec4(clamp(gold, 0.0, 1.0), 1.0) * uAlpha, trim);\n  }\n  return face;\n}\n\nvoid paint() {\n  vec3 N = normalize(vNormal);\n  vec3 V = normalize(vToEye);\n  vec4 wrap = uWrapScale > 0.0 ? wrapColor() : vec4(0.0);\n  float trim = uTrim.a > 0.0 ? 1.0 - smoothstep(uTrim.a - uPixel, uTrim.a + uPixel, vRim) : 0.0;\n  gl_FragColor = uBack > 0.5 ? farSide(N, V, trim) : nearSide(N, V, wrap, trim);\n}\n";

// src/shaders/color-blind.frag.glsl
var color_blind_frag_default = "// A die of the color-blind set: one plain color, with the number and the mark upright in the middle. With\n// uIsLine it paints the edges between the faces, which leave room for both.\nprecision highp float;\nuniform vec3 uBase;\nuniform vec3 uInk;\nuniform float uIsLine;\nuniform vec4 uPlace;\nuniform vec2 uCells;\nuniform sampler2D uPictures;\n\n// The red and green of a cell of the picture.\nvec2 stamp(float cell, vec2 p) {\n  vec2 at = vec2(mod(cell, 8.0), floor(cell / 8.0)) + 0.5 + clamp(p, -0.49, 0.49);\n  return texture2D(uPictures, at / 8.0).rg;\n}\n\nvoid main() {\n  bool hasMark = uCells.y > 0.0;\n  float numberAt = hasMark ? 0.22 : 0.0;\n  vec2 p = (gl_FragCoord.xy - uPlace.xy) * vec2(1.0, -1.0) / uPlace.z;\n  vec2 number = stamp(uCells.x, (p - vec2(0.0, numberAt)) / 1.32);\n  if (uIsLine > 0.5) {\n    // Cells 10 to 28 hold numbers of two digits.\n    float pad = uCells.x >= 10.0 && uCells.x < 29.0 ? 0.44 : 0.22;\n    bool isBehindNumber = abs(p.x) < pad && abs(p.y - numberAt) < 0.39;\n    bool isBehindMark = hasMark && abs(p.x) < 0.5 && abs(p.y + 0.49) < 0.28;\n    if (isBehindNumber || number.g > 0.05 || isBehindMark) discard;\n    gl_FragColor = vec4(uBase, 1.0) * uPlace.w;\n    return;\n  }\n  float ink = number.r;\n  if (hasMark) ink = max(ink, stamp(uCells.y, (p + vec2(0.0, 0.49)) / 0.88).r);\n  gl_FragColor = vec4(mix(uBase, uInk, ink), 1.0) * uPlace.w;\n}\n";

// src/shaders/decal.frag.glsl
var decal_frag_default = "// The number on a face. Red is the ink, green the halo behind it.\nuniform sampler2D uPictures;\nuniform vec3 uInk;\nuniform vec3 uHalo;\nuniform float uTopLevel;\nuniform float uRest;\nvarying vec2 vPicture;\nvarying float vTop;\n\nvoid paint() {\n  vec4 t = texture2D(uPictures, vPicture);\n  float ink = t.r;\n  float halo = t.g * (1.0 - t.r);\n  if (uBack > 0.5) {\n    float a = ink * FAR_INK * uAlpha;\n    gl_FragColor = blended(mix(uBody, uInk, 0.55) * a, a);\n    return;\n  }\n  float light = LIT + LIGHT_SHARE * max(dot(normalize(vNormal), KEY), 0.0);\n  // At rest every number but the one on top steps back.\n  float share = mix(1.0, OTHER_INK, uRest * step(vTop, uTopLevel - 0.04));\n  float inkAlpha = ink * share;\n  float haloAlpha = halo * HALO * share;\n  gl_FragColor = blended((uInk * light * inkAlpha + uHalo * haloAlpha) * uAlpha, (inkAlpha + haloAlpha) * uAlpha);\n}\n";

// src/shaders/fade.glsl
var fade_default = "// The color goes out of a die that does not count. This step comes after every shader that paints a part of a\n// die.\nuniform float uGray;\n\nvoid main() {\n  paint();\n  float l = dot(gl_FragColor.rgb, vec3(0.32, 0.54, 0.14));\n  gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.84, 0.88, 0.93) * l * 0.95, uGray);\n}\n";

// src/shaders/glass.glsl
var glass_default = "// What all parts of a die share. KEY is the direction of the light.\nprecision mediump float;\nuniform vec3 uBody;\nuniform float uAlpha;\nuniform float uBack;\nvarying vec3 vNormal;\nvarying vec3 vToEye;\n\n// A color with its alpha worked in. The alpha is never less than the light, or the light would be lost on a\n// white page.\nvec4 blended(vec3 rgb, float a) {\n  rgb = clamp(rgb, 0.0, 1.0);\n  return vec4(rgb, clamp(max(a, max(rgb.r, max(rgb.g, rgb.b))), 0.0, 1.0));\n}\n";

// src/shaders/grain.glsl
var grain_default = "// A number from 0 to 1 for each little cube of space.\nfloat grain(vec3 p) {\n  return fract(sin(dot(floor(p), vec3(12.9898, 78.233, 37.719))) * 437.585);\n}\n";

// src/shaders/lace.frag.glsl
var lace_frag_default = "// Filigree in the corners of a face. The red of the picture is the drawing. Seen a little to one side it\n// gives light and shade.\nuniform sampler2D uPictures;\nuniform vec3 uInk;\nvarying vec2 vPicture;\n\nvoid paint() {\n  float m = texture2D(uPictures, vPicture).r;\n  if (m < 0.02) discard;\n  vec3 N = normalize(vNormal);\n  vec3 V = normalize(vToEye);\n  float relief = m - texture2D(uPictures, vPicture + vec2(0.012, 0.016)).r;\n  vec3 c = metal(uInk, normalize(N * (uBack > 0.5 ? -1.0 : 1.0) + vec3(-0.45, 0.6, 0.0) * relief), V, vec3(vPicture * 3.0, 0.0)) * (1.0 + 0.75 * relief);\n  float a = m * uAlpha * (uBack > 0.5 ? 0.5 : 1.0);\n  gl_FragColor = vec4(clamp(c, 0.0, 1.0) * (uBack > 0.5 ? 0.5 : 1.0) * a, a);\n}\n";

// src/shaders/obstacle.frag.glsl
var obstacle_frag_default = "// The surface of the book and the rock. Materials are 0 leather, 1 gold, 2 pages and 3 stone.\nuniform float uAlpha;\nuniform float uShadow;\nuniform float uFloor;\nvarying vec3 vNormal;\nvarying vec3 vPosition;\nvarying vec3 vColor;\nvarying float vMaterial;\n\n// The same grain without its edges.\nfloat softGrain(vec3 p) {\n  vec3 i = floor(p);\n  vec3 f = fract(p);\n  f = f * f * (3.0 - 2.0 * f);\n  return mix(mix(mix(grain(i), grain(i + vec3(1, 0, 0)), f.x), mix(grain(i + vec3(0, 1, 0)), grain(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(grain(i + vec3(0, 0, 1)), grain(i + vec3(1, 0, 1)), f.x), mix(grain(i + vec3(0, 1, 1)), grain(i + vec3(1, 1, 1)), f.x), f.y), f.z);\n}\n\nvoid main() {\n  if (vPosition.z < uFloor) discard;\n  if (uShadow > 0.5) {\n    gl_FragColor = vec4(0.0, 0.0, 0.0, uAlpha);\n    return;\n  }\n  vec3 N = normalize(vNormal);\n  vec3 c = vColor;\n  float light = max(dot(N, KEY), 0.0);\n  float glint = pow(max(dot(N, normalize(KEY + vec3(0.0, 0.0, 1.0))), 0.0), 34.0);\n  float shine = 0.12;\n  if (vMaterial < 0.5) c *= 0.82 + 0.3 * softGrain(vPosition * 26.0);\n  else if (vMaterial < 1.5) {\n    c *= 0.85 + 0.3 * softGrain(vPosition * 9.0);\n    shine = 0.8;\n  } else if (vMaterial < 2.5) {\n    c *= 0.78 + 0.22 * step(0.5, fract(vPosition.z * 34.0)) + 0.06 * softGrain(vPosition * vec3(4.0, 4.0, 60.0));\n    shine = 0.0;\n  } else {\n    c *= 0.66 + 0.4 * softGrain(vPosition * 5.0) + 0.24 * softGrain(vPosition * 19.0);\n    shine = 0.05;\n  }\n  gl_FragColor = vec4((c * (0.4 + 0.78 * light) + vec3(1.0, 0.92, 0.75) * glint * shine) * uAlpha, uAlpha);\n}\n";

// src/shaders/obstacle.vert.glsl
var obstacle_vert_default = "// The book and the rock. Every corner brings its color and its material.\nattribute vec3 aPosition;\nattribute vec3 aNormal;\nattribute vec3 aColor;\nattribute float aMaterial;\nuniform mat3 uTurn;\nuniform vec2 uCenter;\nuniform float uRadius;\nuniform vec2 uView;\nuniform vec2 uDepth;\nvarying vec3 vNormal;\nvarying vec3 vPosition;\nvarying vec3 vColor;\nvarying float vMaterial;\n\nvoid main() {\n  vec3 w = uTurn * aPosition;\n  vec2 s = uCenter + vec2(w.x, -w.y) * uRadius;\n  gl_Position = vec4(s.x / uView.x * 2.0 - 1.0, 1.0 - s.y / uView.y * 2.0, -(uDepth.x + w.z * uRadius) * uDepth.y, 1.0);\n  vNormal = uTurn * aNormal;\n  vPosition = aPosition;\n  vColor = aColor;\n  vMaterial = aMaterial;\n}\n";

// src/shaders/quad.vert.glsl
var quad_vert_default = "// A flat square around a point of the screen, for shadows and for the stroke through a die.\nattribute vec2 aCorner;\nuniform vec2 uCenter;\nuniform vec2 uSize;\nuniform vec2 uView;\nuniform float uLevel;\nvarying vec2 vCorner;\n\nvoid main() {\n  vec2 s = uCenter + aCorner * uSize;\n  vCorner = aCorner;\n  gl_Position = vec4(s.x / uView.x * 2.0 - 1.0, 1.0 - s.y / uView.y * 2.0, uLevel, 1.0);\n}\n";

// src/shaders/room.glsl
var room_default = "// A bright room to be seen in glass and metal.\nvec3 studio(vec3 r) {\n  vec3 c = mix(vec3(0.03, 0.03, 0.05), vec3(0.42, 0.45, 0.52), smoothstep(-0.35, 0.9, r.y));\n  float box = pow(max(dot(r, KEY), 0.0), 28.0);\n  float rim = pow(max(dot(r, normalize(vec3(0.75, -0.15, 0.64))), 0.0), 9.0);\n  return c + vec3(1.0, 0.97, 0.9) * box * 2.4 + vec3(0.55, 0.72, 1.0) * rim * 0.45;\n}\n\n// Metal that has seen some use.\nvec3 metal(vec3 c, vec3 N, vec3 V, vec3 at) {\n  float worn = grain(at * 46.0);\n  float light = max(dot(N, KEY), 0.0);\n  float shine = pow(max(dot(N, normalize(KEY + V)), 0.0), 30.0);\n  return c * (0.17 + 0.58 * light) * (0.94 + 0.1 * worn) + c * studio(reflect(-V, N)) * 1.25 + mix(c, vec3(1.0), 0.55) * shine * 0.8;\n}\n";

// src/shaders/shadow.frag.glsl
var shadow_frag_default = "// The shadow under a die, with the light that comes through the glass.\nprecision mediump float;\nuniform vec3 uBody;\nuniform float uAlpha;\nuniform float uLift;\nvarying vec2 vCorner;\n\nvoid main() {\n  float d = length(vCorner);\n  if (d > 1.0) discard;\n  float shade = (1.0 - d * d) * 0.34 * uAlpha;\n  float light = smoothstep(0.62, 0.0, length(vCorner - vec2(-0.12, -0.18))) * (1.0 - uLift) * 0.30 * uAlpha;\n  vec3 rgb = clamp(uBody * light * 1.6, 0.0, 1.0);\n  gl_FragColor = vec4(rgb, max(shade, max(rgb.r, max(rgb.g, rgb.b))));\n}\n";

// src/shaders/solid.vert.glsl
var solid_vert_default = "// Places a point of a solid on the screen. With DECAL it is a point of a number or an ornament on a face.\nattribute vec3 aPosition;\nattribute vec3 aNormal;\nuniform mat3 uTurn;\nuniform vec2 uCenter;\nuniform float uRadius;\nuniform vec2 uView;\nuniform float uPerspective;\nuniform vec2 uDepth;\nvarying vec3 vNormal;\nvarying vec3 vToEye;\n#ifdef DECAL\nattribute vec2 aPicture;\nattribute vec3 aLabel;\nuniform vec3 uUp;\nvarying vec2 vPicture;\nvarying float vTop;\n#else\nattribute float aRim;\nvarying vec3 vPosition;\nvarying vec3 vOwnNormal;\nvarying float vRim;\n#endif\n\nvoid main() {\n  vec3 w = uTurn * aPosition;\n  float k = uPerspective / (uPerspective - w.z);\n  vec2 s = uCenter + vec2(w.x, -w.y) * uRadius * k;\n  gl_Position = vec4(s.x / uView.x * 2.0 - 1.0, 1.0 - s.y / uView.y * 2.0, -(uDepth.x + w.z * uRadius) * uDepth.y, 1.0);\n  vNormal = uTurn * aNormal;\n  vToEye = vec3(0.0, 0.0, uPerspective) - w;\n#ifdef DECAL\n  vPicture = aPicture;\n  vTop = dot(uTurn * aLabel, uUp);\n#else\n  vPosition = aPosition;\n  vOwnNormal = aNormal;\n  vRim = aRim;\n#endif\n}\n";

// src/shaders/strike.frag.glsl
var strike_frag_default = "// The stroke through a die that does not count, from the lower left to the upper right. It is drawn as if by\n// hand while uGrow goes from 0 to 1.\nprecision mediump float;\nuniform float uGrow;\nuniform float uAlpha;\nuniform float uPixel;\nvarying vec2 vCorner;\n\nvoid main() {\n  vec2 from = vec2(-0.7);\n  vec2 way = mix(from, vec2(0.7), uGrow) - from;\n  float d = length(vCorner - from - way * clamp(dot(vCorner - from, way) / max(dot(way, way), 0.0001), 0.0, 1.0));\n  float line = 1.0 - smoothstep(0.036 - uPixel, 0.036 + uPixel, d);\n  float edge = 1.0 - smoothstep(0.066 - uPixel, 0.066 + uPixel, d);\n  gl_FragColor = vec4(mix(vec3(0.05, 0.06, 0.08), vec3(1.0, 0.98, 0.94), line), 1.0) * edge * uAlpha;\n}\n";

// src/shaders/vase.frag.glsl
var vase_frag_default = "// Tinted glass with painted bands and leaves.\nvarying vec3 vPosition;\nvarying vec3 vOwnNormal;\n\nvoid main() {\n  vec3 N = normalize(vNormal) * (uBack > 0.5 ? -1.0 : 1.0);\n  vec3 V = normalize(vToEye);\n  float turn = atan(vPosition.y, vPosition.x);\n  float z = vPosition.z;\n  float c = clamp(dot(N, V), 0.0, 1.0);\n  float gold = max(max(step(2.6, z), step(abs(z - 2.16), 0.045)), max(step(abs(z - 1.42), 0.022), step(abs(z - 0.6), 0.022)));\n  gold = max(gold, step(z, 0.1));\n  float leaf = step(abs(z - 1.01 - 0.2 * sin(turn * 7.0)), 0.035) + step(length(vec2(fract(turn * 7.0 / 6.2832 + 0.25) - 0.5, (z - 1.01) * 1.1)), 0.075) + step(length(vec2(fract(turn * 7.0 / 6.2832 + 0.75) - 0.5, (z - 1.01) * 1.1)), 0.075);\n  leaf = clamp(leaf, 0.0, 1.0) * step(0.64, z) * step(z, 1.38);\n  float light = max(dot(N, KEY), 0.0);\n  float shine = pow(max(dot(N, normalize(KEY + V)), 0.0), 60.0);\n  float rim = pow(1.0 - c, 2.2);\n  vec3 color = uBody * (0.45 + 0.75 * light) + vec3(0.5, 0.75, 0.8) * rim * 0.35;\n  float a = mix(0.2 + 0.55 * rim, 0.34, uBack);\n  vec3 paint = mix(vec3(0.95, 0.9, 0.78), vec3(0.86, 0.62, 0.24), gold) * (0.4 + 0.75 * light) * (uBack > 0.5 ? 0.6 : 1.0) + vec3(1.0, 0.85, 0.55) * gold * shine * 0.6;\n  float on = max(gold, leaf * 0.85);\n  color = mix(color, paint, on);\n  a = mix(a, uBack > 0.5 ? 0.75 : 0.94, on);\n  color += vec3(shine * (1.0 - uBack) * 0.9);\n  a = clamp(a + shine * 0.7 * (1.0 - uBack), 0.0, 1.0);\n  gl_FragColor = blended(color * a * uAlpha, a * uAlpha);\n}\n";

// src/webgl-pictures.js
var NUMBERS_SIZE = 1024;
var LACE_SIZE = 256;
var CELLS = 8;
var TEXTS = [
  ...Array.from({ length: 21 }, (_, i) => String(i)),
  "00",
  ...[3, 4, 5, 6, 7, 8, 9].map((tens) => tens + "0"),
  "+",
  "−"
];
var EMPTY_CELL = 31;
var FIRST_MARK = 32;
var cellOfText = (text) => text ? TEXTS.indexOf(text) : EMPTY_CELL;
var cellOfMark = ({ name, mark }) => mark ? FIRST_MARK + COLOR_BLIND_NAMES.indexOf(name) : 0;
function blackCanvas(size) {
  const canvas = squareCanvas(size);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, size, size);
  return { canvas, ctx };
}
function drawNumbersPicture() {
  const { canvas, ctx } = blackCanvas(NUMBERS_SIZE);
  const size = NUMBERS_SIZE / CELLS;
  const drawInCell = (cell, draw) => {
    ctx.save();
    ctx.translate((cell % CELLS + 0.5) * size, (Math.floor(cell / CELLS) + 0.5) * size);
    draw();
    ctx.restore();
  };
  ctx.globalCompositeOperation = "lighter";
  TEXTS.forEach(
    (text, cell) => drawInCell(cell, () => {
      ctx.strokeStyle = "#0f0";
      drawNumber2D(ctx, text, size, true);
      ctx.strokeStyle = "#f00";
      drawNumber2D(ctx, text, size, false);
    })
  );
  for (const name of COLOR_BLIND_NAMES) {
    const mark = COLOR_BLIND_PALETTE[name][1];
    if (!mark) continue;
    drawInCell(cellOfMark({ name, mark }), () => {
      ctx.fillStyle = "#f00";
      drawMark2D(ctx, mark, 0.092 * size);
    });
  }
  return canvas;
}
var SIDE_LEAVES = [
  [120, 70, 0.95, 44, 16],
  [92, 48, 1.15, 38, 14],
  [66, 30, 1.2, 28, 11],
  [148, 86, 0.35, 54, 14],
  [118, 4, 0.62, 56, 16],
  [150, 0, 0.42, 52, 15]
];
var MIDDLE_LEAVES = [
  [12, 0, 0, 120, 20],
  [126, 0, 0, 104, 22]
];
var SCROLLS = [
  [13, "M4 2C40 6 74 34 112 62 142 84 176 92 186 74 194 58 176 44 162 52 152 58 156 70 166 69"],
  [10, "M60 26C84 26 104 20 112 6"],
  [9, "M112 62C122 50 124 36 114 28 104 22 96 30 101 37"]
];
function drawLeaf(ctx, [x, y, angle, length2, width]) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(length2 * 0.25, -width, length2 * 0.65, -width * 0.9, length2, 0);
  ctx.bezierCurveTo(length2 * 0.65, width * 0.9, length2 * 0.25, width, 0, 0);
  ctx.fill();
  ctx.restore();
}
function drawDots(ctx, dots) {
  ctx.beginPath();
  for (const [x, y, radius] of dots) ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
}
function drawLacePicture() {
  const { canvas, ctx } = blackCanvas(LACE_SIZE);
  ctx.fillStyle = "#f00";
  ctx.strokeStyle = "#f00";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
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

// src/webgl-program.js
var SETTERS = {
  FLOAT: "uniform1f",
  SAMPLER_2D: "uniform1i",
  FLOAT_VEC2: "uniform2fv",
  FLOAT_VEC3: "uniform3fv",
  FLOAT_VEC4: "uniform4fv"
};
function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader) || "shader");
  }
  return shader;
}
var Program = class {
  /**
   * @param {WebGLRenderingContext} gl
   * @param {string} vertexSource
   * @param {string} fragmentSource
   */
  constructor(gl, vertexSource, fragmentSource) {
    this.gl = gl;
    this.program = gl.createProgram();
    gl.attachShader(this.program, compile(gl, gl.VERTEX_SHADER, vertexSource));
    gl.attachShader(this.program, compile(gl, gl.FRAGMENT_SHADER, fragmentSource));
    gl.linkProgram(this.program);
    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(this.program) || "link");
    }
    this.findUniforms();
    this.findAttributes();
  }
  // Makes a function for every uniform that sets it.
  findUniforms() {
    const { gl, program } = this;
    this.setters = {};
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
      const { name, type } = gl.getActiveUniform(program, i);
      const location = gl.getUniformLocation(program, name);
      const setter = Object.keys(SETTERS).find((key) => gl[key] === type);
      this.setters[name] = setter ? (value) => gl[SETTERS[setter]](location, value) : (value) => gl.uniformMatrix3fv(location, false, value);
    }
  }
  // Looks up the places of the attributes.
  findAttributes() {
    const { gl, program } = this;
    this.attributes = {};
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES); i++) {
      const { name } = gl.getActiveAttrib(program, i);
      this.attributes[name] = gl.getAttribLocation(program, name);
    }
  }
  /**
   * Makes this the program in use and sets some of its uniforms.
   * @param {Object<string, (number|number[])>} uniforms
   */
  use(uniforms) {
    this.gl.useProgram(this.program);
    this.set(uniforms);
  }
  /**
   * Sets uniforms. Those the shaders do not use are left out.
   * @param {Object<string, (number|number[])>} uniforms
   */
  set(uniforms) {
    for (const name of Object.keys(uniforms)) {
      if (this.setters[name]) this.setters[name](uniforms[name]);
    }
  }
  /**
   * Draws triangles.
   * @param {object} mesh
   * @param {WebGLBuffer} mesh.points
   * @param {WebGLBuffer} [mesh.ids] which points make the triangles. Without it they follow each other.
   * @param {number} mesh.count
   * @param {number} mesh.stride floats for each point
   * @param {Array[]} mesh.fields the attributes as [name, floats, first float]
   * @param {number} [mode] TRIANGLES when left out
   */
  draw({ points, ids, count, stride, fields }, mode = this.gl.TRIANGLES) {
    const { gl, attributes } = this;
    const own = fields.filter(([name]) => attributes[name] !== void 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, points);
    for (const [name, size, first] of own) {
      gl.enableVertexAttribArray(attributes[name]);
      gl.vertexAttribPointer(attributes[name], size, gl.FLOAT, false, stride * 4, first * 4);
    }
    if (ids) {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ids);
      gl.drawElements(mode, count, gl.UNSIGNED_SHORT, 0);
    } else gl.drawArrays(mode, 0, count);
    for (const [name] of own) gl.disableVertexAttribArray(attributes[name]);
  }
};
function createBuffer(gl, target2, data) {
  const buffer = gl.createBuffer();
  gl.bindBuffer(target2, buffer);
  gl.bufferData(target2, data, gl.STATIC_DRAW);
  return buffer;
}
function createMesh(gl, fields, points, ids) {
  let stride = 0;
  const placed = fields.map(([name, size]) => {
    stride += size;
    return [name, size, stride - size];
  });
  return {
    points: createBuffer(gl, gl.ARRAY_BUFFER, new Float32Array(points)),
    ids: ids ? createBuffer(gl, gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ids)) : null,
    count: ids ? ids.length : points.length / stride,
    stride,
    fields: placed
  };
}
function createTexture(gl, canvas) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  return texture;
}

// src/webgl.js
var CONSTANTS = [
  ["KEY", `vec3(${LIGHT.map((x) => x.toFixed(4)).join(", ")})`],
  ["HALO", HALO.toFixed(2)],
  ["LIT", LIT.toFixed(2)],
  ["LIGHT_SHARE", (1 - LIT).toFixed(2)],
  ["FAR_INK", FAR_INK.toFixed(2)],
  ["OTHER_INK", OTHER_INK.toFixed(2)]
].map(([name, value]) => `#define ${name} ${value}
`).join("");
var MEDIUM = "precision mediump float;\n";
var DECAL_POINT = "#define DECAL\n" + solid_vert_default;
function loseContext(gl) {
  const extension = gl.getExtension("WEBGL_lose_context");
  if (extension) extension.loseContext();
}
function contextOf(canvas, isCoarse) {
  try {
    return canvas.getContext("webgl", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: !isCoarse,
      depth: true,
      stencil: false,
      powerPreference: "low-power"
    });
  } catch (error) {
    return null;
  }
}
var partOfGlass = (...parts) => [CONSTANTS, glass_default, ...parts].join("\n");
var createPrograms = (gl) => ({
  body: new Program(gl, solid_vert_default, partOfGlass(grain_default, room_default, body_frag_default, fade_default)),
  decal: new Program(gl, DECAL_POINT, partOfGlass(decal_frag_default, fade_default)),
  lace: new Program(gl, DECAL_POINT, partOfGlass(grain_default, room_default, lace_frag_default, fade_default)),
  vase: new Program(gl, solid_vert_default, partOfGlass(vase_frag_default)),
  shadow: new Program(gl, quad_vert_default, shadow_frag_default),
  strike: new Program(gl, quad_vert_default, strike_frag_default),
  obstacle: new Program(gl, obstacle_vert_default, [CONSTANTS, MEDIUM, grain_default, obstacle_frag_default].join("\n")),
  colorBlind: null
});
function createNumbersTexture(gl) {
  const texture = createTexture(gl, drawNumbersPicture());
  const extension = gl.getExtension("EXT_texture_filter_anisotropic");
  if (!extension) return texture;
  const most2 = gl.getParameter(extension.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 1;
  gl.texParameterf(gl.TEXTURE_2D, extension.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, most2));
  return texture;
}
function createLaceTexture(gl) {
  const texture = createTexture(gl, drawLacePicture());
  for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) {
    gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
  }
  return texture;
}
function startWebGL(canvas, isCoarse) {
  const gl = contextOf(canvas, isCoarse);
  if (!gl) return null;
  try {
    const renderer = {
      gl,
      programs: createPrograms(gl),
      numbers: createNumbersTexture(gl),
      lace: createLaceTexture(gl),
      quad: createMesh(gl, [["aCorner", 2]], [-1, -1, 1, -1, -1, 1, 1, 1]),
      // What is made at first use: the solids, the vase, the obstacles, the textures of the wraps and a
      // buffer for lines.
      dice: {},
      vase: null,
      obstacles: {},
      wraps: { version: 0, textures: {} },
      lines: null
    };
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.CULL_FACE);
    gl.disable(gl.DEPTH_TEST);
    return renderer;
  } catch (error) {
    loseContext(gl);
    return null;
  }
}
function colorBlindProgram({ gl, programs }) {
  if (!programs.colorBlind) programs.colorBlind = new Program(gl, solid_vert_default, color_blind_frag_default);
  return programs.colorBlind;
}

// src/stage.js
var RELEASE_AFTER = 4e3;
var STAGE_STYLES = {
  "position": "fixed",
  "inset": "0",
  "width": "100%",
  "height": "100%",
  "margin": "0",
  "border": "0",
  "pointer-events": "none",
  "z-index": "2147483000"
};
var stage = null;
var releaseTimer = 0;
var onHide = () => {
};
function whenPageHides(callback) {
  onHide = callback;
}
function openStage(wanted) {
  keepStage();
  if (stage && (stage.wanted === wanted || table.dice.length)) return;
  closeStage();
  const isCoarse = media("(pointer: coarse)");
  stage = { wanted, isCoarse, canvas: null, renderer: null, ctx: null, width: 0, height: 0, ratio: 1 };
  mountCanvas();
  if (wanted !== "2d") {
    stage.renderer = startWebGL(stage.canvas, isCoarse);
    if (stage.renderer) stage.canvas.addEventListener("webglcontextlost", onContextLost);
    else mountCanvas();
  }
  if (!stage.renderer) stage.ctx = stage.canvas.getContext("2d");
  root.addEventListener("resize", fitStage);
  doc.addEventListener("visibilitychange", onVisibility);
  fitStage();
}
function mountCanvas() {
  if (stage.canvas) stage.canvas.remove();
  const canvas = doc.createElement("canvas");
  stage.canvas = canvas;
  canvas.className = "kdice-stage";
  canvas.setAttribute("aria-hidden", "true");
  setStyles(canvas, STAGE_STYLES);
  doc.body.appendChild(canvas);
}
function onContextLost(event) {
  event.preventDefault();
  if (!stage) return;
  stage.renderer = null;
  mountCanvas();
  stage.ctx = stage.canvas.getContext("2d");
  stage.isLost = true;
  fitStage();
}
function fitStage() {
  if (!stage) return;
  const box = stage.canvas.getBoundingClientRect();
  stage.ratio = Math.min(root.devicePixelRatio || 1, stage.isCoarse ? 1.5 : 2);
  stage.width = box.width;
  stage.height = box.height;
  stage.canvas.width = Math.max(1, Math.round(box.width * stage.ratio));
  stage.canvas.height = Math.max(1, Math.round(box.height * stage.ratio));
}
function onVisibility() {
  if (doc.hidden) onHide();
}
function closeStage() {
  keepStage();
  if (!stage) return;
  stage.canvas.removeEventListener("webglcontextlost", onContextLost);
  if (stage.renderer) loseContext(stage.renderer.gl);
  stage.canvas.remove();
  root.removeEventListener("resize", fitStage);
  doc.removeEventListener("visibilitychange", onVisibility);
  stage = null;
}
var keepStage = () => clearTimeout(releaseTimer);
function releaseStage() {
  keepStage();
  releaseTimer = setTimeout(() => {
    if (!table.dice.length) closeStage();
  }, RELEASE_AFTER);
}

// src/obstacles.js
var FADE_IN = 160;
var ROCK_POINTS = 24;
var ROCK_HEIGHT = 1.15;
var FADE = 450;
function rockCorners() {
  return Array.from({ length: ROCK_POINTS }, (_, i) => {
    const z = 1 - 2 * (i + 0.5) / ROCK_POINTS;
    const angle = i * 2.39996 + 0.9 * speckle(i, 1, 7);
    const flat = Math.sqrt(1 - z * z);
    const away = 0.88 + 0.24 * speckle(i, 2, 7);
    return [
      Math.cos(angle) * flat * 1.6 * away,
      Math.sin(angle) * flat * 1.25 * away,
      z * ROCK_HEIGHT * away
    ];
  });
}
function facesAround(corners) {
  const faces = [];
  for (let a = 0; a < corners.length; a++) {
    for (let b = a + 1; b < corners.length; b++) {
      for (let c = b + 1; c < corners.length; c++) {
        let ring = [a, b, c];
        let normal = unit(cross(subtract(corners[b], corners[a]), subtract(corners[c], corners[a])));
        let distance = dot(normal, corners[a]);
        if (distance < 0) {
          ring = [a, c, b];
          normal = scale(normal, -1);
          distance = -distance;
        }
        const isOutside = corners.every((corner) => dot(normal, corner) < distance + 1e-9);
        if (isOutside) faces.push({ ring, normal, distance });
      }
    }
  }
  return faces;
}
var hulls = {};
function obstacleHull(kind) {
  if (hulls[kind]) return hulls[kind];
  const isRock = kind === "rock";
  const box = REGULAR_SOLIDS[6];
  const raw = isRock ? rockCorners() : box.corners.map((corner) => corner.map((x, i) => x * BOOK_SIZE[i]));
  const size = Math.max(...raw.map(length));
  const corners = raw.map((corner) => scale(corner, 1 / size));
  const faces = isRock ? facesAround(corners) : box.faces.map((ring) => faceOf(ring, corners));
  hulls[kind] = { corners, faces, size };
  return hulls[kind];
}
var LAYOUT = {
  book: { x: 4.2, y: 2, width: 2.6, depth: 2.1, yaw: (way) => -0.24 * way },
  rock: {
    x: 0.4,
    y: -2.3,
    width: 1.75,
    depth: 1.45,
    yaw: () => 0.5
  }
};
function layOut(kinds, goal, way, dieRadius) {
  const { width, height } = stage;
  const unitSize = Math.min(dieRadius, width / 13, height / 9);
  const inside = (x, half, low, high) => clamp(x, low + half, high - half);
  return kinds.map((kind) => {
    const layout = LAYOUT[kind];
    const hull = obstacleHull(kind);
    const isBook = kind === "book";
    const x = inside(goal.x + way * layout.x * unitSize, layout.width * unitSize, 4, width - 4);
    const y = inside(goal.y + layout.y * unitSize, layout.depth * unitSize, 4 - height, -4);
    const z = isBook ? BOOK_SIZE[2] * unitSize : (ROCK_HEIGHT - ROCK_SUNK) * unitSize * 0.9;
    const yaw = layout.yaw(way);
    const body = new Body(hull, 1, hull.size * unitSize, [x, y, z], turnAbout(UP, yaw));
    body.isObstacle = true;
    body.pin();
    return {
      kind,
      x,
      y,
      yaw,
      unitSize,
      z: isBook ? 0 : z,
      top: isBook ? 2 * BOOK_SIZE[2] * unitSize : 0,
      half: [BOOK_SIZE[0] * unitSize, BOOK_SIZE[1] * unitSize],
      body,
      start: table.clock
    };
  });
}
function groundUnder(x, y, z) {
  const book = table.obstacles && table.obstacles.find(({ kind }) => kind === "book");
  if (!book) return 0;
  const dx = x - book.x;
  const dy = y - book.y;
  const cosine = Math.cos(book.yaw);
  const sine = Math.sin(book.yaw);
  const isOver = Math.abs(dx * cosine + dy * sine) < book.half[0] && Math.abs(dy * cosine - dx * sine) < book.half[1];
  return z > book.top && isOver ? book.top : 0;
}
function obstaclesNow() {
  const { dice, clock } = table;
  const last = Math.max(...dice.map((die2) => die2.rest + die2.hold));
  const alpha = dice.some((die2) => die2.isSudden) ? 1 : 1 - clamp((clock - last) / FADE, 0, 1);
  return table.obstacles.map((obstacle) => {
    const { x, y, z, unitSize, yaw, start } = obstacle;
    return {
      obstacle,
      alpha: alpha * clamp((clock - start) / FADE_IN, 0, 1),
      x,
      y: -y - (z - 0.75 * unitSize) * LEAN,
      turn: joinTurns(TILT, turnAbout(UP, yaw)),
      floor: -z / unitSize
    };
  });
}

// src/obstacle-mesh.js
var MATERIALS = { leather: 0, gold: 1, pages: 2, stone: 3 };
var [HALF_LENGTH, HALF_WIDTH, HALF_HEIGHT2] = BOOK_SIZE;
var HEIGHT = 2 * HALF_HEIGHT2;
var COVER = 0.09;
var GILT_LEVEL = HEIGHT + 0.012;
var MeshBuilder2 = class {
  constructor() {
    this.triangles = [];
  }
  // Adds a flat outline.
  add(points, color, material, normal) {
    const [a, b, c] = points;
    const own = normal || unit(cross(subtract(b, a), subtract(c, a)));
    for (let i = 1; i < points.length - 1; i++) {
      this.triangles.push({ points: [a, points[i], points[i + 1]], normal: own, color, material });
    }
  }
  // Adds a box without its bottom.
  addBox([x0, x1], [y0, y1], [z0, z1], color, material) {
    const corners = [];
    for (const z of [z0, z1]) for (const y of [y0, y1]) for (const x of [x0, x1]) corners.push([x, y, z]);
    for (const side of [
      [4, 5, 7, 6],
      [0, 1, 5, 4],
      [3, 2, 6, 7],
      [2, 0, 4, 6],
      [1, 3, 7, 5]
    ]) {
      this.add(
        side.map((i) => corners[i]),
        color,
        material
      );
    }
  }
  // Adds gold on the cover, from places as [x, y].
  addGilt(places, normal) {
    this.add(
      places.map(([x, y]) => [x, y, GILT_LEVEL]),
      GILT,
      MATERIALS.gold,
      normal
    );
  }
};
function buildRock(mesh2) {
  const { corners, faces, size } = obstacleHull("rock");
  faces.forEach(({ ring, normal }, i) => {
    const hasMoss = normal[2] > 0.45 && speckle(i, 3, 9) > 0.42;
    const shade = 0.9 + 0.25 * speckle(i, 5, 9);
    const color = hasMoss ? [0.3 * shade, 0.4 * shade, 0.2 * shade] : [0.5 * shade, 0.49 * shade, 0.47 * shade];
    mesh2.add(
      ring.map((corner) => scale(corners[corner], size)),
      color,
      MATERIALS.stone,
      normal
    );
  });
}
function addSpine(mesh2) {
  const steps = 6;
  const pointAt = (step) => {
    const angle = Math.PI * (step / steps - 0.5);
    return [-HALF_LENGTH + 0.1 - Math.cos(angle) * 0.1, HALF_HEIGHT2 + Math.sin(angle) * HALF_HEIGHT2];
  };
  for (let i = 0; i < steps; i++) {
    const [x0, z0] = pointAt(i);
    const [x1, z1] = pointAt(i + 1);
    mesh2.add(
      [
        [x0, HALF_WIDTH, z0],
        [x0, -HALF_WIDTH, z0],
        [x1, -HALF_WIDTH, z1],
        [x1, HALF_WIDTH, z1]
      ],
      BOOK_COVER,
      MATERIALS.leather
    );
  }
}
function addFrame(mesh2) {
  const x = HALF_LENGTH - 0.24;
  const y = HALF_WIDTH - 0.24;
  const width = 0.045;
  const left = -x + 0.12;
  const addBar = (x0, x1, y0, y1) => mesh2.addGilt([
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1]
  ]);
  addBar(left, x, -y, -y + width);
  addBar(left, x, y - width, y);
  addBar(left, left + width, -y, y);
  addBar(x - width, x, -y, y);
  for (const side of [1, -1]) {
    const tip = [HALF_LENGTH, side * HALF_WIDTH];
    const inward = [HALF_LENGTH - 0.5, side * HALF_WIDTH];
    const along = [HALF_LENGTH, side * (HALF_WIDTH - 0.5)];
    mesh2.addGilt(side > 0 ? [tip, inward, along] : [tip, along, inward], UP);
  }
}
function addEmblem(mesh2) {
  const middle2 = 0.06;
  const addRing = (count, outer, inner, offset) => {
    const pointAt = (step, radius) => {
      const angle = (step / count + offset) * TAU;
      return [Math.cos(angle) * radius + middle2, Math.sin(angle) * radius];
    };
    for (let i = 0; i < count; i++) {
      mesh2.addGilt([pointAt(i, inner), pointAt(i, outer), pointAt(i + 1, outer), pointAt(i + 1, inner)], UP);
    }
  };
  addRing(6, 0.82, 0.76, 1 / 12);
  addRing(3, 0.5, 0.42, 0.25);
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3 + 0.25) * TAU;
    const pointAt = (x, y) => [
      Math.cos(angle) * y - Math.sin(angle) * x + middle2,
      Math.sin(angle) * y + Math.cos(angle) * x
    ];
    mesh2.addGilt([pointAt(-0.03, 0.46), pointAt(-0.03, 0.8), pointAt(0.03, 0.8), pointAt(0.03, 0.46)], UP);
  }
}
function buildBook(mesh2) {
  const { leather, pages } = MATERIALS;
  const whole = [-HALF_WIDTH, HALF_WIDTH];
  mesh2.addBox([-HALF_LENGTH, HALF_LENGTH], whole, [0, COVER], BOOK_COVER, leather);
  mesh2.addBox(
    [-HALF_LENGTH + 0.06, HALF_LENGTH - 0.12],
    [-HALF_WIDTH + 0.1, HALF_WIDTH - 0.1],
    [COVER, HEIGHT - COVER],
    BOOK_PAGES,
    pages
  );
  mesh2.addBox([-HALF_LENGTH + 0.1, HALF_LENGTH], whole, [HEIGHT - COVER, HEIGHT], BOOK_COVER, leather);
  addSpine(mesh2);
  addFrame(mesh2);
  addEmblem(mesh2);
}
var meshes2 = {};
function obstacleMesh(kind) {
  if (meshes2[kind]) return meshes2[kind];
  const mesh2 = new MeshBuilder2();
  if (kind === "rock") buildRock(mesh2);
  else buildBook(mesh2);
  meshes2[kind] = mesh2.triangles;
  return meshes2[kind];
}

// src/vase.js
var { shake: SHAKE, tip: TIP, pour: POUR, away: AWAY } = VASE_TIMES;
var FADE_IN2 = 140;
var VASE_EMPTY = SHAKE + TIP + POUR;
var VASE_GONE = VASE_EMPTY + AWAY;
var NECK = 1.35;
var OPEN_NECK = 0.95;
function wallAt(z, give) {
  let i = 0;
  while (i < VASE_WALL.length - 2 && z > VASE_WALL[i + 1][0]) i++;
  const [low, radiusBelow] = VASE_WALL[i];
  const [high, radiusAbove] = VASE_WALL[i + 1];
  const slope = (radiusAbove - radiusBelow) / (high - low);
  const radius = radiusBelow + slope * (clamp(z, 0, VASE_HEIGHT) - low);
  if (z <= NECK || radius >= OPEN_NECK) return [radius, slope];
  return [radius + (OPEN_NECK - radius) * give, slope * (1 - give)];
}
function makeVase(goal, side, dieRadius, count) {
  const radius = dieRadius * Math.max(2.45, 1.08 * Math.cbrt(2 * count));
  return {
    x: clamp(goal.x - side * (radius * 2.75 + dieRadius * 2), radius * 0.6, stage.width - radius * 0.6),
    y: goal.y,
    side,
    radius,
    height: radius * VASE_HEIGHT,
    phase: Math.random() * 6
  };
}
function vasePose({ x, y, side, radius, phase }, time) {
  const rattle = Math.sin(Math.PI * clamp(time / SHAKE, 0, 1));
  const tipped = smooth(clamp((time - SHAKE) / TIP, 0, 1));
  const beat = time / 1e3 * TAU * 3.4;
  const emptied = clamp((time - SHAKE - TIP) / POUR, 0, 1);
  const jog = Math.sin(emptied * TAU * 2) * (emptied < 1 ? 0.1 : 0);
  return {
    place: [
      x + side * (Math.sin(beat) * rattle * 0.2 + tipped * 0.3) * radius,
      y + Math.cos(beat * 0.93 + phase) * rattle * 0.1 * radius,
      radius * (0.4 + Math.abs(Math.sin(beat * 0.5)) * rattle * 0.25 + tipped * 2.05)
    ],
    turn: turnAbout([0, 1, 0], side * (0.42 + tipped * 1.62 + Math.sin(beat + 0.6) * rattle * 0.13 + jog))
  };
}
function touchVase(contacts, body, time) {
  const { vase } = body;
  const now = vasePose(vase, time);
  const before = vasePose(vase, time - 1e3 / STEPS);
  const home = turnBack(now.turn);
  const near = 0.06 * body.radius;
  const give = clamp((time - SHAKE - TIP * 0.6) / 900, 0, 1);
  if (rotate(home, subtract(body.place, now.place))[2] > vase.height + 0.1 * body.radius) {
    body.vase = null;
    body.leftVaseAt = time;
    return;
  }
  const { points } = body;
  for (let i = 0; i < points.length; i += 3) {
    const point = [points[i] + body.place[0], points[i + 1] + body.place[1], points[i + 2] + body.place[2]];
    const inside = rotate(home, subtract(point, now.place));
    const away = Math.hypot(inside[0], inside[1]);
    const [radius, slope] = wallAt(inside[2] / vase.radius, give);
    const steepness = Math.hypot(1, slope);
    const depth2 = (away - radius * vase.radius) / steepness;
    const isAtWall = inside[2] < vase.height && away > 1e-6 && depth2 > -near;
    const isAtFoot = inside[2] < near;
    if (!isAtWall && !isAtFoot) continue;
    const speed = scale(subtract(point, add(before.place, rotate(before.turn, inside))), STEPS);
    if (isAtWall) {
      const normal = [-inside[0] / away / steepness, -inside[1] / away / steepness, slope / steepness];
      touch(contacts, body, null, ...point, ...rotate(now.turn, normal), depth2, SMOOTH * 0.6, 0.2, ...speed);
    }
    if (isAtFoot) {
      touch(
        contacts,
        body,
        null,
        ...point,
        ...rotate(now.turn, [0, 0, 1]),
        -inside[2],
        SMOOTH,
        0.2,
        ...speed
      );
    }
  }
}
function vaseNow(vase) {
  const time = table.clock - vase.start;
  const { place, turn: turn2 } = vasePose(vase, time);
  const fading = 1 - clamp((time - VASE_EMPTY) / AWAY, 0, 1);
  return {
    place,
    turn: turn2,
    radius: vase.radius,
    x: place[0],
    y: -place[1] - place[2] * LEAN,
    alpha: time < 0 ? 0 : Math.min(1, time / FADE_IN2) * fading
  };
}
function profile() {
  const rows = 19;
  const [[bottom]] = VASE_PROFILE;
  const radiusAt = (k) => VASE_PROFILE[Math.max(0, Math.min(VASE_PROFILE.length - 1, k))][1];
  const wall = Array.from({ length: rows }, (_, i) => {
    const z = bottom + i * (VASE_HEIGHT - bottom) / (rows - 1);
    let k = 0;
    while (k < VASE_PROFILE.length - 2 && z > VASE_PROFILE[k + 1][0]) k++;
    const t = (z - VASE_PROFILE[k][0]) / (VASE_PROFILE[k + 1][0] - VASE_PROFILE[k][0]);
    const [a, b, c, d] = [radiusAt(k - 1), radiusAt(k), radiusAt(k + 1), radiusAt(k + 2)];
    const radius = 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    return [radius, z];
  });
  return VASE_FOOT.concat(wall);
}
var SEGMENTS = 48;
var mesh = null;
function vaseMesh() {
  if (mesh) return mesh;
  const rows = profile();
  const points = [];
  const quads = [];
  rows.forEach(([radius, z], i) => {
    const below = rows[Math.max(0, i - 1)];
    const above = rows[Math.min(rows.length - 1, i + 1)];
    const size = Math.hypot(above[0] - below[0], above[1] - below[1]);
    const outward = (above[1] - below[1]) / size;
    const upward = -(above[0] - below[0]) / size;
    for (let k = 0; k <= SEGMENTS; k++) {
      const angle = k / SEGMENTS * TAU;
      const x = Math.cos(angle);
      const y = Math.sin(angle);
      points.push({ place: [x * radius, y * radius, z], normal: [x * outward, y * outward, upward] });
    }
  });
  for (let i = 0; i < rows.length - 1; i++) {
    for (let k = 0; k < SEGMENTS; k++) {
      const first = i * (SEGMENTS + 1) + k;
      quads.push([first, first + 1, first + SEGMENTS + 2, first + SEGMENTS + 1]);
    }
  }
  mesh = { points, quads };
  return mesh;
}

// src/canvas-draw.js
var isGilt = (z) => z > 2.5 || z < 0.1 || Math.abs(z - 2.12) < 0.07;
function drawVase2D(ctx, ratio, vase, isFarSide) {
  const { points, quads } = vaseMesh();
  const turn2 = joinTurns(TILT, vase.turn);
  const places = points.map(({ place }) => {
    const [x, y] = rotate(turn2, place);
    return [(vase.x + x * vase.radius) * ratio, (vase.y - y * vase.radius) * ratio];
  });
  for (const ids of quads) {
    const first = points[ids[0]];
    const normal = rotate(turn2, first.normal);
    if (normal[2] > 0 === isFarSide) continue;
    const hasGold = isGilt(first.place[2]);
    const light = 0.55 + 0.7 * Math.max(0, dot(normal, LIGHT));
    const strength = hasGold ? 0.9 : 0.24 + 0.4 * Math.pow(1 - Math.abs(normal[2]), 2);
    tracePath(
      ctx,
      ids.map((id) => places[id])
    );
    ctx.fillStyle = cssColor(
      (hasGold ? GILT : VASE_GLASS).map((part) => part * light + 0.12),
      vase.alpha * strength
    );
    ctx.fill();
  }
}
function drawObstacle2D(ctx, ratio, { obstacle, alpha, x, y, turn: turn2, floor }) {
  obstacleMesh(obstacle.kind).map(({ points, normal, color, material }) => {
    const places = points.map((point) => rotate(turn2, [point[0], point[1], Math.max(point[2], floor)]));
    const depth2 = sumBy(places, (place) => place[2]) + (material === MATERIALS.gold ? 1 : 0);
    return { places, normal: rotate(turn2, normal), color, depth: depth2 };
  }).filter(({ normal }) => normal[2] > 0).sort((a, b) => a.depth - b.depth).forEach(({ places, normal, color }) => {
    const light = 0.45 + 0.75 * Math.max(0, dot(normal, LIGHT));
    const shade = cssColor(
      color.map((part) => part * light),
      alpha
    );
    tracePath(
      ctx,
      places.map((place) => [
        (x + place[0] * obstacle.unitSize) * ratio,
        (y - place[1] * obstacle.unitSize) * ratio
      ])
    );
    ctx.fillStyle = shade;
    ctx.strokeStyle = shade;
    ctx.lineWidth = 0.6;
    ctx.fill();
    ctx.stroke();
  });
}
function drawFrame2D(items) {
  const { ctx, canvas, ratio } = stage;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const vases = table.vases.map(vaseNow);
  const drawDice = (item) => () => drawDie2D(ctx, ratio, item);
  const obstacles = (table.obstacles ? obstaclesNow() : []).map((item) => ({
    draw: () => drawObstacle2D(ctx, ratio, item),
    depth: item.obstacle.kind === "book" ? -Infinity : -item.obstacle.y
  }));
  const outside = items.filter(({ die: die2 }) => !isInVase(die2)).map((item) => ({ draw: drawDice(item), depth: item.die.y }));
  for (const { draw } of obstacles.concat(outside).sort((a, b) => a.depth - b.depth)) draw();
  for (const vase of vases) drawVase2D(ctx, ratio, vase, true);
  for (const item of items) if (isInVase(item.die)) drawDie2D(ctx, ratio, item);
  for (const vase of vases) drawVase2D(ctx, ratio, vase, false);
}

// src/page-code.js
var depth = 0;
var postponed = [];
function report(error) {
  setTimeout(() => {
    throw error;
  });
}
function runPageCode(work) {
  depth += 1;
  try {
    work();
  } catch (error) {
    report(error);
  } finally {
    depth -= 1;
  }
}
function callPage(callback, ...values) {
  if (callback) runPageCode(() => callback(...values));
}
var sendEvent = (target2, event) => runPageCode(() => target2.dispatchEvent(event));
var isInPageCode = () => depth > 0;
function postpone(owner, isAuto, work) {
  const item = { owner, isAuto, work, timer: 0 };
  item.timer = setTimeout(() => {
    postponed = postponed.filter((other) => other !== item);
    work();
  });
  postponed.push(item);
}
function takePostponed(isWanted) {
  const taken = postponed.filter(isWanted);
  postponed = postponed.filter((item) => !taken.includes(item));
  for (const { timer: timer2 } of taken) clearTimeout(timer2);
  return taken;
}
function runPostponed(isWanted) {
  for (const { work } of takePostponed(isWanted)) work();
}
function dropPostponed(owner) {
  takePostponed((item) => item.owner === owner);
}

// src/paths.js
var STEP_SIZE = 7;
var lastStep = (path) => path.steps.length / STEP_SIZE - 1;
function pathAt(path, time) {
  const { steps, from } = path;
  const last = lastStep(path);
  const x = clamp((time - from) * STEPS / 1e3, 0, last);
  const i = Math.min(Math.floor(x), Math.max(0, last - 1));
  const share = x - i;
  const a = i * STEP_SIZE;
  const b = Math.min(last, i + 1) * STEP_SIZE;
  let cosine = 0;
  for (let k = 3; k < STEP_SIZE; k++) cosine += steps[a + k] * steps[b + k];
  const way = cosine < 0 ? -1 : 1;
  const between = (k) => steps[a + k] + (steps[b + k] - steps[a + k]) * share;
  const turned = (k) => steps[a + k] + (steps[b + k] * way - steps[a + k]) * share;
  return {
    place: [between(0), between(1), between(2)],
    turn: cleanTurn([turned(3), turned(4), turned(5), turned(6)])
  };
}

// src/sound.js
var CLICK_LENGTH = 0.045;
var CLICK_PAUSE = 28;
var audio = null;
var lastClick = 0;
function wakeAudio(context) {
  if (context.state !== "running") context.resume().catch(() => {
  });
}
function audioContext() {
  if (audio) return audio;
  try {
    audio = new root.AudioContext();
  } catch (error) {
    audio = null;
  }
  return audio;
}
function closeAudio() {
  if (audio) audio.close().catch(() => {
  });
  audio = null;
}
function maySound() {
  const { navigator } = root;
  return !navigator || !navigator.userActivation || navigator.userActivation.hasBeenActive;
}
function playClick(strength, size) {
  const now = Date.now();
  if (!root.AudioContext || now - lastClick < CLICK_PAUSE || !maySound()) return;
  lastClick = now;
  try {
    const context = audioContext();
    if (context.state !== "running") {
      wakeAudio(context);
      return;
    }
    const length2 = Math.floor(context.sampleRate * CLICK_LENGTH);
    const buffer = context.createBuffer(1, length2, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < length2; i++) samples[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length2, 6);
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const volume = context.createGain();
    source.buffer = buffer;
    filter.type = "bandpass";
    filter.Q.value = 2.5;
    filter.frequency.value = (2600 + Math.random() * 900) * Math.sqrt(44 / size);
    volume.gain.value = 0.5 * strength;
    source.connect(filter).connect(volume).connect(context.destination);
    source.start();
  } catch (error) {
    audio = null;
  }
}

// src/webgl-dice-mesh.js
var squareIds = (first) => [first, first + 1, first + 2, first, first + 2, first + 3];
function heartOf(ring, normal) {
  const sides = ring.map((corner, i) => ({
    corner,
    inward: cross(normal, unit(subtract(ring[(i + 1) % ring.length], corner)))
  }));
  const distancesFrom = (point) => sides.map(({ corner, inward }) => dot(subtract(point, corner), inward));
  let center = centerOf(ring);
  let step = 0.1;
  for (let i = 0; i < 300; i++) {
    const distances2 = distancesFrom(center);
    const nearest = Math.min(...distances2);
    const next = add(center, scale(sides[distances2.indexOf(nearest)].inward, step));
    if (Math.min(...distancesFrom(next)) > nearest) center = next;
    else step *= 0.85;
  }
  const distances = distancesFrom(center);
  return { center, distances, inner: Math.min(...distances) };
}
var BodyBuilder = class {
  constructor({ points, normals }) {
    this.points = [];
    this.ids = [];
    points.forEach((point, i) => this.points.push(...point, ...normals[i], 0));
  }
  // Adds a part of an edge or a corner.
  addRound(ids) {
    for (let i = 1; i < ids.length - 1; i++) this.ids.push(ids[0], ids[i], ids[i + 1]);
  }
  // Adds a flat face as triangles around its middle.
  addFace(ring, normal, { center, distances, inner }) {
    ring.forEach((corner, i) => {
      const first = this.points.length / 7;
      const next = ring[(i + 1) % ring.length];
      this.points.push(...corner, ...normal, 0, ...next, ...normal, 0);
      this.points.push(...center, ...normal, distances[i] / inner);
      this.ids.push(first, first + 1, first + 2);
    });
  }
};
function addLace({ points, ids }, ring, normal, { center, inner }) {
  ring.forEach((corner, i) => {
    const toward = (other) => unit(subtract(other, corner));
    const along = toward(ring[(i + 1) % ring.length]);
    const axis = unit(add(along, toward(ring[(i + ring.length - 1) % ring.length])));
    const side = cross(normal, axis);
    const cosine = dot(along, axis);
    const slope = Math.sqrt(1 - cosine ** 2) / cosine;
    const far = length(subtract(center, corner));
    const reach = Math.max(0.42 * far, far - 0.66 * inner);
    const halfWidth = reach * Math.min(slope, 1.05);
    const raised = add(corner, scale(normal, 8e-4));
    ids.push(...squareIds(points.length / 8));
    for (const [x, y] of [
      [0, -1],
      [1, -1],
      [1, 1],
      [0, 1]
    ]) {
      const place = add(add(raised, scale(axis, x * reach)), scale(side, y * halfWidth));
      points.push(...place, ...normal, x, (y + 1) / 2);
    }
  });
}
function addLabels({ points, ids }, { normal, labels }) {
  const size = 1 / CELLS;
  const inset = size * 0.01;
  for (const label of labels) {
    if (!label.text) continue;
    const cell = cellOfText(label.text);
    const left = cell % CELLS * size;
    const top = Math.floor(cell / CELLS) * size;
    const half = label.size / 2;
    const raised = add(label.center, scale(normal, 15e-4));
    ids.push(...squareIds(points.length / 11));
    for (const [x, y] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1]
    ]) {
      const place = add(raised, add(scale(label.right, x * half), scale(label.up, y * half)));
      points.push(...place, ...normal);
      points.push(
        left + (x < 0 ? inset : size - inset),
        top + (y > 0 ? inset : size - inset),
        ...label.center
      );
    }
  }
}
function buildMeshes(gl, kind) {
  const mesh2 = meshOf(kind, "fine");
  const { shape } = solidOf(kind);
  const body = new BodyBuilder(mesh2);
  const lace = { points: [], ids: [] };
  const decal = { points: [], ids: [] };
  let inner = 1;
  for (const { ids, normal, flat } of mesh2.polygons) {
    if (!flat) {
      body.addRound(ids);
      continue;
    }
    const ring = ids.map((id) => mesh2.points[id]);
    const heart = heartOf(ring, normal);
    ({ inner } = heart);
    body.addFace(ring, normal, heart);
    const hasNumbersInCorners = shape === 4 || shape === "prism" && ring.length === 4;
    if (!hasNumbersInCorners) addLace(lace, ring, normal, heart);
  }
  for (const face of mesh2.faces) addLabels(decal, face);
  const surface = [
    ["aPosition", 3],
    ["aNormal", 3]
  ];
  const picture = [...surface, ["aPicture", 2]];
  return {
    inner,
    body: createMesh(gl, [...surface, ["aRim", 1]], body.points, body.ids),
    lace: createMesh(gl, picture, lace.points, lace.ids),
    decal: createMesh(gl, [...picture, ["aLabel", 3]], decal.points, decal.ids)
  };
}
function diceMeshOf({ gl, dice }, kind) {
  if (!dice[kind]) dice[kind] = buildMeshes(gl, kind);
  return dice[kind];
}

// src/webgl-dice.js
var NO_TILT = [1, 0, 0, 0, 1, 0, 0, 0, 1];
var NO_TRIM = [0, 0, 0, 0];
var STRIKE_FROM2 = 0.25;
function bindTexture(gl, program, name, texture, unit2) {
  gl.activeTexture(gl.TEXTURE0 + unit2);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  program.set({ [name]: unit2 });
}
function drawQuadGL({ gl, quad }, program, uniforms) {
  program.use(uniforms);
  gl.disable(gl.CULL_FACE);
  program.draw(quad, gl.TRIANGLE_STRIP);
  gl.enable(gl.CULL_FACE);
}
function wrapTexture({ gl, wraps: wraps2 }, name) {
  const picture = wrapPicture(name, LOOKS[name]);
  if (wraps2.version !== looksVersion()) {
    for (const texture of Object.values(wraps2.textures)) gl.deleteTexture(texture);
    wraps2.textures = {};
    wraps2.version = looksVersion();
  }
  if (!picture) return null;
  if (!wraps2.textures[name]) {
    gl.activeTexture(gl.TEXTURE1);
    wraps2.textures[name] = createTexture(gl, picture.canvas);
  }
  return { texture: wraps2.textures[name], scale: picture.scale };
}
function drawShadowGL(renderer, frame, die2, alpha, { radius, shadow, lift }) {
  const { tint } = die2;
  const light = tint.colorBlind ? [0, 0, 0] : tint.body.map((part, i) => Math.min(1, part + tint.glow[i]) * (1 - grayOf(die2)));
  drawQuadGL(renderer, renderer.programs.shadow, {
    uView: frame.view,
    uCenter: [shadow.x, shadow.y],
    uLevel: -viewDepth(-die2.y - die2.radius * 0.8, die2.below + die2.radius * 0.1) / DEPTH,
    uSize: [shadow.radius, radius * (0.36 - 0.1 * lift)],
    uBody: light,
    uAlpha: alpha * (1 - 0.55 * lift) * die2.ground * pouredShare(die2),
    uLift: lift
  });
}
var depthOf = (die2, height, ratio) => [
  viewDepth(-die2.y, die2.height + (die2.sits || height)) * ratio,
  1 / (DEPTH * ratio)
];
function drawCreasesGL(renderer, program, die2, matrix, radius) {
  const { gl } = renderer;
  const points = [];
  const half = creaseWidth(radius) / 2;
  eachCrease(die2.kind, matrix, radius, (x0, y0, x1, y1) => {
    const k = half / (Math.hypot(x1 - x0, y1 - y0) || 1);
    const dx = (y1 - y0) * k;
    const dy = (x0 - x1) * k;
    const from = [x0 + dx, -y0 - dy];
    const fromOther = [x0 - dx, -y0 + dy];
    const to = [x1 + dx, -y1 - dy];
    const toOther = [x1 - dx, -y1 + dy];
    points.push(...from, ...fromOther, ...to, ...to, ...fromOther, ...toOther);
  });
  if (!points.length) return;
  if (!renderer.lines) renderer.lines = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, renderer.lines);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STREAM_DRAW);
  program.set({ uTurn: NO_TILT, uRadius: 1, uIsLine: 1, uBase: die2.tint.line });
  gl.disable(gl.CULL_FACE);
  program.draw({
    points: renderer.lines,
    count: points.length / 2,
    stride: 2,
    fields: [["aPosition", 2, 0]]
  });
  gl.enable(gl.CULL_FACE);
}
function drawColorBlindGL(renderer, frame, die2, alpha, { radius, x, y }) {
  const { gl } = renderer;
  const program = colorBlindProgram(renderer);
  const { tint } = die2;
  const { text, room } = readingOf(die2, radius);
  const { body } = diceMeshOf(renderer, die2.kind);
  const matrix = matrixOf(joinTurns(TILT, die2.turn));
  gl.cullFace(gl.BACK);
  program.use({
    uTurn: matrix,
    uCenter: [x, y],
    uView: frame.view,
    uPerspective: PERSPECTIVE,
    uDepth: depthOf(die2, room / frame.ratio, frame.ratio),
    uPlace: [x, gl.drawingBufferHeight - y, room, alpha],
    uIsLine: 0,
    uCells: [cellOfText(text), cellOfMark(tint)]
  });
  bindTexture(gl, program, "uPictures", renderer.numbers, 0);
  const edge = Math.max(1.4, radius * 0.045);
  for (const [size, base, ink] of [
    [radius + 2 * edge, tint.rim, tint.rim],
    [radius + edge, tint.ink, tint.ink],
    [radius, tint.body, tint.ink]
  ]) {
    program.set({ uRadius: size, uBase: base, uInk: ink });
    program.draw(body);
  }
  drawCreasesGL(renderer, program, die2, matrix, radius);
}
function drawBodyGL(renderer, die2, common, mesh2, radius) {
  const { tint } = die2;
  const { gl, programs, numbers } = renderer;
  const wrap = wrapTexture(renderer, tint.name);
  programs.body.use(common);
  programs.body.set({
    uGlow: tint.glow,
    uFrost: tint.frost,
    uWrapScale: wrap ? wrap.scale : 0,
    uTrim: tint.trim ? [...tint.trim, tint.trimWidth] : NO_TRIM,
    uPixel: 0.8 / (radius * mesh2.inner),
    uFacets: tint.facets
  });
  bindTexture(gl, programs.body, "uWrap", wrap ? wrap.texture : numbers, 1);
  programs.body.draw(mesh2.body);
}
function drawLaceGL({ gl, programs, lace }, die2, common, mesh2) {
  programs.lace.use(common);
  programs.lace.set({ uInk: die2.tint.trim });
  bindTexture(gl, programs.lace, "uPictures", lace, 0);
  programs.lace.draw(mesh2.lace);
}
function drawLabelsGL({ gl, programs, numbers }, die2, common, mesh2, rest) {
  programs.decal.use(common);
  programs.decal.set({
    uInk: die2.tint.ink,
    uHalo: die2.tint.halo,
    uUp: rotate(TILT, topOf(die2)),
    uTopLevel: die2.topLevel,
    uRest: rest
  });
  bindTexture(gl, programs.decal, "uPictures", numbers, 0);
  programs.decal.draw(mesh2.decal);
}
function drawGlassGL(renderer, frame, die2, alpha, rest, { radius, x, y }) {
  const { gl } = renderer;
  const { tint, kind } = die2;
  const mesh2 = diceMeshOf(renderer, kind);
  const common = {
    uGray: grayOf(die2),
    uTurn: matrixOf(joinTurns(TILT, die2.turn)),
    uCenter: [x, y],
    uRadius: radius,
    uView: frame.view,
    uPerspective: PERSPECTIVE,
    uBody: tint.body,
    uAlpha: alpha,
    uDepth: depthOf(die2, solidOf(kind).innerRadius * die2.radius * bulkOf(kind), frame.ratio)
  };
  for (const uBack of [1, 0]) {
    gl.cullFace(uBack ? gl.FRONT : gl.BACK);
    common.uBack = uBack;
    drawBodyGL(renderer, die2, common, mesh2, radius);
    if (tint.filigree) drawLaceGL(renderer, die2, common, mesh2);
    drawLabelsGL(renderer, die2, common, mesh2, rest);
  }
}
function drawDieGL(renderer, frame, { die: die2, alpha, rest }) {
  const place = placeOnCanvas(die2, frame.ratio, pouredShare(die2));
  drawShadowGL(renderer, frame, die2, alpha, place);
  if (die2.tint.colorBlind) drawColorBlindGL(renderer, frame, die2, alpha, place);
  else drawGlassGL(renderer, frame, die2, alpha, rest, place);
  const gray = grayOf(die2);
  if (gray <= STRIKE_FROM2) return;
  drawQuadGL(renderer, renderer.programs.strike, {
    uView: frame.view,
    uCenter: [place.x, place.y],
    uSize: [place.radius, -place.radius],
    uLevel: -1,
    uPixel: 0.8 / place.radius,
    uGrow: (gray - STRIKE_FROM2) / (1 - STRIKE_FROM2),
    uAlpha: alpha
  });
}

// src/webgl-items.js
var FAR_PERSPECTIVE = 60;
var SHADOW_SIZES = [1.02, 1.07, 1.13, 1.2];
function vaseBuffers(renderer) {
  if (!renderer.vase) {
    const { points, quads } = vaseMesh();
    renderer.vase = createMesh(
      renderer.gl,
      [
        ["aPosition", 3],
        ["aNormal", 3]
      ],
      points.flatMap(({ place, normal }) => [...place, ...normal]),
      quads.flatMap(([a, b, c, d]) => [a, b, c, a, c, d])
    );
  }
  return renderer.vase;
}
function drawVaseShadowGL(renderer, frame, { place, turn: turn2, radius, alpha }) {
  const { view, ratio } = frame;
  const size = radius * ratio;
  const middle2 = add(place, rotate(turn2, [0, 0, 1.1 * radius]));
  drawQuadGL(renderer, renderer.programs.shadow, {
    uView: view,
    uCenter: [middle2[0] * ratio + size * 0.35, (-middle2[1] + middle2[2] * 0.25) * ratio + size * 0.3],
    uSize: [size * 1.5, size],
    uBody: VASE_GLASS,
    uAlpha: alpha * 0.8,
    uLift: 0.6,
    uLevel: -viewDepth(middle2[1], 0) / DEPTH
  });
}
function drawVaseGL(renderer, frame, vase, isFarSide) {
  const { gl, programs } = renderer;
  const { view, ratio } = frame;
  const { place, turn: turn2, radius, x, y, alpha } = vase;
  if (isFarSide) drawVaseShadowGL(renderer, frame, vase);
  gl.cullFace(isFarSide ? gl.FRONT : gl.BACK);
  programs.vase.use({
    uTurn: matrixOf(joinTurns(TILT, turn2)),
    uCenter: [x * ratio, y * ratio],
    uRadius: radius * ratio,
    uView: view,
    uPerspective: FAR_PERSPECTIVE,
    uDepth: [viewDepth(place[1], place[2]) * ratio, 1 / (DEPTH * ratio)],
    uBody: VASE_GLASS,
    uAlpha: alpha,
    uBack: isFarSide ? 1 : 0
  });
  programs.vase.draw(vaseBuffers(renderer));
}
function obstacleBuffers({ gl, obstacles }, kind) {
  if (!obstacles[kind]) {
    obstacles[kind] = createMesh(
      gl,
      [
        ["aPosition", 3],
        ["aNormal", 3],
        ["aColor", 3],
        ["aMaterial", 1]
      ],
      obstacleMesh(kind).flatMap(
        ({ points, normal, color, material }) => points.flatMap((point) => [...point, ...normal, ...color, material])
      )
    );
  }
  return obstacles[kind];
}
var flattened = (matrix) => matrix.slice(0, 6).concat(0, 0, 0);
function drawObstacleShadowGL(renderer, frame, { obstacle, alpha, x, turn: turn2, floor }, size) {
  const { ratio } = frame;
  const { y, unitSize, kind } = obstacle;
  const { obstacle: program } = renderer.programs;
  program.set({
    uTurn: flattened(matrixOf(turn2)),
    uRadius: unitSize * ratio * size,
    uShadow: 1,
    uAlpha: alpha * 0.09,
    uFloor: floor,
    uCenter: [(x + 0.16 * unitSize) * ratio, (-y + 0.5 * unitSize) * ratio],
    uDepth: [viewDepth(y, 0) * ratio, 1 / (DEPTH * ratio)]
  });
  program.draw(obstacleBuffers(renderer, kind));
}
function drawObstacleGL(renderer, frame, { obstacle, alpha, x, y, turn: turn2, floor }) {
  const { ratio } = frame;
  const { unitSize, kind } = obstacle;
  const { obstacle: program } = renderer.programs;
  program.set({
    uTurn: matrixOf(turn2),
    uRadius: unitSize * ratio,
    uShadow: 0,
    uAlpha: alpha,
    uFloor: floor,
    uCenter: [x * ratio, y * ratio],
    uDepth: [viewDepth(obstacle.y, obstacle.z) * ratio, 1 / (DEPTH * ratio)]
  });
  program.draw(obstacleBuffers(renderer, kind));
}
function drawObstaclesGL(renderer, frame) {
  const { gl, programs } = renderer;
  const obstacles = obstaclesNow();
  programs.obstacle.use({ uView: frame.view });
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.depthMask(false);
  gl.enable(gl.CULL_FACE);
  gl.cullFace(gl.BACK);
  for (const size of SHADOW_SIZES) {
    for (const item of obstacles) drawObstacleShadowGL(renderer, frame, item, size);
  }
  gl.depthMask(true);
  gl.disable(gl.CULL_FACE);
  for (const item of obstacles) drawObstacleGL(renderer, frame, item);
  gl.enable(gl.CULL_FACE);
  gl.depthMask(false);
}

// src/webgl-draw.js
function drawFrameGL(items) {
  const { renderer, canvas, ratio } = stage;
  const { gl } = renderer;
  const frame = { view: [canvas.width, canvas.height], ratio };
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.disable(gl.DEPTH_TEST);
  gl.depthMask(true);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const vases = table.vases.map(vaseNow).filter(({ alpha }) => alpha > 0);
  if (table.obstacles) drawObstaclesGL(renderer, frame);
  const drawDice = (dice) => dice.forEach((item) => drawDieGL(renderer, frame, item));
  if (!vases.length) {
    drawDice(items);
    return;
  }
  drawDice(items.filter(({ die: die2 }) => !isInVase(die2)));
  for (const vase of vases) drawVaseGL(renderer, frame, vase, true);
  drawDice(items.filter(({ die: die2 }) => isInVase(die2)));
  for (const vase of vases) drawVaseGL(renderer, frame, vase, false);
}

// src/animation.js
var FLIGHT = 380;
var LONGEST_GAP = 2;
var DIM_TIME = 350;
var isRunning = false;
var lastFrame = null;
var rushes = 0;
var isRushing = () => rushes > 0;
function followPath(die2) {
  const { place, turn: turn2 } = pathAt(die2.path, table.clock);
  die2.x = place[0];
  die2.y = -place[1];
  die2.height = place[2] - die2.sits;
  die2.turn = turn2;
  die2.below = die2.height > 0 ? groundUnder(die2.x, -die2.y, place[2]) : 0;
  die2.isStill = table.clock >= die2.rest;
}
function followPaths() {
  for (const die2 of table.dice) if (!die2.isFlying) followPath(die2);
}
function tellLanded(die2) {
  if (die2.hasLanded) return;
  die2.hasLanded = true;
  die2.onLand();
}
function flyToSlot(die2, time) {
  if (!die2.isFlying) {
    const { x, y, height, radius: radius2, turn: turn2 } = die2;
    die2.takeoff = { x, y, height, radius: radius2 };
    die2.up = topOf(die2);
    die2.pose = turn2;
    die2.isFlying = true;
  }
  const { takeoff } = die2;
  const t = Math.min(1, time / FLIGHT);
  const share = smooth(t);
  const box = die2.slot.getBoundingClientRect();
  const radius = box.width / 2 / traitsOf(die2.kind).scale * 0.96;
  die2.x = takeoff.x + (box.left + box.width / 2 - takeoff.x) * share;
  die2.y = takeoff.y + (box.top + box.height / 2 - takeoff.y) * share;
  die2.radius = takeoff.radius + (radius - takeoff.radius) * share;
  die2.height = takeoff.height * (1 - share);
  die2.below *= 1 - share;
  die2.turn = turnBetween(die2.pose, die2.flatPose, share);
  die2.ground = 1 - share;
  if (t > 0.85) tellLanded(die2);
  if (t >= 1) die2.isOver = true;
}
function leaveTable(die2) {
  const resting = table.clock - die2.rest;
  if (resting < 0) return;
  if (!die2.slot) {
    tellLanded(die2);
    if (resting >= die2.hold + (die2.isSudden ? 0 : FADE)) die2.isOver = true;
    return;
  }
  if (resting < die2.hold) return;
  if (!die2.slot.isConnected) {
    die2.isOver = true;
    die2.onRemoved();
    return;
  }
  flyToSlot(die2, resting - die2.hold);
}
function playSounds() {
  const { sounds, clock } = table;
  while (sounds.length && sounds[0].time <= clock) {
    const { time, strength, size } = sounds.shift();
    if (clock - time < 120) playClick(strength, size);
  }
}
function startFrames() {
  if (isRunning) return;
  isRunning = true;
  lastFrame = null;
  root.requestAnimationFrame(runFrame);
}
function stopFrames() {
  isRunning = false;
  lastFrame = null;
}
function runFrame(now) {
  if (!stage || !table.dice.length) {
    stopFrames();
    return;
  }
  const seconds = lastFrame === null ? 1 / 60 : clamp((now - lastFrame) / 1e3, 0, LONGEST_GAP);
  lastFrame = now;
  table.clock += seconds * table.pace * 1e3;
  followPaths();
  playSounds();
  for (const die2 of table.dice.slice()) if (!die2.isOver) leaveTable(die2);
  table.dice = table.dice.filter((die2) => !die2.isOver);
  table.vases = table.vases.filter(
    ({ start, batch }) => table.clock < start + VASE_GONE + 300 && table.dice.some((die2) => die2.batch === batch)
  );
  paintFrame();
  if (table.dice.length) {
    root.requestAnimationFrame(runFrame);
    return;
  }
  table.obstacles = null;
  stopFrames();
  releaseStage();
}
function alphaOf(die2) {
  const resting = table.clock - die2.rest;
  let alpha = Math.min(1, 0.2 + (table.clock - die2.start) / 90);
  if (resting > 0 && !die2.slot && !die2.isSudden) alpha *= 1 - clamp((resting - die2.hold) / FADE, 0, 1);
  if (resting > 0 && die2.isDropped && !die2.tint.colorBlind) alpha *= Math.max(0.78, 1 - resting / 1500);
  if (die2.isFlying) {
    alpha *= 1 - clamp((resting - die2.hold - FLIGHT * 0.85) / (FLIGHT * 0.15), 0, 1) * 0.9;
  }
  return alpha;
}
function paintFrame() {
  if (!stage) return;
  const items = table.dice.map((die2) => ({
    die: die2,
    alpha: alphaOf(die2),
    rest: clamp((table.clock - die2.rest) / DIM_TIME, 0, 1)
  })).sort((a, b) => a.die.y + 2 * a.die.height - b.die.y - 2 * b.die.height);
  try {
    if (stage.renderer) drawFrameGL(items);
    else if (stage.ctx) drawFrame2D(items);
  } catch (error) {
    giveUp();
  }
}
function giveUp() {
  const { dice } = table;
  table.dice = [];
  clearTable();
  closeStage();
  for (const die2 of dice) {
    die2.isOver = true;
    tellLanded(die2);
  }
}
function clearIfEmpty() {
  if (table.dice.length || !stage) return;
  clearTable();
  paintFrame();
  releaseStage();
}
function landDice(isWanted = () => true) {
  const wanted = table.dice.filter(isWanted);
  if (!wanted.length) return;
  table.dice = table.dice.filter((die2) => !wanted.includes(die2));
  rushes += 1;
  try {
    for (const die2 of wanted) {
      die2.isOver = true;
      tellLanded(die2);
    }
  } finally {
    rushes -= 1;
  }
  clearIfEmpty();
}
function finishNow(isWanted = () => true) {
  runPostponed(isWanted);
  landDice(isWanted);
}
function dropDice(owner) {
  dropPostponed(owner);
  const own = table.dice.filter((die2) => die2.owner === owner);
  if (!own.length) return;
  for (const die2 of own) {
    die2.isOver = true;
    die2.hasLanded = true;
  }
  table.dice = table.dice.filter((die2) => die2.owner !== owner);
  clearIfEmpty();
}

// src/auto-queue.js
var BURST = 4800;
var BETWEEN_BURSTS = 1e3;
var BEFORE_FIRST = 250;
var BETWEEN = 350;
var LOOK_AGAIN = 700;
var VISIBLE_SHARE = 0.6;
var queue = [];
var queueTimer = 0;
var burstUntil = 0;
var burstTimer = 0;
var watcher = null;
var watched = /* @__PURE__ */ new WeakMap();
var parked = /* @__PURE__ */ new Set();
var parkTimer = 0;
var isAutoBusy = () => queueTimer !== 0 || queue.length > 0 || table.dice.some(({ isAuto }) => isAuto);
function mayMove(duration) {
  const now = Date.now();
  if (duration > BURST) return false;
  if (now > burstUntil + BETWEEN_BURSTS) {
    burstUntil = now + BURST;
    clearTimeout(burstTimer);
    burstTimer = setTimeout(() => landDice(({ isAuto }) => isAuto), BURST);
  }
  return now + duration <= burstUntil;
}
function unqueue(roll2) {
  queue = queue.filter((other) => other !== roll2);
  parked.delete(roll2);
}
function watch(roll2) {
  if (!root.IntersectionObserver) {
    queue.push(roll2);
    runQueue();
    return;
  }
  watched.set(roll2.element, roll2);
  watcher = watcher || new root.IntersectionObserver(onSight, { threshold: VISIBLE_SHARE });
  watcher.observe(roll2.element);
}
function onSight(entries) {
  for (const { target: target2, isIntersecting } of entries) {
    const roll2 = watched.get(target2);
    if (!roll2) continue;
    unqueue(roll2);
    if (isIntersecting) queue.push(roll2);
  }
  runQueue();
}
function unwatch(roll2) {
  unqueue(roll2);
  watched.delete(roll2.element);
  if (watcher) watcher.unobserve(roll2.element);
}
function park(roll2) {
  parked.add(roll2);
  if (!parkTimer) parkTimer = setTimeout(lookAtParked, LOOK_AGAIN);
}
function lookAtParked() {
  for (const roll2 of parked) {
    if (!roll2.isWaiting()) parked.delete(roll2);
    else if (roll2.isSeen()) {
      parked.delete(roll2);
      queue.push(roll2);
    }
  }
  parkTimer = parked.size ? setTimeout(lookAtParked, LOOK_AGAIN) : 0;
  runQueue();
}
function rollNext(roll2, isQuick) {
  try {
    return roll2.rollItself(isQuick);
  } catch (error) {
    report(error);
    return false;
  }
}
function runQueue() {
  if (queueTimer || !queue.length) return;
  queueTimer = setTimeout(() => {
    let hasMoved = false;
    while (queue.length && !hasMoved) hasMoved = rollNext(queue.shift(), false);
    queueTimer = 0;
    if (!hasMoved) return;
    queueTimer = setTimeout(() => {
      queueTimer = 0;
      runQueue();
    }, BETWEEN);
  }, BEFORE_FIRST);
}
function skip() {
  if (!doc) return;
  burstUntil = Date.now();
  const waiting = queue;
  queue = [];
  for (const roll2 of waiting) rollNext(roll2, true);
  finishNow();
}
whenPageHides(skip);
function stopQueue() {
  for (const timer2 of [parkTimer, queueTimer, burstTimer]) clearTimeout(timer2);
  if (watcher) watcher.disconnect();
  watcher = null;
  watched = /* @__PURE__ */ new WeakMap();
  queue = [];
  parked.clear();
  queueTimer = 0;
  parkTimer = 0;
  burstUntil = 0;
}

// src/color-blind-dice.js
function designFor(sides) {
  const outlines = COLOR_BLIND_OUTLINES;
  const layout = COLOR_BLIND_LAYOUTS[sides === FATE ? 8 : sides] || COLOR_BLIND_LAYOUTS.other;
  return { points: outlines[sides === FATE ? 6 : sides] || outlines[100], layout };
}
function drawDigits(group, text, ink, [middle2, height, room]) {
  const { marks, width } = strokesOf(text);
  const k = height / INKED_HEIGHT;
  const squeezed = Math.min(k, room / width);
  const layer = svgElement(
    "g",
    {
      "class": "kdice-ink",
      "fill": "none",
      "stroke": ink,
      "stroke-width": PEN,
      "stroke-linejoin": "round",
      "stroke-linecap": "round",
      "transform": `translate(12 ${middle2}) scale(${squeezed} ${k}) translate(${-width / 2} ${-HALF_HEIGHT})`
    },
    group
  );
  for (const { x, path } of marks) {
    svgElement("path", { d: path, transform: `translate(${x} 0)` }, layer);
  }
}
function drawColorBlindSVG(element, sides, type, text, isDropped) {
  const { name, mark, body, rim, ink: inkColor } = colorBlindTint(type);
  const { points, layout } = designFor(sides);
  const ink = hexOf(inkColor);
  element.textContent = "";
  element.setAttribute("data-solid", name);
  svgElement(
    "polygon",
    {
      points,
      "fill": hexOf(body),
      "stroke": hexOf(rim),
      "paint-order": "stroke",
      "stroke-width": 3.1,
      "stroke-linejoin": "round",
      "class": "kdice-body"
    },
    element
  );
  svgElement(
    "polygon",
    {
      points,
      "fill": "none",
      "stroke": ink,
      "stroke-width": 1.25,
      "stroke-linejoin": "round",
      "class": "kdice-edge"
    },
    element
  );
  if (mark) {
    const [top, height] = layout.mark;
    const transform = `translate(7 ${top}) scale(1 ${height})`;
    svgElement("path", { d: mark, transform, fill: ink, class: "kdice-mark" }, element);
  }
  if (!text) return;
  const group = svgElement("g", { class: "kdice-num" }, element);
  drawDigits(group, text, ink, mark ? layout.marked : layout.alone);
  if (!isDropped) return;
  const strike = sides === 4 ? "M7 16 17 7" : "M3 21 21 8";
  svgElement("path", { "d": strike, "stroke": ink, "stroke-width": 1.8, "class": "kdice-strike" }, group);
}

// src/data/defaults.js
var MODES = ["auto", "click", "manual"];
var DEFAULTS = {
  mode: "auto",
  look: "jade",
  colorBlind: false,
  size: 88,
  speed: 1,
  hold: null,
  motion: "auto",
  renderer: "auto",
  maxAnimated: MAX_ANIMATED,
  from: "hand",
  obstacles: [],
  strict: false,
  sound: false,
  seed: null,
  random: null,
  announce: true,
  narrate: "off",
  narrateSpeed: 1,
  narrateVolume: 1,
  captions: false,
  total: "auto",
  showNotation: false,
  bare: false,
  skip: "",
  target: null,
  onDie: null,
  onResult: null
};
var WINDOW_CORNERS = {
  "top left": [0, 0],
  "top right": [1, 0],
  "bottom left": [0, 1],
  "bottom right": [1, 1]
};

// src/settings.js
var oneOf = (...values) => (value) => values.includes(value);
var orNull = (check) => (value) => value === null || check(value);
function isSelector(value) {
  if (typeof value !== "string") return false;
  try {
    if (doc && value) doc.createDocumentFragment().querySelector(value);
    return true;
  } catch (error) {
    return false;
  }
}
var FLAG = [isFlag, "true or false"];
var CALLBACK = [orNull(isFunction), "a function"];
var CHECKS = {
  mode: [oneOf(...MODES), "auto, click or manual"],
  look: [(value) => typeof value === "string" && has(LOOKS, value), "the name of a look"],
  colorBlind: FLAG,
  size: [within(24, 400), "a number of pixels from 24 to 400"],
  speed: [within(0.25, 4), "a number from 0.25 to 4"],
  hold: [orNull(within(0, 6e4)), "milliseconds from 0 to 60000"],
  motion: [oneOf("auto", "none"), "auto or none"],
  renderer: [oneOf("auto", "webgl", "2d"), "auto, webgl or 2d"],
  maxAnimated: [within(0, MAX_ANIMATED), "a number from 0 to " + MAX_ANIMATED],
  // “cup” is another word for the vase.
  from: [
    (value) => has(WINDOW_CORNERS, value) || ["hand", "vase", "cup"].includes(value),
    "hand, vase or a corner such as top left"
  ],
  strict: FLAG,
  obstacles: [(value) => Array.isArray(value) && value.every(oneOf("book", "rock")), "a list of book and rock"],
  sound: FLAG,
  seed: [orNull((value) => ["string", "number"].includes(typeof value)), "a string or a number"],
  random: [orNull(isFunction), "a function that returns a number from 0 up to 1"],
  announce: [oneOf(true, false, "total", "roll", "dice"), "true, false, total, roll or dice"],
  narrate: [oneOf("off", "total", "roll", "dice"), "off, total, roll or dice"],
  narrateSpeed: [within(0.5, 2), "a number from 0.5 to 2"],
  narrateVolume: [within(0, 1), "a number from 0 to 1"],
  captions: FLAG,
  total: [oneOf(true, false, "auto"), "true, false or auto"],
  showNotation: FLAG,
  bare: FLAG,
  skip: [isSelector, "a CSS selector"],
  target: [(value) => value === null || typeof value === "object", "an element or {x, y}"],
  onDie: CALLBACK,
  onResult: CALLBACK
};
var settings = Object.assign({}, DEFAULTS);
function replaceSettings(next) {
  settings = Object.assign({}, next || DEFAULTS);
}
function publicSettings() {
  const { mode, look, colorBlind, ...others } = settings;
  return { mode, look, colorBlind, colourBlind: colorBlind, ...others };
}
function withPresentNames(given) {
  if (!given || typeof given !== "object" || given.colourBlind === void 0) return given;
  const { colourBlind, ...present } = given;
  if (present.colorBlind === void 0 || present.colorBlind === settings.colorBlind) {
    present.colorBlind = colourBlind;
  }
  return present;
}
function checkOption(name, value, input) {
  const [check, wanted] = CHECKS[name];
  if (!check(value)) fail("The option “" + name + "” must be " + wanted + ".", input);
}
function optionsOf(given) {
  const options = Object.assign({}, settings);
  if (given === void 0 || given === null) return options;
  if (typeof given !== "object") fail("Options must be an object.", given);
  const present = withPresentNames(given);
  for (const name of Object.keys(present)) {
    const value = present[name];
    if (value === void 0) continue;
    if (!has(CHECKS, name)) fail("Unknown option “" + name + "”.", given);
    checkOption(name, value, given);
    options[name] = value;
  }
  return options;
}
function wantsColorBlind(given) {
  const own = withPresentNames(given);
  return own && own.colorBlind !== void 0 ? own.colorBlind : settings.colorBlind;
}

// src/small-dice.js
var CENTER = 12;
var DIE_WIDTH = 22.4;
var DIE_REACH = 11.7;
var DROPPED_LOOK = "slate";
var tintFor = (look, isDropped) => tintOf(isDropped ? DROPPED_LOOK : look);
var twoDigits = (number) => number.toFixed(2);
function shapeFor(sides) {
  if (SIDES.includes(sides)) return sides;
  if (sides === 7) return "d7";
  return sides !== FATE && sides > 20 ? 100 : nearestShape(sides);
}
function frontOf(kind) {
  const { faces } = solidOf(kind);
  if (kind === 4) {
    const [front2] = faces;
    const turn2 = turnOnto(front2.normal, UP);
    return { front: front2, turn: uprightTurn(turn2, rotate(turn2, front2.labels[0].up)) };
  }
  let value = kind;
  if (kind === "t") value = 0;
  if (kind === "d7") value = 7;
  const front = faces.find((face) => face.value === (kind === 10 ? 0 : value));
  return { front, turn: restingPose(kind, value) };
}
var icons = {};
function iconOf(sides) {
  const shape = shapeFor(sides);
  if (icons[shape]) return icons[shape];
  const kind = shape === 100 ? "t" : shape;
  const { front, turn: turn2 } = frontOf(kind);
  const mesh2 = meshOf(kind, "icon");
  const points = mesh2.points.map((point) => rotate(turn2, point));
  const xs = points.map((point) => point[0]);
  const ys = points.map((point) => point[1]);
  const [left, right, bottom, top] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const x = (left + right) / 2;
  const y = kind === 4 || kind === "d7" ? rotate(turn2, front.center)[1] : (bottom + top) / 2;
  const k = Math.min(DIE_WIDTH / (right - left), DIE_REACH / Math.max(top - y, y - bottom));
  const place = (point) => [CENTER + (point[0] - x) * k, CENTER - (point[1] - y) * k];
  const write = (point) => point.map(twoDigits).join(",");
  const halfway = unit(add(LIGHT, UP));
  const facets = mesh2.polygons.map(({ ids, normal, flat }) => {
    const own = ids.map((id) => points[id]);
    return { own, flat, normal: rotate(turn2, normal), depth: meanAlong(own, 2) };
  }).filter((facet) => facet.normal[2] > 0.02).sort((a, b) => a.depth - b.depth).map(({ own, flat, normal }) => ({
    points: own.map((point) => write(place(point))).join(" "),
    flat,
    light: Math.max(0, dot(normal, LIGHT)),
    rim: Math.pow(1 - normal[2], 2),
    shine: Math.pow(Math.max(0, dot(normal, halfway)), 40)
  }));
  icons[shape] = { facets, hull: outlineOf(points.map(place)).map(write).join(" ") };
  return icons[shape];
}
var facetColor = (tint, { light, rim, shine }) => tint.readable(
  tint.flat.map((part, i) => part * (0.62 + 0.5 * light) + rim * 0.16 + shine * 0.3 + tint.glow[i] * 0.12)
);
var rimColor = (tint) => mix(tint.flat, WHITE, 0.72);
function edgeColor(tint) {
  let color = scaleColor(tint.flat, 0.35);
  while (luminance(color) > 0.03) color = scaleColor(color, 0.9);
  return color;
}
function shadeFor(light) {
  const isBright = light > 0.72;
  const opacity = isBright ? (light - 0.72) * 0.5 : (0.72 - light) * 0.75;
  return { "fill": isBright ? "#fff" : "#000", "fill-opacity": twoDigits(opacity) };
}
function facetPaint(tint, trim, isWrapped, facet) {
  const { flat, light } = facet;
  if (trim && !flat) return { "fill": hexOf(metalColor(trim, light)), "fill-opacity": 1 };
  const paint = isWrapped ? shadeFor(light) : { fill: hexOf(facetColor(tint, facet)) };
  if (!flat) return paint;
  const line = trim ? { "stroke": hexOf(metalColor(trim, 0.8)), "stroke-width": 1.1 } : { "stroke": cssColor(mix(tint.flat, WHITE, 0.55), 0.55), "stroke-width": 0.35 };
  return Object.assign(paint, line, { "stroke-linejoin": "round" });
}
function drawWrapSVG(element, look, hull) {
  const box = svgElement("foreignObject", { x: 0, y: 0, width: 24, height: 24 }, element);
  const canvas = squareCanvas(96);
  canvas.className = "kdice-skin";
  canvas.dataset.look = look;
  canvas.dataset.hull = hull;
  setStyles(canvas, { display: "block", width: "24px", height: "24px" });
  box.append(canvas);
  drawWrap2D(canvas, look, LOOKS[look]);
}
function drawBodySVG(element, sides, look, isDropped) {
  const tint = tintFor(look, isDropped);
  const { hull, facets } = iconOf(sides);
  const isWrapped = !isDropped && !!LOOKS[look] && !!LOOKS[look].wrap;
  const trim = isDropped ? null : tint.trim;
  element.textContent = "";
  svgElement(
    "polygon",
    {
      "points": hull,
      "fill": hexOf(scaleColor(tint.flat, 0.4)),
      "stroke": hexOf(rimColor(tint)),
      "stroke-width": 2.1,
      "stroke-linejoin": "round",
      "class": "kdice-body"
    },
    element
  );
  if (isWrapped) drawWrapSVG(element, look, hull);
  for (const facet of facets) {
    const paint = facetPaint(tint, trim, isWrapped, facet);
    svgElement("polygon", Object.assign({ points: facet.points, class: "kdice-facet" }, paint), element);
  }
  svgElement(
    "polygon",
    {
      "points": hull,
      "fill": "none",
      "stroke": hexOf(edgeColor(tint)),
      "stroke-width": 0.9,
      "stroke-linejoin": "round",
      "class": "kdice-edge"
    },
    element
  );
}
function heightFor(digits) {
  if (digits < 3) return 9.6;
  return digits < 4 ? 7.6 : 5.8;
}
function drawNumberSVG(element, look, text, isDropped) {
  const before = element.querySelector(".kdice-num");
  if (before) before.remove();
  if (text === "") return;
  const { ink, halo } = tintFor(look, isDropped);
  const { marks, width } = strokesOf(text);
  const k = heightFor(text.length) / INKED_HEIGHT;
  const squeeze = Math.min(1, 16.5 / (width * k));
  const group = svgElement("g", { class: "kdice-num" }, element);
  if (isDropped) {
    svgElement(
      "path",
      { "d": "M3 21 21 3", "stroke": hexOf(ink), "stroke-width": 1.6, "class": "kdice-strike" },
      group
    );
  }
  const middle2 = twoDigits(CENTER);
  const scales = (k * squeeze).toFixed(4) + " " + k.toFixed(4);
  const toCorner = twoDigits(-width / 2) + " " + -HALF_HEIGHT;
  for (const [name, color, pen] of [
    ["kdice-halo", halo, PEN + 2.3 / k],
    ["kdice-ink", ink, PEN]
  ]) {
    const layer = svgElement(
      "g",
      {
        "class": name,
        "fill": "none",
        "stroke": hexOf(color),
        "stroke-width": twoDigits(pen),
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
        "transform": `translate(${middle2} ${middle2}) scale(${scales}) translate(${toCorner})`
      },
      group
    );
    for (const { x, path } of marks) {
      svgElement("path", { d: path, transform: `translate(${twoDigits(x)} 0)` }, layer);
    }
  }
}

// src/style.css
var style_default = ".kdice .kdice-die.kdice-die{all:unset;box-sizing:border-box;display:inline-block;position:relative;width:max(24px,var(--kdice-size,1.5em));height:max(24px,var(--kdice-size,1.5em));margin:0 0.07em;vertical-align:calc((0.7em - max(24px,var(--kdice-size,1.5em)))/2);vertical-align:calc((1cap - max(24px,var(--kdice-size,1.5em)))/2);line-height:0;cursor:pointer;border-radius:0.35em;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation}.kdice .kdice-die.kdice-die:focus-visible{outline:3px solid var(--kdice-focus,#0047aa);outline-offset:2px;box-shadow:0 0 0 2px #fff;z-index:1}.kdice .kdice-die.kdice-die>span{position:absolute;inset:0}.kdice .kdice-die.kdice-die svg{display:block;width:100%;height:100%;margin:0;fill:none;stroke:none;overflow:visible}.kdice .kdice-src.kdice-src{font-size:0;letter-spacing:0}.kdice[data-notation] .kdice-src.kdice-src{font-size:inherit;margin-inline-end:0.2em}.kdice .kdice-total{display:inline-block;white-space:pre;text-align:end;font-variant-numeric:tabular-nums;color:var(--kdice-total,inherit)}.kdice .kdice-many{font-variant-numeric:tabular-nums}@media(hover:hover){.kdice .kdice-die.kdice-die:hover svg:not([data-solid]){filter:brightness(1.1)}}@media(prefers-reduced-motion:no-preference){.kdice [data-new] svg:not([data-solid]) .kdice-num{animation:kdice-in 0.18s ease-out;transform-origin:center;transform-box:fill-box}}@keyframes kdice-in{from{transform:scale(1.35)}}@media(forced-colors:active){.kdice .kdice-die.kdice-die:focus-visible{outline-color:Highlight;box-shadow:none}.kdice-svg{forced-color-adjust:none}.kdice-svg .kdice-body,.kdice-svg .kdice-facet{fill:ButtonFace;stroke:none}.kdice-svg .kdice-edge{stroke:ButtonText;stroke-width:1.6}.kdice-svg .kdice-halo{stroke:ButtonFace}.kdice-svg .kdice-ink{stroke:ButtonText}.kdice-svg .kdice-mark{fill:ButtonText}.kdice-svg .kdice-strike{stroke:ButtonText}}@media print{.kdice .kdice-die.kdice-die,.kdice-stage{display:none}.kdice .kdice-src.kdice-src{font-size:inherit}}";

// src/styles.js
var sheet = null;
var styled = [];
function makeSheet() {
  if (sheet || !isFunction(root.CSSStyleSheet) || !("adoptedStyleSheets" in doc)) return;
  try {
    sheet = new root.CSSStyleSheet();
    sheet.replaceSync(style_default);
  } catch (error) {
    sheet = null;
  }
}
function addStyles(place) {
  styled = styled.filter((entry) => entry.place.deref());
  const isKnown = styled.some((entry) => entry.place.deref() === place);
  if (isKnown && (!sheet || place.adoptedStyleSheets.includes(sheet))) return;
  makeSheet();
  let tag = null;
  if (sheet) place.adoptedStyleSheets = Array.from(place.adoptedStyleSheets).concat(sheet);
  else {
    tag = doc.createElement("style");
    tag.textContent = style_default;
    (place.head || place).appendChild(tag);
  }
  if (!isKnown) styled.push({ place: holdLoosely(place), tag: tag && holdLoosely(tag) });
}
var styledPlaces = () => styled.map((entry) => entry.place.deref()).filter(Boolean);
function removeStyles() {
  for (const { place: placeRef, tag: tagRef } of styled) {
    const place = placeRef.deref();
    const tag = tagRef && tagRef.deref();
    if (place && sheet) {
      place.adoptedStyleSheets = Array.from(place.adoptedStyleSheets).filter((other) => other !== sheet);
    }
    if (tag) tag.remove();
  }
  styled = [];
}

// src/die.js
var painters = /* @__PURE__ */ new WeakMap();
function readSides(sides) {
  if (sides === "%") return 100;
  return /^f$/i.test(sides) ? FATE : Number(sides);
}
function checkDie(sides, number, look, options) {
  const { colorBlind, type } = options;
  if (colorBlind !== void 0 && !isFlag(colorBlind)) fail("Use true or false for colorBlind.", options);
  if (type !== void 0 && !DAMAGE_TYPES.includes(type)) fail("Unknown damage type.", options);
  if (!doc) fail("KabidDice.die() needs a browser.");
  if (number !== FATE && !isWhole(number, 1, MAX_SIDES)) {
    fail("There is no d" + sides + " here. Dice have 1 to 1,000 sides, or are fate dice, F.", sides);
  }
  checkOption("look", look, look);
}
function die(sides, given) {
  const options = withPresentNames(given) || {};
  const { value, label, colorBlind, look = settings.look, size } = options;
  const number = readSides(sides);
  checkDie(sides, number, look, options);
  addStyles(doc);
  const element = svgElement("svg", {
    viewBox: "0 0 24 24",
    class: "kdice-svg",
    focusable: "false",
    width: size || 48,
    height: size || 48
  });
  if (label) {
    element.setAttribute("role", "img");
    element.setAttribute("aria-label", label);
  } else element.setAttribute("aria-hidden", "true");
  const text = value === void 0 || value === null ? "" : String(value);
  const type = options.type || (DAMAGE_TYPES.includes(look) ? look : "");
  const paint = (isColorBlind) => {
    if (isColorBlind) {
      drawColorBlindSVG(element, number, type, text, false);
      if (type) svgElement("title", {}, element).textContent = type;
      return;
    }
    element.removeAttribute("data-solid");
    drawBodySVG(element, number, look, false);
    drawNumberSVG(element, look, text, false);
  };
  const followsPage = colorBlind === void 0;
  if (followsPage) painters.set(element, paint);
  paint(followsPage ? settings.colorBlind : colorBlind);
  return element;
}
function repaintDice() {
  for (const place of styledPlaces()) {
    place.querySelectorAll("svg.kdice-svg").forEach((element) => {
      const paint = painters.get(element);
      if (paint) paint(settings.colorBlind);
    });
  }
}
function forgetDice() {
  painters = /* @__PURE__ */ new WeakMap();
}

// src/live-region.js
var HIDDEN = {
  "position": "absolute",
  "width": "1px",
  "height": "1px",
  "overflow": "hidden",
  "clip-path": "inset(50%)",
  "white-space": "nowrap"
};
var HINTS = { one: "Press to roll again", all: "Press to roll them all again" };
var NEW_REGION = 400;
var BETWEEN2 = 1e3;
var DELAY = 60;
var AUTO_DELAY = 500;
var AUTO_LIMIT = 8e3;
var MAX_SINGLE_AUTO = 3;
var live = null;
var messages = [];
var timer = 0;
var freeAt = 0;
function liveRegion() {
  if (live && live.box.isConnected) return live;
  const box = doc.createElement("div");
  const region = doc.createElement("div");
  const hints = {};
  const ending = Math.random().toString(36).slice(2, 8);
  setStyles(box, HIDDEN);
  box.className = "kdice-live";
  region.setAttribute("role", "status");
  region.setAttribute("aria-live", "polite");
  region.setAttribute("aria-atomic", "true");
  box.appendChild(region);
  for (const key of Object.keys(HINTS)) {
    const hint = doc.createElement("span");
    hints[key] = "kdice-" + key + "-" + ending;
    hint.id = hints[key];
    hint.hidden = true;
    hint.textContent = HINTS[key];
    box.appendChild(hint);
  }
  doc.body.appendChild(box);
  freeAt = Date.now() + NEW_REGION;
  live = { box, region, hints };
  return live;
}
function say(text, { record, key, isSeen, isStep }, isAuto) {
  liveRegion();
  if (key) messages = messages.filter((message) => !message.isStep || message.key !== key);
  const now = Date.now();
  messages.push({
    text,
    key,
    record,
    isStep: !!isStep,
    isSeen: isAuto && isSeen,
    due: now + (isAuto ? AUTO_DELAY : DELAY),
    late: now + AUTO_LIMIT
  });
  scheduleDelivery();
}
function unsay(key) {
  messages = messages.filter((message) => message.key !== key);
}
function scheduleDelivery() {
  if (timer || !messages.length) return;
  const now = Date.now();
  const firstDue = Math.min(...messages.map((message) => message.due));
  const onlyAuto = messages.every((message) => message.isSeen);
  timer = setTimeout(
    prepareDelivery,
    Math.max(20, freeAt - now, firstDue - now, onlyAuto && isAutoBusy() ? 150 : 0)
  );
}
function prepareDelivery() {
  timer = 0;
  const now = Date.now();
  const isAutoReady = messages.some(
    ({ isSeen, late, due }) => isSeen && (late <= now || due <= now && !isAutoBusy())
  );
  const isReady = (message) => message.isSeen ? isAutoReady : message.due <= now + 30;
  if (!live || !messages.some(isReady)) {
    scheduleDelivery();
    return;
  }
  live.region.textContent = "";
  timer = setTimeout(() => deliver(isReady), 40);
}
function deliver(isReady) {
  timer = 0;
  const ready = messages.filter(isReady);
  messages = messages.filter((message) => !ready.includes(message));
  const valid = ready.filter((message) => message.record.state !== "cancelled");
  const auto = valid.filter((message) => message.isSeen && message.isSeen());
  const told = valid.filter((message) => !message.isSeen).map((message) => message.text);
  if (auto.length > MAX_SINGLE_AUTO) told.push(auto.length + " dice rolls landed in the text");
  else told.push(...auto.map((message) => message.text));
  if (told.length && live) {
    live.region.textContent = told.join(". ") + ".";
    freeAt = Date.now() + BETWEEN2;
  }
  scheduleDelivery();
}
function removeLiveRegion() {
  clearTimeout(timer);
  if (live) live.box.remove();
  live = null;
  messages = [];
  timer = 0;
}

// src/data/spoken-words.js
var PAUSES = { ",": 0.13, ".": 0.42 };
var OPERATION_WORDS = {
  "+": "plus",
  "-": "minus",
  "*": "times",
  "/": "divided by",
  "%": "modulo",
  "**": "to the power of"
};
var COMPARISON_WORDS = {
  ">": "is more than",
  "<": "is less than",
  ">=": "is at least",
  "<=": "is at most",
  "=": "is",
  "!=": "is not"
};
var ROUNDING_WORDS = { floor: "rounded down", ceil: "rounded up", round: "rounded" };

// src/data/number-words.js
var SMALL_NUMBERS = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen"
];
var TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
var ORDINALS = [
  "first",
  "second",
  "third",
  "fourth",
  "fifth",
  "sixth",
  "seventh",
  "eighth",
  "ninth",
  "tenth"
];
var FACE_PLURALS = {
  1: "ones",
  2: "twos",
  3: "threes",
  4: "fours",
  5: "fives",
  6: "sixes",
  7: "sevens",
  8: "eights",
  9: "nines",
  10: "tens",
  12: "twelves",
  20: "twenties"
};

// src/tree.js
var CALLS = {
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  abs: Math.abs,
  min: Math.min,
  max: Math.max
};
var TESTS = {
  ">=": (value, n) => value >= n,
  "<=": (value, n) => value <= n,
  "=": (value, n) => value === n,
  "!=": (value, n) => value !== n,
  "even": (value) => value % 2 === 0,
  "odd": (value) => value % 2 !== 0
};
var passes = (test, value) => TESTS[test.op](value, test.n);
function compareTotals(op, a, b) {
  if (op === ">") return a > b;
  if (op === "<") return a < b;
  if (op === ">=") return a >= b;
  if (op === "<=") return a <= b;
  return op === "=" === Math.abs(a - b) < 1e-9;
}
function calculate(op, a, b) {
  if ((op === "/" || op === "%") && !b) fail("This roll would divide by zero.");
  if (op === "+") return a + b;
  if (op === "-") return a - b;
  if (op === "*") return a * b;
  if (op === "/") return a / b;
  return op === "%" ? a % b : Math.pow(a, b);
}
var highestFace = (sides) => sides === FATE ? 1 : sides;
var facesOf = (sides) => sides === FATE ? [-1, 0, 1] : Array.from({ length: sides }, (_, i) => i + 1);
var withinLimits = ({ low, high }, value) => Math.min(high === null ? Infinity : high, Math.max(low === null ? -Infinity : low, value));
var explosionOf = (pool2) => pool2.rolls.find((rule) => rule.kind === "more");
function scoreOf(node, value) {
  if (!node.count1) return value;
  const failed = node.fail && passes(node.fail, value);
  return (passes(node.count1, value) ? 1 : 0) - (failed ? 1 : 0);
}
var keeps = (which) => which[0] === "k";
var picksHigh = (which) => which[1] === "h";
function choose(values, picks) {
  let left = values.map((_, i) => i);
  for (const { which, n } of picks) {
    const order = left.slice().sort((i, j) => values[i] - values[j] || j - i);
    const chosen = picksHigh(which) ? order.slice(-n) : order.slice(0, n);
    left = left.filter((i) => keeps(which) === chosen.includes(i));
  }
  return values.map((_, i) => left.includes(i));
}
var partsOf = (node) => [node.a, node.b].concat(node.items || []).filter(Boolean);
function firstPart(node) {
  let part = node.a;
  for (let n = node.times; n > 1; n--) part = part.a;
  return part;
}
function poolsOf(node) {
  if (node.kind === "pool") return [node];
  if (node.kind === "sets") return Array.from({ length: node.n }, () => poolsOf(node.a)).flat();
  return partsOf(node).flatMap(poolsOf);
}
function countTerms(node) {
  if (node.kind === "pool" || node.kind === "number") return 1;
  return node.times ? countTerms(firstPart(node)) : sumBy(partsOf(node), countTerms);
}
var tidy = (number) => roundTo(number, 1e6) || 0;

// src/narration-words.js
var MAX_NAMED = 10;
var digitClips = (digits) => [...digits].map((digit) => "m:" + SMALL_NUMBERS[digit]);
function smallNumberClips(number) {
  const clips = [];
  let rest = number;
  if (rest >= 100) {
    clips.push("m:" + SMALL_NUMBERS[Math.floor(rest / 100)], "m:hundred");
    rest %= 100;
    if (!rest) return clips;
  }
  if (rest < 20) return clips.concat("m:" + SMALL_NUMBERS[rest]);
  const tens = TENS[Math.floor(rest / 10)];
  rest %= 10;
  return clips.concat(rest ? ["t:" + tens, "m:" + SMALL_NUMBERS[rest]] : "m:" + tens);
}
function wholeNumberClips(number) {
  if (number >= 1e9) return digitClips(String(number).replace(/\D/g, "").slice(0, 21));
  const clips = [];
  let rest = number;
  for (const [size, word] of [
    [1e6, "m:million"],
    [1e3, "m:thousand"]
  ]) {
    if (rest < size) continue;
    clips.push(...smallNumberClips(Math.floor(rest / size)), word);
    rest %= size;
  }
  return rest || !number ? clips.concat(smallNumberClips(rest)) : clips;
}
function numberClips(number) {
  const size = roundTo(Math.abs(number), 100);
  const whole = Math.floor(size);
  const hundredths = Math.round((size - whole) * 100);
  const clips = (number < 0 ? ["minus"] : []).concat(wholeNumberClips(whole));
  if (!hundredths) return clips;
  return clips.concat("point", digitClips(String(hundredths).padStart(2, "0").replace(/0$/, "")));
}
function diceClips(count, sides) {
  const number = numberClips(count);
  if (sides === FATE) return number.concat(count === 1 ? "fate die" : "fate dice");
  const last = number.pop().replace("m:", "d:");
  return number.concat(last, numberClips(sides));
}
function faceClips({ op, n }) {
  if (op === "even" || op === "odd") return [op + " numbers"];
  if (op === "=") return FACE_PLURALS[n] ? [FACE_PLURALS[n]] : numberClips(n);
  if (op === "!=") return ["all but"].concat(numberClips(n));
  return numberClips(n).concat(op === ">=" ? "or higher" : "or lower");
}
function pickClips(which, n) {
  const words = (which[0] === "k" ? "keep" : "drop") + " the " + (which[1] === "h" ? "highest" : "lowest");
  return n > 1 ? [words + " n"].concat(numberClips(n)) : [words];
}
var edgeClip = (isHigh) => isHigh ? "with advantage" : "with disadvantage";
function choiceClips({ picks, count1, fail: fail2 }) {
  const clips = picks.flatMap(({ which, n }) => [","].concat(pickClips(which, n)));
  if (count1) clips.push(",", "count", ...faceClips(count1));
  if (fail2) clips.push(",", "minus", ...faceClips(fail2));
  return clips;
}
function ruleClips({ kind, way, less, once, test }, sides) {
  const clips = [","];
  if (kind === "again") clips.push("reroll", ...faceClips(test));
  else {
    const alone = less ? "penetrating" : "exploding";
    clips.push(way === "pile" ? "compounding" : alone);
    const isUsual = test.op === "=" && test.n === highestFace(sides);
    if (!isUsual) clips.push("on", ...faceClips(test));
  }
  return once ? clips.concat(",", "once") : clips;
}
function poolClips(pool2) {
  const { count, sides, type, rolls, picks, low, high } = pool2;
  const hasEdge = pool2.edge && count === 2 && picks.length === 1;
  const clips = diceClips(hasEdge ? 1 : count, sides);
  if (type) clips.push(type);
  if (hasEdge) clips.push(edgeClip(picks[0].which === "kh"));
  for (const rule of rolls) clips.push(...ruleClips(rule, sides));
  if (low !== null) clips.push(",", "each at least", ...numberClips(low));
  if (high !== null) clips.push(",", "each at most", ...numberClips(high));
  return hasEdge ? clips : clips.concat(choiceClips(pool2));
}
var isPlusOrMinus = (op) => op === "+" || op === "-";
var isSpokenSum = ({ kind, times, a }) => kind === "sum" && !times && a.kind === "do" && !!a.a && isPlusOrMinus(a.op);
var listClips = (items, word) => items.flatMap((item, i) => (i ? [",", word] : []).concat(treeClips(item)));
function operationClips({ op, a, b }, isTight) {
  if (!a) return ["minus"].concat(treeClips(b));
  const before = treeClips(a);
  const needsPause = isPlusOrMinus(op) && !isTight || before.includes(",") || isSpokenSum(a) || a.kind === "do";
  return before.concat(needsPause ? "," : [], OPERATION_WORDS[op], treeClips(b));
}
var betterClip = (isHigher) => isHigher ? "the higher of" : "the lower of";
function callClips({ f: name, items }) {
  if (name === "max" || name === "min") return [betterClip(name === "max")].concat(listClips(items, "or"));
  if (name === "abs") return ["the absolute value of"].concat(treeClips(items[0]));
  return treeClips(items[0]).concat(",", ROUNDING_WORDS[name]);
}
function groupClips(group) {
  const { items, picks, count1 } = group;
  const keepsOne = picks.length === 1 && picks[0].n === 1 && picks[0].which[0] === "k" && !count1;
  if (keepsOne) return [betterClip(picks[0].which === "kh")].concat(listClips(items, "or"));
  return ["a group of"].concat(listClips(items, "and"), choiceClips(group));
}
function sumClips(node) {
  if (node.times) return numberClips(node.times).concat("times", ",", treeClips(firstPart(node)));
  return isSpokenSum(node) ? ["the total of"].concat(treeClips(node.a, true)) : treeClips(node.a);
}
var TREE_CLIPS = {
  number: (node) => numberClips(node.n),
  pool: poolClips,
  sum: sumClips,
  do: operationClips,
  call: callClips,
  group: groupClips,
  sets: (node) => numberClips(node.n).concat("sets of", treeClips(node.a)),
  test: ({ a, test }) => treeClips(a).concat(test.op === ">=" ? [",", "against"] : COMPARISON_WORDS[test.op], numberClips(test.n)),
  if: ({ op, a, b, items }) => [
    "if",
    ...treeClips(a),
    COMPARISON_WORDS[op],
    ...treeClips(b),
    ",",
    "then",
    ...treeClips(items[0]),
    ",",
    "otherwise",
    ...treeClips(items[1])
  ]
};
function treeClips(node, isTight) {
  return TREE_CLIPS[node.kind](node, isTight);
}
function termClips(term, next) {
  const { kind, value, count, sides, keep: keep2, type } = term;
  const hasEdge = keep2 && keep2.edge;
  const clips = kind === "number" ? numberClips(value) : diceClips(hasEdge ? 1 : count, sides);
  const isNamedLater = next && next.kind === "number" && next.type === type;
  if (type && !isNamedLater) clips.push(type);
  if (!keep2) return clips;
  const isHigh = keep2.which === "high";
  if (hasEdge) return clips.concat(edgeClip(isHigh));
  if (keep2.drop) return clips.concat(",", pickClips(isHigh ? "dl" : "dh", keep2.drop));
  return clips.concat(",", pickClips(isHigh ? "kh" : "kl", keep2.count));
}
function nameClips(roll2) {
  if (roll2.tree) return treeClips(roll2.tree);
  return roll2.terms.flatMap((term, i) => {
    const sign = term.sign < 0 ? "minus" : "plus";
    let join = term.sign < 0 ? [sign] : [];
    if (i) join = [",", sign];
    return join.concat(termClips(term, roll2.terms[i + 1]));
  });
}
var rowClips = (numbers) => numbers.flatMap((number, i) => {
  const join = i === numbers.length - 1 ? "and" : ",";
  return (i ? [join] : []).concat(numberClips(number));
});
function resultClips({ tree }, result, level) {
  const { dice, answers, sets, total } = result;
  const clips = [];
  if (level === "dice" && dice.length > 1 && dice.length <= MAX_NAMED) {
    const kept = dice.filter((die2) => die2.kept);
    const dropped = dice.filter((die2) => !die2.kept && !die2.rerolled);
    const counted = (die2) => die2.counts === void 0 ? die2.value : die2.counts;
    if (kept.length) clips.push("the dice show", ...rowClips(kept.map(counted)), ".");
    if (dropped.length) clips.push("dropped", ...rowClips(dropped.map((die2) => die2.value)), ".");
  }
  const kind = tree ? tree.kind : null;
  if (kind === "test") return clips.concat(total ? "yes" : "no");
  if (kind === "if" && answers) clips.push(answers.get(tree) ? "yes" : "no", ".");
  clips.push("rolled");
  if (sets) return clips.concat(rowClips(sets));
  clips.push(...numberClips(total));
  if (tree && tree.count1) clips.push(total === 1 ? "success" : "successes");
  return clips;
}
var withEndings = (clips) => clips.map((clip, i) => {
  const isLast = i === clips.length - 1 || clips[i + 1] === ".";
  return isLast && clip.startsWith("m:") ? clip.replace("m:", "e:") : clip;
});
var lettersOf = (clip) => clip.replace(/^d:(.*)$/, "$1 d").replace(/^t:(.*)$/, "$1-").replace(/^[me]:/, "").replace(/ n$/, "");
var sentencesOf = (clips) => clips.map((clip) => /^[.,]$/.test(clip) ? clip : " " + lettersOf(clip)).join("").replace(/- /g, "-").trim().replace(/(^|\. )([a-z])/g, (_, before, letter) => before + letter.toUpperCase());
var nameInWords = (roll2) => roll2.tree ? sentencesOf(nameClips(roll2)) : roll2.spoken;
function resultInWords(roll2, result, announce) {
  const level = announce === true ? "dice" : announce;
  const name = level === "total" ? [] : nameClips(roll2).concat(".");
  return sentencesOf(name.concat(resultClips(roll2, result, level)));
}

// src/voice-recording.js
var recording = null;
var clipTimes = null;
var decoded = null;
function addVoice(given) {
  if (!given || typeof given.data !== "string" || typeof given.clips !== "string") {
    fail("addVoice() takes a voice made for this kit.", given);
  }
  recording = given;
  decoded = null;
  clipTimes = {};
  for (const clip of given.clips.split(";")) {
    const match = /^(.+) (\d+) (\d+)$/.exec(clip);
    if (match) clipTimes[match[1]] = [match[2] / 1e3, match[3] / 1e3];
  }
}
var hasVoice = () => !!recording;
function forgetDecoded() {
  decoded = null;
}
function bytesOf(base64) {
  const text = root.atob(base64);
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  return bytes;
}
function decodeVoice(context) {
  if (decoded) return decoded;
  const { data, first } = recording;
  decoded = context.decodeAudioData(bytesOf(data).buffer).then((buffer) => {
    const samples = buffer.getChannelData(0);
    const rate = buffer.sampleRate;
    const late = samples.findIndex((sample) => Math.abs(sample) > 0.05) / rate - first;
    return { samples, rate, shift: Math.abs(late) < 0.2 ? late : 0 };
  });
  decoded.catch(() => {
    decoded = null;
  });
  return decoded;
}
function joinClips(clips, { samples, rate, shift }) {
  const overlap = Math.round(4e-3 * rate);
  const ease = Math.round(5e-3 * rate);
  const pieces = [];
  const places = [];
  let at = 0;
  clips.forEach((clip, i) => {
    if (PAUSES[clip]) {
      at += Math.round(PAUSES[clip] * rate);
      return;
    }
    if (!clipTimes[clip]) return;
    const [start, seconds] = clipTimes[clip];
    const from = Math.max(0, Math.round((start + shift - 2e-3) * rate));
    const length2 = Math.round((seconds + 6e-3) * rate);
    pieces.push({ at, from, length: length2 });
    places[i] = [at, length2];
    at += length2 - overlap;
  });
  const joined = new Float32Array(at + overlap + ease);
  for (const { at: start, from, length: length2 } of pieces) {
    for (let i = 0; i < length2; i++) {
      joined[start + i] += (samples[from + i] || 0) * Math.min(1, i / ease, (length2 - i) / ease);
    }
  }
  return { samples: joined, places };
}
function bestStart(samples, place, half, length2, reach) {
  let best = place;
  let highest2 = -Infinity;
  for (let shift = -reach; shift <= reach; shift += 6) {
    if (place + shift < 0) continue;
    let match = 0;
    for (let i = 0; i < length2; i += 5) match += samples[half + i] * samples[place + shift + i];
    if (match > highest2) {
      highest2 = match;
      best = place + shift;
    }
  }
  return best;
}
function changeSpeed(samples, rate, speed) {
  if (Math.abs(speed - 1) < 0.01 || !samples.length) return samples;
  const size = Math.round(0.034 * rate / 2) * 2;
  const step = size / 2;
  const reach = Math.round(8e-3 * rate);
  const changed = new Float32Array(Math.ceil(samples.length / speed) + 2 * size);
  let to = 0;
  let from = 0;
  for (let k = 0; ; k++) {
    const place = Math.round(k * step * speed);
    if (place + size + reach >= samples.length) break;
    from = k ? bestStart(samples, place, from + step, step, reach) : place;
    for (let i = 0; i < size; i++) {
      changed[to + i] += samples[from + i] * (0.5 - 0.5 * Math.cos(TAU * (i + 0.5) / size));
    }
    to += step;
  }
  return changed.subarray(0, to + step);
}

// src/narration.js
var turn = 0;
var speaking = [];
var voiceFreeAt = 0;
var captionTimers = [];
var captionsFreeAt = 0;
var hasCaption = false;
var lastClips = [];
var isHeard = ({ narrate }) => narrate !== "off" && hasVoice() && !!doc && !doc.hidden && maySound() && !!audioContext();
var isTold = (options) => isHeard(options) || options.captions && !!doc && !doc.hidden;
var isSpeaking = () => speaking.length > 0;
var isTelling = () => captionTimers.length > 0 || isSpeaking();
function captionWords(clips, places, scale2) {
  const words = [];
  let isNewSentence = true;
  let isJoined = false;
  clips.forEach((clip, i) => {
    if (clip === "," || clip === ".") {
      if (words.length) words[words.length - 1].text += clip;
      if (clip === ".") isNewSentence = true;
      return;
    }
    const letters = lettersOf(clip);
    const size = letters.length || 1;
    const [at, length2] = places[i] || [0, 0];
    let done = 0;
    for (const word of letters.split(" ")) {
      const text = isNewSentence ? word.charAt(0).toUpperCase() + word.slice(1) : word;
      const start = (at + length2 * done / size) * scale2;
      done += word.length + 1;
      const end = (at + length2 * Math.min(size, done) / size) * scale2;
      if (isJoined) {
        const last = words[words.length - 1];
        last.text += text;
        last.end = end;
      } else words.push({ text, start, end });
      isJoined = false;
      isNewSentence = false;
    }
    isJoined = clip.startsWith("t:");
  });
  if (words.length) words[words.length - 1].text += ".";
  return words;
}
function sendCaption(words, duration, wait) {
  const timer2 = setTimeout(
    () => {
      captionTimers = captionTimers.filter((other) => other !== timer2);
      const detail = { text: words.map((word) => word.text).join(" "), words, duration };
      sendEvent(doc, new root.CustomEvent("kabiddice:say", { detail }));
    },
    Math.max(0, wait * 1e3)
  );
  captionTimers.push(timer2);
  hasCaption = true;
}
function showSilently(clips, { narrateSpeed }) {
  const now = Date.now() / 1e3;
  const places = [];
  let at = 0;
  clips.forEach((clip, i) => {
    const length2 = PAUSES[clip] || 0.12 + lettersOf(clip).length * 0.055;
    if (!PAUSES[clip]) places[i] = [at, length2];
    at += length2;
  });
  const start = Math.max(now, captionsFreeAt);
  captionsFreeAt = start + at / narrateSpeed + 0.35;
  sendCaption(captionWords(clips, places, 1 / narrateSpeed), at / narrateSpeed, start - now);
}
function play(clips, voice, { narrateSpeed, narrateVolume }) {
  const context = audioContext();
  const joined = joinClips(clips, voice);
  const samples = changeSpeed(joined.samples, voice.rate, narrateSpeed);
  const buffer = context.createBuffer(1, samples.length, voice.rate);
  const source = context.createBufferSource();
  const volume = context.createGain();
  buffer.getChannelData(0).set(samples);
  source.buffer = buffer;
  volume.gain.value = narrateVolume;
  source.connect(volume).connect(context.destination);
  const start = Math.max(context.currentTime + 0.03, voiceFreeAt);
  source.start(start);
  const words = captionWords(clips, joined.places, samples.length / joined.samples.length / voice.rate);
  sendCaption(words, buffer.duration, start - context.currentTime);
  voiceFreeAt = start + buffer.duration + 0.25 / narrateSpeed;
  speaking.push(source);
  source.onended = () => {
    speaking = speaking.filter((other) => other !== source);
  };
}
function onKey(event) {
  if (event.key === "Escape") hush();
}
function endNarration() {
  hush();
  lastClips = [];
  doc.removeEventListener("keydown", onKey);
}
function speak(clips, options, record) {
  const own = turn;
  const context = audioContext();
  doc.addEventListener("keydown", onKey);
  wakeAudio(context);
  decodeVoice(context).then((voice) => {
    const isOutdated = own !== turn || record && record.state === "cancelled";
    if (!isOutdated) play(clips, voice, options);
  }).catch(() => {
  });
}
function tell(clips, options, record) {
  if (isHeard(options)) speak(clips, options, record);
  else if (options.captions) showSilently(clips, options);
}
function hush() {
  turn += 1;
  voiceFreeAt = 0;
  captionsFreeAt = 0;
  const isCutShort = isTelling();
  captionTimers.splice(0).forEach(clearTimeout);
  if (doc && (isCutShort || hasCaption)) sendEvent(doc, new root.CustomEvent("kabiddice:hush"));
  hasCaption = false;
  for (const source of speaking.splice(0)) {
    try {
      source.stop();
    } catch (error) {
    }
  }
}
function narrateName(roll2, options, record) {
  hush();
  if (options.narrate !== "total") tell(withEndings(nameClips(roll2)), options, record);
}
function narrateResult(roll2, result, options, record, withName) {
  const told = withEndings(resultClips(roll2, result, options.narrate));
  const all = options.narrate === "total" ? told : withEndings(nameClips(roll2)).concat(".", told);
  if (isRushing()) hush();
  tell(withName ? all : told, options, record);
  lastClips = all;
}
function narrateNumber(number, options, record) {
  hush();
  tell(withEndings(numberClips(number)), options, record);
}
function sayAgain() {
  const isSilent = settings.narrate === "off" && hasVoice() && !settings.captions;
  const options = isSilent ? Object.assign({}, settings, { narrate: "roll" }) : settings;
  if (!lastClips.length || !isTold(options)) return false;
  hush();
  tell(lastClips, options);
  return true;
}

// src/random.js
var pool = new Uint32Array(64);
var used = pool.length;
function secureWord() {
  if (used === pool.length) {
    if (!root.crypto || !root.crypto.getRandomValues) {
      fail("No secure random source here. Pass the option “random”.");
    }
    root.crypto.getRandomValues(pool);
    used = 0;
  }
  return pool[used++];
}
function faceFrom(nextWord, sides) {
  const limit = WORD_RANGE - WORD_RANGE % sides;
  let word;
  do
    word = nextWord();
  while (word >= limit);
  return word % sides + 1;
}
function seededWords(seed) {
  const text = String(seed);
  let hash = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 3432918353);
    hash = hash << 13 | hash >>> 19;
  }
  const mixHash = () => {
    hash = Math.imul(hash ^ hash >>> 16, 2246822507);
    hash = Math.imul(hash ^ hash >>> 13, 3266489909);
    hash ^= hash >>> 16;
    return hash >>> 0;
  };
  let a = mixHash();
  let b = mixHash();
  let c = mixHash();
  let counter = mixHash();
  const next = () => {
    const word = (a + b | 0) + counter | 0;
    counter = counter + 1 | 0;
    a = b ^ b >>> 9;
    b = c + (c << 3) | 0;
    c = (c << 21 | c >>> 11) + word | 0;
    return word >>> 0;
  };
  for (let i = 0; i < 12; i++) next();
  return next;
}
function makeDrawer(options) {
  if (options.random) {
    return (sides) => {
      const share = options.random();
      if (typeof share !== "number" || !(share >= 0 && share < 1)) {
        fail("The “random” function must return a number from 0 up to 1.", share);
      }
      return Math.floor(share * sides) + 1;
    };
  }
  const nextWord = options.seed === null ? secureWord : seededWords(options.seed);
  return (sides) => faceFrom(nextWord, sides);
}
var sharedDrawer = makeDrawer(settings);
function renewSharedDrawer() {
  sharedDrawer = makeDrawer(settings);
}
function drawerFor(given, options) {
  const own = given && (given.seed !== void 0 || given.random !== void 0);
  return own ? makeDrawer(options) : sharedDrawer;
}

// src/records.js
var records = [];
var awayRecords = [];
var isOnPage = (record) => record.rolls.some(({ element }) => element.isConnected);
function addRecord(record) {
  records.push(record);
}
function removeRecord(record) {
  records = records.filter((other) => other !== record);
}
var allRolls = () => records.flatMap(({ rolls }) => rolls);
function gatherRecords() {
  const found = awayRecords.map((ref) => ref.deref()).filter((record) => record && record.rolls.length);
  awayRecords = [];
  for (const record of found) {
    records.push(record);
    if (!isOnPage(record)) continue;
    for (const roll2 of record.rolls) if (roll2.isWaiting()) watch(roll2);
  }
}
function settleRecords() {
  gatherRecords();
  records = records.filter((record) => {
    if (isOnPage(record)) return true;
    for (const roll2 of record.rolls) roll2.leavePage();
    awayRecords.push(holdLoosely(record));
    return false;
  });
}

// src/data/messages.js
var MESSAGES = {
  tooManyDice: "Use at most " + MAX_DICE.toLocaleString("en-US") + " dice in one roll.",
  tooManyTerms: "Use at most " + MAX_TERMS + " terms.",
  noDice: "Add at least one die, such as 1d6.",
  noDie: "Roll at least one die.",
  numberTooLarge: "Use numbers up to 1,000,000.",
  advantage: "Advantage is for a single die, such as 1d20 adv. For more dice write 4d6kh3.",
  scanTarget: "Scan an element, a list of elements or a CSS selector."
};

// src/roots.js
var ELEMENT = 1;
var TEXT = 3;
var DOCUMENT = 9;
var FRAGMENT = 11;
function rootsOf(target2) {
  if (target2 === void 0 || target2 === null) return [doc.body];
  let list;
  if (typeof target2 === "string") {
    try {
      list = doc.querySelectorAll(target2);
    } catch (error) {
      fail("“" + target2 + "” is not a CSS selector.", target2);
    }
  } else if (target2.nodeType) list = [target2.nodeType === DOCUMENT ? target2.body : target2];
  else if (isFunction(target2[Symbol.iterator])) list = target2;
  else fail(MESSAGES.scanTarget, target2);
  return Array.from(list, (node) => {
    if (!node || ![ELEMENT, TEXT, FRAGMENT].includes(node.nodeType)) fail(MESSAGES.scanTarget, target2);
    return node;
  });
}

// src/selection.js
function keepSelection(isTouched) {
  try {
    const selection = root.getSelection && root.getSelection();
    if (!selection || !selection.rangeCount) return ignore;
    const ends = [
      [selection.anchorNode, selection.anchorOffset],
      [selection.focusNode, selection.focusOffset]
    ].map(([node, offset]) => ({ node, offset, isMoved: isTouched(node, offset) }));
    if (!ends.some(({ isMoved }) => isMoved)) return ignore;
    return (placeOf) => {
      try {
        const [anchor, focus] = ends.map(
          ({ node, offset, isMoved }, i) => isMoved ? placeOf(node, offset, i) : [node, offset]
        );
        selection.setBaseAndExtent(anchor[0], anchor[1], focus[0], focus[1]);
      } catch (error) {
      }
    };
  } catch (error) {
    return ignore;
  }
}
var indexInParent = (node) => Array.prototype.indexOf.call(node.parentNode.childNodes, node);
function placeInPieces(pieces, offset) {
  const isIn = ({ start: start2, text }) => offset >= start2 && offset <= start2 + text.length;
  const plain = pieces.find((piece) => !piece.roll && isIn(piece));
  if (plain) return [plain.node, offset - plain.start];
  const { node, start } = pieces.find((piece) => piece.roll && isIn(piece));
  const at = indexInParent(node);
  return [node.parentNode, offset > start ? at + 1 : at];
}

// src/restore.js
var isUntouched = ({ pieces }) => pieces.every(({ node, text, roll: roll2 }, i) => {
  if (!node.parentNode || !roll2 && node.data !== text) return false;
  return i === 0 || node.previousSibling === pieces[i - 1].node;
});
function endRolls(record, rolls) {
  const own = record.rolls.filter((roll2) => rolls.includes(roll2));
  const focused = own.find(({ element }) => element.contains(element.getRootNode().activeElement));
  const parent = focused ? focused.element.parentElement : null;
  for (const roll2 of own) roll2.end();
  record.rolls = record.rolls.filter((roll2) => !own.includes(roll2));
  if (!record.rolls.length) removeRecord(record);
  return { record, own, parent };
}
function restoreText({ node, text, pieces, ends }) {
  const home = node.parentNode;
  const first = indexInParent(node);
  const count = pieces.length;
  const pieceWith = (other) => pieces.find((piece) => piece.node === other || piece.node.contains(other));
  const setSelection = keepSelection(
    (other, offset) => other === home ? offset > first : !!pieceWith(other)
  );
  for (const piece of pieces.slice(1)) piece.node.remove();
  node.appendData(text.slice(pieces[0].text.length));
  setSelection((other, offset, i) => {
    const before = ends[i];
    if (before && before.at[0] === other && before.at[1] === offset) return [node, before.offset];
    if (other === home) {
      const at = offset - first;
      if (at > count) return [home, offset - count + 1];
      return [node, at === count ? text.length : pieces[at].start];
    }
    const { start, roll: roll2 } = pieceWith(other);
    return [node, start + (roll2 ? 0 : offset)];
  });
}
function restorePieces({ pieces }, rolls) {
  for (const piece of pieces) {
    if (!rolls.includes(piece.roll)) continue;
    const plain = doc.createTextNode(piece.text);
    piece.node.replaceWith(plain);
    piece.node = plain;
    piece.roll = null;
  }
}
function moveFocus(parent) {
  if (!parent.hasAttribute("tabindex")) {
    parent.tabIndex = -1;
    const onBlur = () => {
      if (parent.getAttribute("tabindex") === "-1") parent.removeAttribute("tabindex");
    };
    parent.addEventListener("blur", onBlur, { once: true });
  }
  parent.focus({ preventScroll: true });
}
function restoreRolls(rolls) {
  const records2 = new Set(
    rolls.filter(({ isGone, record }) => !isGone && record).map(({ record }) => record)
  );
  const work = Array.from(records2, (record) => endRolls(record, rolls));
  for (const { record, own, parent } of work) {
    if (!record.rolls.length && isUntouched(record)) restoreText(record);
    else restorePieces(record, own);
    if (parent && parent.isConnected) moveFocus(parent);
  }
  return sumBy(work, ({ own }) => own.length);
}
function restore(target2) {
  if (!doc) return 0;
  const roots = target2 === void 0 || target2 === null ? null : rootsOf(target2);
  gatherRecords();
  const isWanted = ({ element }) => !roots || roots.some((root2) => root2.contains(element));
  const count = restoreRolls(allRolls().filter(isWanted));
  settleRecords();
  return count;
}

// src/simulate.js
var STEP = 1 / STEPS;
var DOWN = [0, 0, -1];
var STILL_SPEED = 0.05;
var STILL_SPIN = 0.3;
var TIRED_AFTER = 750;
var PROPPED = 42;
var FLAT = 0.9985;
var wobble = (width) => (Math.random() - 0.5) * width;
function lyingOf(body) {
  const { down, normal, distance } = body.lowestFace();
  const [x, y, z] = body.place;
  const ground = groundUnder(x, y, z);
  const isFlat = down > FLAT && z < ground + distance * body.radius * 1.04;
  return { isFlat, normal, height: ground + distance * body.radius };
}
function drawIn(body, tray) {
  const { place, velocity, radius } = body;
  if (!body.isInsideX) {
    velocity[0] += (clamp(place[0], tray.left + radius, tray.right - radius) - place[0]) * 40 * STEP;
  }
  if (!body.isInsideY) {
    velocity[1] += (clamp(place[1], tray.bottom + radius, tray.top - radius) - place[1]) * 40 * STEP;
  }
}
var speedOf = ({ velocity, radius }) => Math.hypot(velocity[0], velocity[1], velocity[2]) / radius;
var Simulation = class {
  // `fresh` bodies are new. `old` ones are dice of earlier throws, on their way or at rest.
  constructor(fresh, old, tray, hasVase) {
    this.fresh = fresh;
    this.old = old;
    this.all = old.concat(fresh);
    this.obstacles = (table.obstacles || []).map(({ body }) => body);
    this.tray = tray;
    this.paths = this.all.map(() => []);
    this.sounds = [];
    this.count = 0;
    this.delay = 0;
    if (hasVase) this.delay = VASE_EMPTY - 400;
    else if (fresh.some(({ isFar }) => isFar)) this.delay = 450;
  }
  // Runs until the last die is still, with a little to spare for the odd one that takes long.
  run(limit) {
    const longest = Math.max(limit, ...this.old.map(({ path }) => path ? path.end - table.clock : 0));
    const last = Math.ceil(longest * STEPS / 1e3);
    const spare = last + 1.2 * STEPS;
    let quiet = 0;
    this.record();
    while (quiet < 10) {
      const isInTime = this.count < last || this.count < spare && this.fresh.some(({ isDone }) => !isDone);
      if (!isInTime) break;
      quiet = this.step() ? 0 : quiet + 1;
      this.record();
      this.count += 1;
    }
  }
  // Writes down where every body is.
  record() {
    this.all.forEach(({ place, turn: turn2 }, i) => this.paths[i].push(...place, ...turn2));
  }
  // One step. Says whether anything moved.
  step() {
    const time = this.count * 1e3 / STEPS;
    const tired = Math.max(0, (time - this.delay - TIRED_AFTER) / 1e3);
    const present = this.obstacles.concat(this.all.filter(({ until }) => table.clock + time < until));
    this.moveOld(table.clock + time);
    for (const body of this.fresh) this.pull(body, time, tired);
    const contacts = this.findContacts(present, time, tired);
    settle(contacts);
    for (const body of present) body.isHeld = false;
    for (const { a, b, normalPush } of contacts) {
      if (!b || normalPush <= 0) continue;
      a.isHeld = true;
      b.isHeld = true;
    }
    this.noteSound(contacts, time);
    let hasMoved = false;
    for (const body of present) {
      if (body.isPinned) {
        if (body.path) hasMoved = true;
        continue;
      }
      if (body.isSet ? this.calmSet(body) : this.calmFresh(body, tired)) hasMoved = true;
      this.move(body);
    }
    return hasMoved;
  }
  // Moves the dice that are still on their way from an earlier throw. They keep to their paths.
  moveOld(now) {
    for (const body of this.old) {
      if (!body.path) continue;
      if (now <= body.path.end) {
        if (!body.isPinned) body.pin();
        const next = pathAt(body.path, now);
        body.velocity = scale(subtract(next.place, body.place), STEPS);
        body.place = next.place;
        body.turn = next.turn;
        body.turnPoints();
        continue;
      }
      body.path = null;
      body.unpin();
      if (body.die.base || body.die.isFixed) body.pin();
    }
  }
  // Gravity, the friction of rolling, and the pull into the window.
  pull(body, time, tired) {
    const { place, radius, velocity, spin } = body;
    velocity[2] -= body.gravity * STEP;
    const brake = body.calm && !lyingOf(body).isFlat ? 0 : tired;
    const isLow = place[2] < radius * 1.05;
    const slowed = Math.exp(-(isLow ? 0.5 + 5 * brake : 0.1) * STEP);
    const spinSlowed = Math.exp(-(isLow ? 0.9 + 9 * brake : 0.2) * STEP);
    velocity[0] *= slowed;
    velocity[1] *= slowed;
    spin[0] *= spinSlowed;
    spin[1] *= spinSlowed;
    spin[2] *= spinSlowed;
    const isLate = time > (body.isFar ? 700 : 250);
    const hasJustLeftVase = body.leftVaseAt > time - 250;
    if (isLate && !body.vase && !hasJustLeftVase) drawIn(body, this.tray);
  }
  // Everything that touches at this step.
  findContacts(present, time, tired) {
    const { tray } = this;
    const contacts = [];
    for (const body of present) {
      const { place, radius } = body;
      if (place[0] - radius >= tray.left && place[0] + radius <= tray.right) body.isInsideX = true;
      if (place[1] - radius >= tray.bottom && place[1] + radius <= tray.top) body.isInsideY = true;
      if (body.isSet && !body.isPinned) this.slowSet(body, tired);
      if (body.vase) {
        touchVase(contacts, body, time);
        if (!body.vase) place[2] = Math.max(place[2], radius * 0.5);
      }
      if (!body.isPinned) touchTable(contacts, body, tray);
    }
    for (let i = 0; i < present.length; i++) {
      for (let k = i + 1; k < present.length; k++) {
        if (this.canMeet(present[i], present[k])) touchEachOther(contacts, present[i], present[k]);
      }
    }
    return contacts;
  }
  // Can these two touch? Dice in a vase and dice on the table can only when both are of this throw.
  canMeet(a, b) {
    if (a.isPinned && b.isPinned) return false;
    if (a.isUndisturbed() && b.isUndisturbed()) return false;
    if (!!a.vase === !!b.vase) return true;
    const outside = a.vase ? b : a;
    return !outside.isSet && !outside.isPinned;
  }
  // Slows a die that slides flat over the table.
  slowSet(body, tired) {
    const { velocity, spin } = body;
    const speed = Math.hypot(velocity[0], velocity[1]);
    const kept = speed ? Math.max(0, 1 - (tired ? 0.3 : 0.8) * body.gravity * STEP / speed) : 0;
    velocity[0] *= kept;
    velocity[1] *= kept;
    spin[2] *= Math.exp(-14 * STEP);
  }
  // The hardest knock of a step can be heard.
  noteSound(contacts, time) {
    let hardest = 0;
    let body = null;
    for (const { a, hit, normalPush } of contacts) {
      if (hit > hardest && normalPush > 0) {
        hardest = hit;
        body = a;
      }
    }
    if (hardest > 3) this.sounds.push({ time, strength: Math.min(1, hardest / 16), size: body.radius });
  }
  // Lets a die that slides flat come to rest. Says whether it still moves.
  calmSet(body) {
    const { velocity, spin } = body;
    const speed = speedOf(body);
    const spinning = length(spin);
    if (speed < 0.02) {
      velocity[0] = 0;
      velocity[1] = 0;
    }
    if (spinning < 0.05) spin[2] = 0;
    return speed > 0.05 || spinning > 0.1;
  }
  // Lets a die of this throw come to rest. Says whether it still moves.
  calmFresh(body, tired) {
    const speed = speedOf(body);
    const spinning = length(body.spin);
    const { isFlat, normal, height } = lyingOf(body);
    const isSlow = speed < STILL_SPEED * 4 && spinning < STILL_SPIN * 2;
    const isCalm = isFlat ? isSlow : body.isHeld && speed < 0.12 && spinning < 0.16;
    body.calm = !body.vase && isCalm ? body.calm + 1 : 0;
    if (isSlow && isFlat) {
      body.stop();
      const straightened = turnBetween(NO_TURN, turnOnto(normal, DOWN), 0.3);
      body.turn = cleanTurn(joinTurns(straightened, body.turn));
      body.place[2] += (height - body.place[2]) * 0.3;
    } else if (body.calm > PROPPED) body.stop();
    else if (isSlow && !isFlat && !body.vase && !body.isHeld && tired > 0 && this.count % 8 === 0) {
      this.pushFromEdge(body, tired);
    }
    body.isDone = body.calm > PROPPED || isFlat && speed <= STILL_SPEED && spinning <= STILL_SPIN;
    if (body.isDone) return false;
    if (!body.calm) body.rest = this.count + 1;
    return true;
  }
  // Pushes a die away that leans on nothing but the edge of the window, which nobody can see.
  pushFromEdge(body, tired) {
    const { place, velocity, radius } = body;
    const { left, right, bottom, top } = this.tray;
    const reach = radius * 1.3;
    const wayFrom = (at, low, high) => {
      if (at < low + reach) return 1;
      return at > high - reach ? -1 : 0;
    };
    const x = wayFrom(place[0], left, right);
    const y = wayFrom(place[1], bottom, top);
    const push = radius * (2 + 3 * Math.min(1, tired));
    velocity[0] += x * push;
    velocity[1] += y * push;
    body.spin = add(body.spin, [-y * 3 + wobble(1), x * 3 + wobble(1), 0]);
  }
  // Moves and turns a body for one step.
  move(body) {
    const { place, velocity, spin } = body;
    place[0] += velocity[0] * STEP;
    place[1] += velocity[1] * STEP;
    place[2] += velocity[2] * STEP;
    const speed = length(spin);
    if (speed > 1e-9) body.turn = cleanTurn(joinTurns(turnAbout(spin, speed * STEP), body.turn));
    body.turnPoints();
  }
};
function simulate(fresh, old, tray, hasVase, limit) {
  const simulation = new Simulation(fresh, old, tray, hasVase);
  simulation.run(limit);
  const from = table.clock;
  const end = from + simulation.count * 1e3 / STEPS;
  return {
    paths: simulation.paths.map((steps) => ({ from, end, steps: Float32Array.from(steps) })),
    sounds: simulation.sounds,
    failures: fresh.filter((body) => !body.isDone || !body.isInsideX || !body.isInsideY).length
  };
}
function neighborsOf(at, bodies, now) {
  const isNeighbor = (body, i) => {
    if (i === at || body.until <= now) return false;
    const contacts = [];
    touchEachOther(contacts, body, bodies[at]);
    return contacts.length > 0;
  };
  return bodies.map((_, i) => i).filter((i) => isNeighbor(bodies[i], i));
}

// src/throw.js
var LONGEST = 1900;
var PATIENCE = 1300;
var MAX_TRIES = 6;
var tumble = (width) => [wobble(width), wobble(width), wobble(width)];
function rowFor(count) {
  if (count < 4) return count;
  return count < 9 ? 3 : 4;
}
function placeInRows(i, width, count) {
  const row = Math.floor(i / width);
  return { row, aside: i % width - (Math.min(width, count - row * width) - 1) / 2 };
}
var Starter = class {
  // `radius` is that of a die as drawn, `largest` that of the largest body.
  constructor(parts, radius, plan, vase) {
    this.parts = parts;
    this.radius = radius;
    this.plan = plan;
    this.vase = vase;
    this.goal = { x: plan.goal.x, y: -plan.goal.y };
    this.largest = Math.max(...parts.map(({ kind }) => radius * bulkOf(kind)));
    this.rowWidth = Math.max(1, Math.min(8, Math.ceil(Math.sqrt(parts.length * 0.8))));
  }
  // One set of bodies. Every call gives another throw.
  bodies() {
    return this.parts.map((part, i) => {
      const size = this.radius * bulkOf(part.kind);
      const turn2 = cleanTurn([wobble(1), wobble(1), wobble(1), wobble(1) || 1]);
      if (this.vase) return this.fromVase(part, i, size, turn2);
      if (typeof part.popsFrom === "number") return this.fromDie(part, i, size, turn2);
      return WINDOW_CORNERS[part.from] ? this.fromCorner(part, size, turn2) : this.fromHand(part, i, size, turn2);
    });
  }
  // In layers, in the belly of the vase.
  fromVase({ kind }, i, size, turn2) {
    const { vase, largest } = this;
    const room = Math.max(0, vase.radius * 0.86 - largest);
    const hasMiddle = room > 1.9 * largest;
    let layer = room > 0.55 * largest ? 2 : 1;
    if (room > largest * 0.95) {
      layer = Math.max(3, Math.floor(6.283 * room / (2.05 * largest))) + (hasMiddle ? 1 : 0);
    }
    const level = Math.floor(i / layer);
    const angle = i % layer / layer * 6.283 + level * 0.7;
    const away = layer > 3 && i % layer === 0 && hasMiddle ? 0 : room;
    const pose = vasePose(vase, 0);
    const inside = [
      Math.cos(angle) * away,
      Math.sin(angle) * away,
      vase.radius * 0.42 + largest * (0.6 + 1.5 * level)
    ];
    const body = dieBody(kind, size, add(pose.place, rotate(pose.turn, inside)), turn2);
    body.vase = vase;
    body.spin = tumble(14);
    return body;
  }
  // Out of the die that set it off: up, and a little to one side.
  fromDie({ kind, popsFrom }, i, size, turn2) {
    const { goal, plan, parts } = this;
    const origin = table.dice.find(({ owner, index }) => owner === plan.owner && index === popsFrom);
    const angle = Math.random() * TAU;
    const x = origin ? origin.x : goal.x;
    const y = origin ? -origin.y : goal.y;
    const below = parts.slice(0, i).filter((other) => other.popsFrom === popsFrom).length;
    const place = [
      x + Math.cos(angle) * size * 0.3 + (i % 3 - 1) * size * 0.4,
      y + Math.sin(angle) * size * 0.3,
      size * (2.3 + 2.1 * below)
    ];
    const body = dieBody(kind, size, place, turn2);
    body.velocity = [
      Math.cos(angle) * size * (5 + Math.random() * 4),
      Math.sin(angle) * size * (5 + Math.random() * 4),
      size * 13
    ];
    body.spin = tumble(26);
    body.isInsideX = true;
    body.isInsideY = true;
    return body;
  }
  // A loose handful from the corner, low over the table and already rolling. All of it gets to the middle at
  // about the same time as the handfuls from the other corners.
  fromCorner(part, size, turn2) {
    const { goal, largest } = this;
    const handful = this.parts.filter((other) => other.from === part.from);
    const { row, aside } = placeInRows(handful.indexOf(part), rowFor(handful.length), handful.length);
    const [isRight, isBottom] = WINDOW_CORNERS[part.from];
    const x = isRight ? stage.width + largest * 1.6 : -largest * 1.6;
    const y = isBottom ? -stage.height - largest * 1.6 : largest * 1.6;
    const dx = goal.x - x;
    const dy = goal.y - y;
    const distance = Math.hypot(dx, dy) || 1;
    const ux = dx / distance;
    const uy = dy / distance;
    const side = aside * 2.35 * largest + wobble(0.3 * largest);
    const back = row * 2.5 * largest + Math.random() * 0.6 * largest;
    const way = distance + back;
    const aim = side * 0.35 + wobble(1.6 * largest);
    const speed = way / 0.62 * (0.95 + Math.random() * 0.1);
    const toX = ux * way - uy * (aim - side);
    const toY = uy * way + ux * (aim - side);
    const toLength = Math.hypot(toX, toY);
    const place = [x - ux * back - uy * side, y - uy * back + ux * side, size * (1.15 + Math.random() * 0.5)];
    const body = dieBody(part.kind, size, place, turn2);
    body.velocity = [toX / toLength * speed, toY / toLength * speed, size * 2];
    body.isFar = true;
    body.spin = add([-body.velocity[1] / size, body.velocity[0] / size, 0], tumble(8));
    return body;
  }
  // From a hand beside the goal, in rows, so fast that the dice roll out about there.
  fromHand({ kind }, i, size, turn2) {
    const { parts, plan, goal, largest } = this;
    const x = plan.hand.x;
    const y = -plan.hand.y;
    const dx = goal.x - x;
    const dy = goal.y - y;
    const distance = Math.hypot(dx, dy) || 1;
    const ux = dx / distance;
    const uy = dy / distance;
    const pace = distance / (sumBy(parts, (other) => traitsOf(other.kind).glide) / parts.length);
    const { row, aside } = placeInRows(i, this.rowWidth, parts.length);
    const back = row * 2.12 * largest + Math.random() * 0.1 * largest;
    const place = [
      x - ux * back - uy * aside * 2.12 * largest,
      y - uy * back + ux * aside * 2.12 * largest,
      largest * (2.7 + 0.5 * Math.random())
    ];
    const body = dieBody(kind, size, place, turn2);
    const speed = pace * (0.93 + Math.random() * 0.14) + back * 0.9;
    body.velocity = [
      ux * speed + wobble(size * 1.5),
      uy * speed + wobble(size * 1.5),
      largest * (1 + Math.random() * 3)
    ];
    body.spin = add([-uy * speed / size * 0.7, ux * speed / size * 0.7, 0], tumble(12));
    return body;
  }
};
var goneAt = (die2) => die2.rest + die2.hold + (die2.slot ? 0 : FADE * 0.6);
function bodiesOnTable() {
  const { clock } = table;
  return table.dice.filter((die2) => !die2.isOver && !die2.isFlying && clock < goneAt(die2)).map((die2) => {
    const now = pathAt(die2.path, clock);
    const body = dieBody(die2.kind, die2.radius * bulkOf(die2.kind), now.place, now.turn);
    body.die = die2;
    body.until = goneAt(die2);
    body.isInsideX = true;
    body.isInsideY = true;
    if (clock < die2.path.end) body.path = die2.path;
    else {
      body.setDown();
      if (die2.base || die2.isFixed) body.pin();
    }
    return body;
  });
}
function throwDice(parts, radius, plan, hasVase) {
  const tray = { left: 4, right: stage.width - 4, bottom: 4 - stage.height, top: -4 };
  const largest = Math.max(...parts.map(({ kind }) => radius * bulkOf(kind)));
  const goal = { x: plan.goal.x, y: -plan.goal.y };
  const vase = hasVase ? makeVase(goal, plan.side, largest, parts.length) : null;
  const starter = new Starter(parts, radius, plan, vase);
  const limit = (vase ? VASE_EMPTY - 500 : 0) + LONGEST + (plan.isAuto ? 0 : PATIENCE);
  const start = Date.now();
  let best = null;
  for (let i = 0; i < MAX_TRIES; i++) {
    const bodies = starter.bodies();
    const old = bodiesOnTable();
    const run = simulate(bodies, old, tray, hasVase, limit);
    if (!best || run.failures < best.run.failures) best = { bodies, old, run, vase };
    if (!best.run.failures || Date.now() - start > (hasVase ? 200 : 60)) break;
  }
  return best;
}
function lowestFace(kind, turn2) {
  let lowest = null;
  for (const face of solidOf(kind).faces) {
    const normal = rotate(turn2, face.normal);
    if (!lowest || normal[2] < lowest.normal[2]) lowest = { face, normal };
  }
  return lowest;
}
function pouredAt({ leftVaseAt, vase }) {
  if (leftVaseAt) return table.clock + leftVaseAt;
  return vase ? Infinity : 0;
}
function turnToNumber(part, radius, path) {
  const { value } = part;
  const { steps } = path;
  const end = lastStep(path) * STEP_SIZE;
  const turnAt = (at) => Array.from(steps.subarray(at + 3, at + STEP_SIZE));
  const turn2 = turnAt(end);
  const { face, normal } = lowestFace(part.kind, turn2);
  const base = groundUnder(steps[end], steps[end + 1], steps[end + 2]);
  const sits = face.distance * (radius * bulkOf(part.kind));
  const kind = isPrism(part.kind) ? prismFor(value, face.ring.length === 5) : part.kind;
  const flat = joinTurns(turnOnto(normal, [0, 0, -1]), turn2);
  const renumbering = relabel(kind, value, flat) || NO_TURN;
  for (let at = 0; at < steps.length; at += STEP_SIZE) {
    steps.set(joinTurns(turnAt(at), renumbering), at + 3);
  }
  return { kind, base, sits, rise: base + sits - steps[end + 2], normal, pose: turnAt(end) };
}
function makeDie(part, radius, plan, body, path) {
  const { value } = part;
  const { kind, base, sits, rise, normal, pose } = turnToNumber(part, radius, path);
  const up = scale(normal, -1);
  const levels = meshOf(kind, "fine").faces.flatMap(
    ({ labels }) => labels.map(({ center }) => dot(rotate(pose, center), up))
  );
  const size = radius * bulkOf(part.kind);
  const count = lastStep(path);
  return {
    kind,
    value,
    radius,
    tint: part.tint || tintOf(part.look),
    isDropped: part.isDropped,
    index: part.index,
    slot: part.slot || null,
    // the small die in the text it flies to
    owner: plan.owner,
    batch: plan.batch,
    isAuto: plan.isAuto,
    onLand: part.onLand,
    onRemoved: part.onRemoved,
    // Its way and its times, on the clock of the table.
    path,
    start: table.clock,
    rest: table.clock + Math.min(count, body.rest) * 1e3 / STEPS,
    hold: plan.hold,
    // how long it lies
    pouredAt: pouredAt(body),
    // How it lies: whether it leans on another die or lies on one, on which, and how high it and its table
    // are.
    isPropped: normal[2] > -FLAT || Math.abs(rise) > 0.05 * size,
    restsOn: [],
    isFixed: false,
    // no other die may push it away
    base,
    sits,
    pose,
    up,
    flatPose: restingPose(kind, value),
    topLevel: Math.max(...levels),
    // Where it is now.
    x: 0,
    y: 0,
    height: 0,
    below: 0,
    // the height of what is under it
    turn: pose,
    ground: 1,
    // how clearly its shadow shows
    isStill: false,
    isFlying: false,
    takeoff: null,
    // where it was when it began to fly to its slot
    isSudden: false,
    // it comes and goes without a fade
    hasLanded: false,
    // its number has been told
    isOver: false
  };
}

// src/launch.js
var HOLD = 1400;
var HOLD_IN_TEXT = 380;
var WAITING = 1e7;
var CROWD = 20;
var isWithoutMotion = (options) => options.motion === "none" || !doc || doc.hidden || !doc.body || options.maxAnimated < 1 || media("(prefers-reduced-motion: reduce)");
function holdFor({ hold }, isText) {
  if (hold !== null) return hold;
  return isText ? HOLD_IN_TEXT : HOLD;
}
var longestThrow = (options) => (LONGEST + holdFor(options, true) + FLIGHT) / options.speed + 100;
function launch(specs, options, plan, onLand) {
  const told = specs.map(() => false);
  const tell2 = (i) => {
    if (told[i]) return;
    told[i] = true;
    onLand(i);
  };
  const tellAll = () => specs.forEach((_, i) => tell2(i));
  if (isMoving(specs, options, plan, tell2)) return;
  if (!plan.isText && !isRushing()) showLying(specs, options, plan);
  if (isInPageCode()) postpone(plan.owner, !!plan.isAuto, tellAll);
  else tellAll();
}
function dropBatch(batch) {
  table.dice = table.dice.filter((die2) => die2.batch !== batch);
}
function isMoving(specs, options, plan, tell2) {
  const batch = {};
  try {
    return animate(specs, options, plan, tell2, batch);
  } catch (error) {
    dropBatch(batch);
    return false;
  }
}
function showLying(specs, options, plan) {
  if (!doc || !doc.body || doc.hidden || options.maxAnimated < 1) return;
  table.dice = table.dice.filter((die2) => !die2.isSudden || die2.owner === plan.owner);
  const batch = {};
  const lyingPlan = Object.assign({}, plan, { isLying: true });
  try {
    if (!animate(specs, Object.assign({}, options, { sound: false }), lyingPlan, () => {
    }, batch)) return;
    skipToEnd(batch);
    paintFrame();
  } catch (error) {
    dropBatch(batch);
  }
}
function skipToEnd(batch) {
  const own = table.dice.filter((die2) => die2.batch === batch);
  const ahead = Math.max(...own.map((die2) => die2.path.end)) - table.clock;
  for (const { path } of table.dice) {
    if (path.from !== table.clock) continue;
    path.from -= ahead;
    path.end -= ahead;
  }
  for (const die2 of own) {
    die2.isSudden = true;
    die2.hasLanded = true;
    die2.start -= ahead + 1e3;
    die2.rest -= ahead;
  }
  for (const obstacle of table.obstacles || []) obstacle.start -= 1e3;
  followPaths();
}
function roomFor2(options, { isLying, isChained }) {
  if (isWithoutMotion(options) && !isLying || isRushing() && isChained) return 0;
  return Math.max(0, Math.floor(Math.min(options.maxAnimated, MAX_ANIMATED - table.dice.length)));
}
function partsOf2(specs, room, plan, tell2) {
  const parts = [];
  let shown = 0;
  let waiting = 0;
  while (shown < specs.length) {
    const i = shown;
    const spec = specs[i];
    const solids2 = solidsFor(spec.sides, spec.value);
    if (parts.length + solids2.length > room) break;
    shown += 1;
    waiting += 1;
    let left = solids2.length;
    const onLand = () => {
      left -= 1;
      if (left) return;
      tell2(i);
      waiting -= 1;
      if (waiting) return;
      for (let k = shown; k < specs.length; k++) tell2(k);
    };
    for (const [kind, value] of solids2) {
      parts.push(Object.assign({}, spec, { kind, value, onLand, onRemoved: plan.onRemoved }));
    }
  }
  return parts;
}
function comesFromVase({ from }, { isAuto, isLying }, parts) {
  if (from !== "vase" && from !== "cup") return false;
  return !isAuto && !isLying && !parts.some(({ popsFrom }) => typeof popsFrom === "number");
}
function radiusFor({ size }, count, hasVase) {
  const { width, height } = stage;
  const share = (hasVase ? 0.2 : 0.3) * width * height / (count * Math.PI);
  return Math.max(13, Math.min(size / 2, hasVase ? width / 15 : Infinity, Math.sqrt(share) / 1.2));
}
function planThrow(options, plan, batch, radius, hasVase) {
  const { width, height } = stage;
  const goal = plan.place(radius, width, height);
  const side = goal.x > width / 2 ? -1 : 1;
  const hand = {
    x: clamp(goal.x + side * 420, -radius * 2, width + radius * 2),
    y: clamp(goal.y - 150, -radius, height)
  };
  if (hasVase) goal.x = clamp(goal.x, radius * 3, width - radius * 3);
  return {
    goal,
    hand,
    side: hasVase ? -side : side,
    owner: plan.owner,
    batch,
    isAuto: !!plan.isAuto,
    hold: holdFor(options, plan.isText)
  };
}
function makeRoom(count) {
  let crowd = table.dice.length + count;
  for (const die2 of table.dice) {
    if (crowd <= CROWD || die2.slot || !die2.hasLanded) continue;
    die2.hold = Math.min(die2.hold, table.clock - die2.rest);
    crowd -= 1;
  }
}
function findProps(dice, bodies, allDice) {
  const first = allDice.length - dice.length;
  dice.forEach((die2, i) => {
    if (!die2.isPropped) return;
    die2.isFixed = true;
    die2.restsOn = neighborsOf(first + i, bodies, die2.path.end).map((k) => allDice[k]);
    for (const other of die2.restsOn) other.isFixed = true;
  });
}
function setHolds(dice, plan, hold, lastRest) {
  for (const die2 of dice) {
    if (!die2.slot) die2.hold = plan.hasMore ? WAITING : die2.hold + lastRest - die2.rest;
  }
  if (!plan.hasMore && plan.owner) {
    for (const die2 of table.dice) {
      if (die2.owner === plan.owner && die2.hold === WAITING) die2.hold = hold + lastRest - die2.rest;
    }
  }
  for (let round = 0; round < 4; round++) {
    for (const die2 of dice) {
      for (const other of die2.restsOn) {
        if (die2.hold >= WAITING || other.hold >= WAITING) continue;
        other.hold = Math.max(other.hold, die2.rest + die2.hold - other.rest);
      }
    }
  }
}
function animate(specs, options, plan, tell2, batch) {
  const room = roomFor2(options, plan);
  if (room) {
    openStage(options.renderer);
    if (!stage.renderer && !stage.ctx) closeStage();
  }
  if (!room || !stage) return false;
  keepStage();
  const parts = partsOf2(specs, room, plan, tell2);
  if (!parts.length) {
    if (!table.dice.length) releaseStage();
    return false;
  }
  const hasVase = comesFromVase(options, plan, parts);
  const radius = radiusFor(options, parts.length, hasVase);
  const throwPlan = planThrow(options, plan, batch, radius, hasVase);
  const { goal, side, hold } = throwPlan;
  table.pace = options.speed;
  if (options.obstacles.length && !plan.isAuto && !table.dice.length) {
    const kinds = Array.from(new Set(options.obstacles));
    table.obstacles = layOut(kinds, { x: goal.x, y: -goal.y }, hasVase ? side : -side, radius);
  }
  if (hasVase) makeRoom(parts.length);
  const { bodies, old, run, vase } = throwDice(parts, radius, throwPlan, hasVase);
  old.forEach((body, i) => {
    body.die.path = run.paths[i];
  });
  const dice = parts.map((part, i) => makeDie(part, radius, throwPlan, bodies[i], run.paths[old.length + i]));
  table.dice.push(...dice);
  dice.forEach(followPath);
  if (vase) table.vases.push(Object.assign(vase, { start: table.clock, batch }));
  if (options.sound) addSounds(run.sounds);
  const lastRest = Math.max(...dice.map(({ rest }) => rest));
  findProps(dice, old.concat(bodies), old.map(({ die: die2 }) => die2).concat(dice));
  setHolds(dice, plan, hold, lastRest);
  startFrames();
  const longest = lastRest - table.clock + hold + FLIGHT;
  setTimeout(
    () => {
      if (dice.some((die2) => !die2.hasLanded)) landDice((die2) => dice.includes(die2));
    },
    longest / table.pace + 2500
  );
  return true;
}
function addSounds(sounds) {
  table.sounds.push(
    ...sounds.map(({ time, strength, size }) => ({ time: table.clock + time, strength, size }))
  );
  table.sounds.sort((a, b) => a.time - b.time);
}

// src/long-patterns.js
var ONE_TO_TEN = SMALL_NUMBERS.slice(1, 11).join("|");
var PLURALS = SMALL_NUMBERS.slice(1, 11).map((_, i) => FACE_PLURALS[i + 1]);
var COMPARISON = ">=|=>|<=|=<|<>|!=|==?|>|<|≥|≤";
var ALSO = String.raw`(?:,\s*)?(?:(?:and|then)\s+)?`;
var exact = (source) => new RegExp(source, "y");
var anyCase = (source) => new RegExp(source, "iy");
var ROLL = {
  // “/roll …”, “!r …”.
  command: /\s*(?:[/!]\s*r(?:oll)?\b\s*)?/iy,
  sets: anyCase(
    String.raw`(\d+)\s+(?=\d*d(?:%|f|\d)|[({])|(\d+|${ONE_TO_TEN.replace("one|", "")})\s+sets?\s+of\s+`
  ),
  rounded: /,?\s*round(?:ed)?(?:\s+(down|up))?(?![a-z])/iy,
  against: /(?:against|versus|vs\.?|to\s+beat)\s+(\d+)(?![a-z\d])/iy,
  // A damage type has a pattern of its own.
  label: /\s*\[([^[\]]{1,60})\]/y
};
var ARITHMETIC = {
  minus: /-/y,
  plus: /\+/y,
  power: /\*\*|\^/y,
  product: /\*|\/|%|x(?=\s*[\d({d])|(?:times|multiplied by|divided by)(?![a-z])|(?<=\)\s*)(?=\()/iy,
  sum: /\+|-|(?:plus|minus)(?![a-z])/iy,
  open: /\(/y,
  close: /\)/y,
  comma: /,/y,
  openGroup: /\{/y,
  closeGroup: /\}/y,
  call: /(floor|ceil|round|abs|min|max)\s*\(/iy,
  half: /(half|double|twice)\s+(?:of\s+)?/iy,
  repeat: /(\d+)\s*x\s*(?=[({]|\d*d(?:%|f|\d))/iy,
  best: /(?:the\s+)?(better|best|higher|highest|worse|worst|lower|lowest)\s+of\s+/iy,
  nextOfBest: /,?\s*(?:and|or)(?![a-z])|,/iy,
  number: /\d+(?:\.\d+)?/y
};
var DICE = {
  die: /d(%|f(?![a-z])|\d+)/iy,
  dieBehindBrackets: /d(?:%|f|\d)/iy,
  count: /(\d*)(?=d(?:%|f(?![a-z])|\d))/iy,
  digits: /\d+/y,
  countInWords: anyCase(String.raw`(${ONE_TO_TEN})\s+(?=d(?:%|\d))`),
  coinsOrFate: anyCase(String.raw`(\d+|an?|${ONE_TO_TEN})\s+(?:(fate|fudge)\s+(?:dice|die)|coins?)(?![a-z])`)
};
var CHOICE = {
  comparison: exact(COMPARISON),
  if: /if(?![a-z])/iy,
  is: /(?:is|are)(?![a-z])/iy,
  comparisonInWords: anyCase(
    String.raw`(?:is|are)(?![a-z])\s*(?:(at\s+least)|(at\s+most)|` + String.raw`((?:more|greater|higher|larger)\s+than|over|above)|` + String.raw`((?:less|lower|smaller|fewer)\s+than|under|below)|` + String.raw`(not)(?:\s+equal\s+to)?|(?:exactly|equal\s+to))?(?![a-z])`
  ),
  orMore: /or\s+(?:(more|higher|better|above|over|greater)|less|lower|fewer|under|below)(?![a-z])/iy,
  thenAhead: /then(?![a-z])/iy,
  then: /,?\s*then(?![a-z])/iy,
  otherwise: /[,;]?\s*(?:otherwise|or\s+else|else)(?![a-z])/iy,
  question: /\?/y,
  colon: /:/y,
  // Words such as “hit” are no roll.
  answer: anyCase(
    String.raw`(?:d(?:%|f|\d)|if|floor|ceil|round|abs|min|max|half|double|twice|the|` + String.raw`better|best|higher|highest|worse|worst|lower|lowest|an?|${ONE_TO_TEN})(?![a-z])|d\d`
  )
};
var CHANGE_WORDS = {
  // “6”, “sixes”, “each 1”, “9 or higher”, “2 or less”, “5+”.
  face: anyCase(
    String.raw`\s*(?:an?\s+|each\s+|every\s+|the\s+|all\s+)?(?:(\d+)s?|(${PLURALS.join("|")}))` + String.raw`(\+|\s+(?:or|and)\s+(?:more|higher|better|up|above|over|less|lower|fewer|under|below))?` + String.raw`(?![a-z\d])`
  ),
  keep: anyCase(
    ALSO + String.raw`(keep|keeping|take|taking|use|using|drop|dropping|lose)\s+(?:the\s+)?` + String.raw`(?:(lowest|highest|worst|best|low|high)\s*)?(?:(\d+|${ONE_TO_TEN})\b)?\s*` + String.raw`(lowest|highest)?(?:\s+(?:dice|die|rolls?|results?))?(?![a-z])`
  ),
  advantage: /(?:with\s+)?(advantage|disadvantage|adv|dis)(?![a-z])/iy,
  reroll: anyCase(ALSO + String.raw`re-?roll(?:ing|s)?(?![a-z])`),
  once: /\s+once(?![a-z])/iy,
  explode: anyCase(
    ALSO + String.raw`(explod(?:e|es|ing)|compound(?:s|ing)?|pil(?:e|es|ing)\s+up|penetrat(?:e|es|ing))(?![a-z])`
  ),
  on: /\s+on(?![a-z])/iy,
  onlyOnce: /,?\s+(?:only\s+)?once(?![a-z])/iy,
  lessOne: /,?\s*each\s+extra\s+(?:one\s+|die\s+)?less\s+1(?!\d)/iy,
  limit: anyCase(
    String.raw`(?:,\s*)?(?:(?:and|each)\s+)?` + String.raw`(at\s+least|minimum(?:\s+of)?|min|at\s+most|maximum(?:\s+of)?|max)\s+` + String.raw`(\d+)(?:\s+each)?(?![a-z\d])`
  ),
  count: anyCase(ALSO + String.raw`count(?:ing|s)?(?![a-z])`),
  successes: /\s+(?:the\s+)?(?:successes|hits)(?:\s+(?:on|of|with))?/iy,
  evenOrOdd: /\s+(?:the\s+)?(even|odd)(?:\s+(?:dice|ones|numbers))?(?![a-z])/iy,
  takeOff: anyCase(
    ALSO + String.raw`(?:less|minus|subtract|take\s+off)\s+(?=(?:each|every)\s+\d|\d+s(?![a-z])|` + String.raw`(?:${PLURALS.slice(0, 6).join("|")})(?![a-z]))`
  )
};
var CHANGE_SIGNS = {
  comparison: exact(String.raw`\s*(${COMPARISON})\s*(-?\d+)`),
  bareNumber: /(-?\d+)/y,
  extraDice: /([AD])(\d*)(?![a-z])/y,
  // 1d20A2: with two more dice, the highest counts
  even: /even(?![a-z])/iy,
  odd: /odd(?![a-z])/iy,
  explode: /(!!p|!!|!p|!o|!|xo(?![a-z])|x(?![a-z({])(?!\d*d(?:\d|%|f))|ie(?![a-z])|e(?![a-z]))/iy,
  reroll: /r(r|o)?(?![a-z])/iy,
  least: /m(?:in?)?(\d+)/iy,
  most: /max?(\d+)/iy,
  sort: /s([ad])?(?![a-z\d])/iy,
  critical: /c([sf])(?![a-z])/iy,
  keep: /(?!d(?:iv|is))(kh|kl|dh|dl|ph|pl|k|d)(\d*)(?=$|[^a-z]|[kdpmrtsceix])/iy,
  target: /t(\d+)/iy,
  failures: /f(?=[\d<>=\s])/iy
};
var SAME_COMPARISON = { "=>": ">=", "=<": "<=", "<>": "!=", "==": "=", "≥": ">=", "≤": "<=" };
var SAME_OPERATION = {
  "^": "**",
  "x": "*",
  "": "*",
  "times": "*",
  "multiplied by": "*",
  "divided by": "/",
  "plus": "+",
  "minus": "-"
};

// src/choice-reader.js
var numberNode = (n) => ({ kind: "number", n });
function isQuestionAhead(reader) {
  const { text, openIfs } = reader;
  let at = reader.placeAfterSpace();
  const mark = reader.matchAt(CHOICE.comparison, at);
  if (!mark) return false;
  const isWordAt = (pattern2, place) => openIfs > 0 && !!reader.matchAt(pattern2, place) && !/[a-z]/i.test(text[place - 1]);
  let depth2 = 0;
  for (at += mark[0].length; at < text.length; at++) {
    const letter = text[at];
    if (/[([{]/.test(letter)) depth2++;
    else if (/[)\]}]/.test(letter)) {
      if (depth2 === 0) return /^\s*\?/.test(text.slice(at + 1));
      depth2--;
    } else if (depth2 === 0) {
      if (letter === "?" || isWordAt(CHOICE.thenAhead, at)) return true;
      if (letter === ":" || letter === "," && !openIfs) return false;
      if (reader.matchAt(CHOICE.comparison, at) || isWordAt(CHOICE.is, at)) return false;
    }
  }
  return false;
}
function operationInWords([, atLeast, atMost, moreThan, lessThan, not]) {
  if (atLeast) return ">=";
  if (atMost) return "<=";
  if (moreThan) return ">";
  if (lessThan) return "<";
  return not ? "!=" : "=";
}
function readComparisonInWords(reader, node) {
  const words = reader.eat(CHOICE.comparisonInWords);
  if (!words) {
    reader.refuse("Say what to compare with, as in “if 1d6 is more than 3 then 2d6, otherwise 1”.");
  }
  node.op = operationInWords(words);
  node.b = reader.readSum();
  reader.skipSpace();
  if (node.op !== "=") return words;
  const orMore = reader.eat(CHOICE.orMore);
  if (orMore) node.op = orMore[1] ? ">=" : "<=";
  return orMore;
}
function comparisonInBrackets(node) {
  const inner = node.kind === "sum" && !node.times ? node.a : null;
  if (!inner || inner.kind !== "if") return null;
  const isYesOrNo = inner.items.every((item, i) => item.kind === "number" && item.n === 1 - i);
  return isYesOrNo ? inner : null;
}
function readAnswer(reader) {
  reader.skipSpace();
  const isWord = /[a-z“"']/i.test(reader.text[reader.at] || "");
  if (isWord && !reader.matchAt(CHOICE.answer, reader.at)) {
    reader.refuse("For each answer, write dice or a number, such as 2d6 or 0.");
  }
  return readChoice(reader);
}
function readAnswers(reader, inWords) {
  const yes = readAnswer(reader);
  reader.skipSpace();
  if (reader.eat(inWords ? CHOICE.otherwise : CHOICE.colon)) return [yes, readAnswer(reader)];
  if (!inWords) {
    reader.refuse("Write : and what to roll when the answer is no, as in 1d6 > 3 ? 2d6 : 1.");
  }
  return [yes, numberNode(0)];
}
function readChoice(reader) {
  reader.skipSpace();
  const start = reader.at;
  const inWords = !!reader.eat(CHOICE.if);
  if (inWords) reader.openIfs++;
  const first = reader.readSum();
  const node = { kind: "if", op: "!=", a: first, b: numberNode(0), items: null };
  reader.skipSpace();
  let compared = null;
  if (inWords || isQuestionAhead(reader)) compared = reader.eat(CHOICE.comparison);
  if (compared) {
    node.op = SAME_COMPARISON[compared[0]] || compared[0];
    node.b = reader.readSum();
  } else if (inWords) compared = readComparisonInWords(reader, node);
  reader.skipSpace();
  if (!inWords && compared && reader.text[reader.at] === ")") {
    node.items = [numberNode(1), numberNode(0)];
    return node;
  }
  const inner = compared ? null : comparisonInBrackets(first);
  if (inner) Object.assign(node, { op: inner.op, a: inner.a, b: inner.b });
  if (inWords) {
    reader.openIfs--;
    if (!reader.eat(CHOICE.then)) {
      reader.refuse("Write “then” and what to roll, as in “if 1d6 is more than 3 then 2d6, otherwise 1”.");
    }
  } else if (!reader.eat(CHOICE.question)) return first;
  node.items = readAnswers(reader, inWords);
  node.index = start;
  return node;
}

// src/change-reader.js
var MAX_CHANGES = 12;
var isEqual = (n) => ({ op: "=", n });
var lowestFace2 = (sides) => sides === FATE ? -1 : 1;
function numberOf(word) {
  if (word === void 0 || word === "") return null;
  return /^\d+$/.test(word) ? Number(word) : SMALL_NUMBERS.indexOf(word.toLowerCase());
}
var faceOfPlural = (plural) => Number(Object.keys(FACE_PLURALS).find((n) => FACE_PLURALS[n] === plural));
function readFace(reader) {
  const match = reader.eat(CHANGE_WORDS.face);
  if (!match) return null;
  const [, digits, plural, more] = match;
  let op = "=";
  if (more) op = /less|lower|fewer|under|below/i.test(more) ? "<=" : ">=";
  return { op, n: digits ? Number(digits) : faceOfPlural(plural.toLowerCase()) };
}
function readTest(reader, bareOp) {
  if (isQuestionAhead(reader)) return null;
  const match = reader.eat(CHANGE_SIGNS.comparison);
  if (!match) {
    const bare = bareOp ? reader.eat(CHANGE_SIGNS.bareNumber) : null;
    return bare && { op: bareOp, n: Number(bare[1]) };
  }
  const sign = match[1];
  const n = Number(match[2]);
  if (sign === ">") return { op: ">=", n: reader.strict ? n + 1 : n };
  if (sign === "<") return { op: "<=", n: reader.strict ? n - 1 : n };
  return { op: SAME_COMPARISON[sign] || sign, n };
}
var addPick = (node, which, n) => node.picks.push({ which, n: n === null ? 1 : n });
function addExtraDice(reader, pool2, extra, isHigh) {
  pool2.count += extra;
  reader.dice += extra;
  pool2.edge = extra === 1;
  addPick(pool2, isHigh ? "kh" : "kl", 1);
}
function keepInWords(reader, node) {
  const match = reader.eat(CHANGE_WORDS.keep);
  if (!match) return false;
  const [, verb, sideBefore, number, sideAfter] = match;
  const drops = /^(?:drop|lose)/i.test(verb);
  const side = sideBefore || sideAfter || (drops ? "lowest" : "highest");
  const isHigh = /^(?:h|b)/i.test(side);
  addPick(node, (drops ? "d" : "k") + (isHigh ? "h" : "l"), numberOf(number));
  return true;
}
function advantageInWords(reader, pool2, start) {
  const match = reader.eat(CHANGE_WORDS.advantage);
  if (!match) return false;
  if (pool2.count !== 1) {
    reader.refuse(MESSAGES.advantage, start);
  }
  addExtraDice(reader, pool2, 1, /^a/i.test(match[1]));
  return true;
}
function rerollInWords(reader, pool2) {
  if (!reader.eat(CHANGE_WORDS.reroll)) return false;
  const test = readFace(reader) || isEqual(lowestFace2(pool2.sides));
  pool2.rolls.push({ kind: "again", once: !!reader.eat(CHANGE_WORDS.once), test });
  return true;
}
function explodeInWords(reader, pool2) {
  const match = reader.eat(CHANGE_WORDS.explode);
  if (!match) return false;
  let test = isEqual(highestFace(pool2.sides));
  if (reader.eat(CHANGE_WORDS.on)) {
    test = readFace(reader) || reader.refuse("Say which face explodes, such as “on 6”.");
  }
  const once = !!reader.eat(CHANGE_WORDS.onlyOnce);
  const less = /^pen/i.test(match[1]) || reader.eat(CHANGE_WORDS.lessOne) ? 1 : 0;
  pool2.rolls.push({ kind: "more", way: /^(?:c|pi)/i.test(match[1]) ? "pile" : "add", less, once, test });
  return true;
}
function limitInWords(reader, pool2) {
  const match = reader.eat(CHANGE_WORDS.limit);
  if (!match) return false;
  pool2[/least|min/i.test(match[1]) ? "low" : "high"] = Number(match[2]);
  return true;
}
function countInWords(reader, pool2) {
  if (pool2.count1 || !reader.eat(CHANGE_WORDS.count)) return false;
  reader.eat(CHANGE_WORDS.successes);
  const evenOrOdd = reader.eat(CHANGE_WORDS.evenOrOdd);
  if (evenOrOdd) pool2.count1 = { op: evenOrOdd[1].toLowerCase() };
  else {
    pool2.count1 = readFace(reader) || reader.refuse("Say what to count, such as “count 8 or higher”.");
  }
  return true;
}
function failuresInWords(reader, pool2) {
  if (!pool2.count1 || pool2.fail || !reader.eat(CHANGE_WORDS.takeOff)) return false;
  pool2.fail = readFace(reader);
  return true;
}
function extraDice(reader, pool2) {
  const match = pool2.count === 1 && reader.eat(CHANGE_SIGNS.extraDice);
  if (!match) return false;
  addExtraDice(reader, pool2, match[2] ? Number(match[2]) : 1, match[1] === "A");
  return true;
}
function countEvenOrOdd(reader, pool2) {
  for (const op of ["even", "odd"]) {
    if (reader.eat(CHANGE_SIGNS[op])) {
      pool2.count1 = { op };
      return true;
    }
  }
  return false;
}
function explode(reader, pool2, start) {
  if (reader.at > start && /x/i.test(reader.text[reader.at] || "")) return false;
  const match = reader.eat(CHANGE_SIGNS.explode);
  if (!match) return false;
  const sign = match[1].toLowerCase();
  const test = readTest(reader, "=") || isEqual(highestFace(pool2.sides));
  pool2.rolls.push({
    kind: "more",
    way: sign.startsWith("!!") ? "pile" : "add",
    less: sign.endsWith("p") ? 1 : 0,
    once: sign.endsWith("o"),
    test
  });
  return true;
}
function reroll(reader, pool2) {
  const match = reader.eat(CHANGE_SIGNS.reroll);
  if (!match) return false;
  const test = readTest(reader, "=") || isEqual(lowestFace2(pool2.sides));
  pool2.rolls.push({ kind: "again", once: /o/i.test(match[1] || ""), test });
  return true;
}
function least(reader, pool2) {
  const match = reader.eat(CHANGE_SIGNS.least);
  if (match) pool2.low = Math.max(pool2.low === null ? -Infinity : pool2.low, Number(match[1]));
  return !!match;
}
function most(reader, pool2) {
  const match = reader.eat(CHANGE_SIGNS.most);
  if (match) pool2.high = Number(match[1]);
  return !!match;
}
function sortDice(reader, pool2) {
  const match = reader.eat(CHANGE_SIGNS.sort);
  if (match) pool2.sort = /d/i.test(match[1] || "") ? "down" : "up";
  return !!match;
}
function critical(reader, pool2) {
  const match = reader.eat(CHANGE_SIGNS.critical);
  if (!match) return false;
  const isSuccess = /s/i.test(match[1]);
  const usual = isEqual(isSuccess ? highestFace(pool2.sides) : 1);
  pool2[isSuccess ? "crit" : "fumble"] = readTest(reader, "=") || usual;
  return true;
}
function keep(reader, node) {
  const match = reader.eat(CHANGE_SIGNS.keep);
  if (!match) return false;
  let which = match[1].toLowerCase().replace("p", "d");
  if (which === "k") which = "kh";
  if (which === "d") which = "dl";
  addPick(node, which, numberOf(match[2]));
  return true;
}
function target(reader, node) {
  const match = reader.eat(CHANGE_SIGNS.target);
  if (match) node.count1 = { op: ">=", n: Number(match[1]) };
  return !!match;
}
function failures(reader, node) {
  if (!node.count1 || !reader.eat(CHANGE_SIGNS.failures)) return false;
  node.fail = readTest(reader, "=") || reader.refuse("Add a number after f, such as f1.");
  return true;
}
function countPassing(reader, node) {
  const test = node.count1 ? null : readTest(reader);
  if (test) node.count1 = test;
  return !!test;
}
var POOL_WORDS = [
  advantageInWords,
  rerollInWords,
  explodeInWords,
  limitInWords,
  countInWords,
  failuresInWords
];
var POOL_SIGNS = [extraDice, countEvenOrOdd, explode, reroll, least, most, sortDice, critical];
var SHARED_SIGNS = [keep, target, failures, countPassing];
function readChange(reader, node, isGroup) {
  const start = reader.at;
  reader.skipSpace();
  if (isQuestionAhead(reader)) return false;
  const tryAll = (list) => list.some((read) => read(reader, node, start));
  if (keepInWords(reader, node)) return true;
  if (!isGroup) {
    if (tryAll(POOL_WORDS)) return true;
    const next = reader.text.slice(reader.at, reader.at + 4);
    if (reader.at > start && /^(?!even|odd|min|max)[a-z]{3}/i.test(next)) {
      reader.at = start;
      return false;
    }
    if (tryAll(POOL_SIGNS)) return true;
  }
  if (tryAll(SHARED_SIGNS)) return true;
  reader.at = start;
  return false;
}
function checkRolls(reader, pool2) {
  const faces = facesOf(pool2.sides);
  for (const { kind, once, test } of pool2.rolls) {
    if (once || !faces.every((value) => passes(test, value))) continue;
    const what = kind === "more" ? "explodes" : "is rolled again";
    reader.refuse("Every face " + what + ", so this roll would never end.", pool2.index);
  }
  if (pool2.rolls.filter((rule) => rule.kind === "more").length > 1) {
    reader.refuse("Use one kind of exploding for each pool.", pool2.index);
  }
}
function readChanges(reader, node, isGroup) {
  while (readChange(reader, node, isGroup)) {
    if (node.picks.length + (node.rolls || []).length > MAX_CHANGES) {
      reader.refuse("Too many changes to one pool of dice.");
    }
  }
  if (!isGroup) checkRolls(reader, node);
  let left = node.count;
  if (isGroup) left = node.items.length === 1 ? Infinity : node.items.length;
  for (const { which, n } of node.picks) {
    if (!n || (keeps(which) ? n > left : n >= left)) {
      reader.refuse("That does not fit. Keep at least one die, and no more than you roll.", node.index);
    }
    left = keeps(which) ? n : left - n;
  }
}

// src/text-patterns.js
var WINDOW = 160;
var TYPE_CHOICE = DAMAGE_TYPES.join("|");
var LETTER = "\\p{L}\\p{N}\\p{M}_";
var NAMED = "(?:" + TYPE_CHOICE + ")";
var ONE_MORE = "(?:an?\\s+|another\\s+|an\\s+(?:extra|additional)\\s+|(?:extra|additional)\\s+)?";
var pattern = (source) => new RegExp(source, "iu");
var NOTATION = {
  space: /\s*/y,
  sign: /[+\-−]/y,
  dice: /(\d*)d(%|\d+)/iy,
  keep: /(kh|kl|dh|dl|k)(\d*)(?!\w)/iy,
  advantage: /\s*(?:with\s+)?(advantage|disadvantage|adv|dis)(?!\w)/iy,
  number: /\d+(?![\w%]|[.,]\d)/y,
  type: new RegExp("\\s*\\b(" + TYPE_CHOICE + ")\\b(?:\\s+damage\\b)?", "iy")
};
var TEXT2 = {
  // The damage, or only the word for it.
  typed: pattern("^\\s*(?:" + NAMED + "\\b(?:\\s+damage\\b)?|damage\\b)"),
  // What may not stand in front of an expression.
  touching: pattern(
    "(?:[" + LETTER + "#@$£€%&=~±<>≤≥\\\\^*×·÷]|\\d[.,:]|[" + LETTER + "]\\.|[-+\\u2010-\\u2015\\u2212]|\\d\\s*(?:\\.{2,}|…))$"
  ),
  // “2d6 + 4 / 2d8 + 4”: one or the other.
  dicePair: pattern("d(?:%|\\d+)(?:\\s*[-+\\u2212]\\s*\\d+)?\\s*/\\s*$"),
  bullet: pattern("^\\s*[-*\\u2013\\u2014]$"),
  wordDash: pattern('[\\p{L}.!?;:,"”’]\\s*[\\u2013\\u2014]$'),
  wordEquals: pattern("\\p{L}\\s*=$"),
  openEnd: pattern("(?:[-+\\u2010-\\u2015\\u2212×*÷/^=<>≤≥±~]|[\\d)\\]]\\s*·|(?:^|[\\s\\d)\\]])x)$"),
  openWord: pattern("(?:^|[^" + LETTER + "])(plus|minus|times|multiplied by|divided by)$"),
  plusFirst: pattern("^\\s*plus$"),
  // “… piercing damage plus” or “… piercing damage +”: a new amount begins.
  amountBefore: pattern("(?:" + NAMED + "|damage)\\s*(?:[,;]\\s*)?(?:\\+|plus)$|\\p{L}[,;]\\s*plus$"),
  average: pattern("(\\d+)\\s*$"),
  printedBefore: pattern("(\\d+)\\s*(\\([^()]*\\))\\s*(?:[,;]\\s*)?(?:\\+|plus)$"),
  unknownBefore: pattern("[-+×*÷/\\u2212]\\s*[\\p{L}\\s]{1,40}$"),
  // What may not follow it and its damage type.
  joined: pattern(
    "^(?:[" + LETTER + "%°#@$£€&~\\\\]|['’]\\p{L}|[.,:]\\d|\\.\\p{L}|(?:\\.{2,}|…)\\s*[\\dd]|[-\\u2010\\u2011\\u2013]\\p{L}|\\*+(?:[" + LETTER + "(]|\\s*\\d))"
  ),
  operator: pattern(
    "^(?:\\s*(?:[-+×÷^=<>≤≥±~\\u2212]|x\\s*[\\d(]|[·\\u2010-\\u2015]\\s*[\\d(]|\\(\\s*[x×*]|d\\d)|\\s+(?:\\*|x\\s))"
  ),
  slash: pattern("^\\s*/\\s*\\d"),
  slashDice: pattern("^\\s*/\\s*\\d*d(?:%|\\d)"),
  word: pattern("^,?\\s+(?:plus|minus|times|multiplied|divided)\\b"),
  amountAfter: pattern("^\\s*[,;]?\\s*(?:\\+|plus\\b)\\s*" + ONE_MORE + "(?=\\d*d(?:%|\\d)|\\d+\\s*\\()"),
  // “2d6 fire - a save halves it”: the damage is named, so the hyphen is a dash.
  remark: pattern("^\\s+-\\s+\\p{L}"),
  // Words that change which dice count.
  changes: pattern(
    "^[\\s,;(]*(?:(?:and|then|but)\\s+)*(?:(?:with|at)\\s+)?(?:(?:dis)?advantage|re-?roll(?:ing)?)\\b"
  ),
  // After “2d6 - 10”: a distance or a class, so the hyphen was a dash.
  notMinus: pattern(
    "^\\s*(?:-\\s*)?(?:feet|foot|ft|yards?|miles?|metres?|meters?|squares?|km|m|targets?|creatures?|dc|ac)\\b"
  ),
  // The start of a line that carries on a sum from the line above.
  carriesOn: pattern("^\\s*(?:[+×÷=<>\\u2212]|[-*/](?:\\d|\\s\\d+(?![\\dd]))|(?:plus|minus|times)\\b)")
};
function matchAt(sticky, text, at) {
  sticky.lastIndex = at;
  return sticky.exec(text);
}

// src/tree-words.js
var COMPARISONS = {
  ">": "more than ",
  "<": "less than ",
  ">=": "at least ",
  "<=": "at most ",
  "=": "",
  "!=": "not "
};
var testNotation = ({ op, n }) => /\w/.test(op) ? op : op + n;
function testWords({ op, n }) {
  if (op === "even" || op === "odd") return op + " dice";
  if (op === "=") return "each " + signed(n);
  if (op === "!=") return "all but " + signed(n);
  return signed(n) + (op === ">=" ? " or higher" : " or lower");
}
var pickWords = ({ which, n }) => (keeps(which) ? "keep " : "drop ") + (picksHigh(which) ? "highest" : "lowest") + (n > 1 ? " " + n : "");
function choiceNotation({ picks, count1, fail: fail2 }) {
  const kept = picks.map(({ which, n }) => which + n).join("");
  return kept + (count1 ? testNotation(count1) : "") + (fail2 ? "f" + testNotation(fail2) : "");
}
function choiceWords({ picks, count1, fail: fail2 }) {
  const kept = picks.map((pick) => ", " + pickWords(pick)).join("");
  return kept + (count1 ? ", count " + testWords(count1) : "") + (fail2 ? ", less " + testWords(fail2) : "");
}
function tagOf({ type, label }, inWords) {
  if (type) return " " + type;
  if (!label) return "";
  return inWords ? " " + label : "[" + label + "]";
}
function ruleNotation({ kind, way, less, once, test }, pool2) {
  if (kind === "again") return (once ? "ro" : "r") + testNotation(test);
  const isUsual = test.op === "=" && test.n === highestFace(pool2.sides) && !pool2.count1;
  let ending = "";
  if (once) ending = "o";
  if (less) ending = "p";
  return (way === "pile" ? "!!" : "!") + ending + (isUsual ? "" : testNotation(test));
}
function ruleWords({ kind, way, less, once, test }) {
  const on = testWords(test).replace("each ", "");
  if (kind === "again") return ", reroll " + on + (once ? " once" : "");
  return (way === "pile" ? ", piling up on " : ", exploding on ") + on + (less ? ", each extra less 1" : "") + (once ? ", once" : "");
}
function poolNotation(pool2) {
  const { count, sides, rolls, low, high } = pool2;
  return count + "d" + sides + rolls.map((rule) => ruleNotation(rule, pool2)).join("") + (low === null ? "" : "mi" + low) + (high === null ? "" : "ma" + high) + choiceNotation(pool2) + tagOf(pool2, false);
}
function poolWords(pool2) {
  const { count, sides, rolls, picks, low, high } = pool2;
  const type = pool2.type ? " " + pool2.type : "";
  const rules = rolls.map(ruleWords).join("") + (low === null ? "" : ", at least " + low) + (high === null ? "" : ", at most " + high);
  if (pool2.edge && picks.length === 1 && count === 2) {
    const edge = picks[0].which === "kh" ? "advantage" : "disadvantage";
    return "1d" + sides + type + " with " + edge + rules;
  }
  return count + "d" + sides + type + rules + choiceWords(pool2);
}
var WRITERS = {
  number: (node, inWords) => signed(node.n) + tagOf(node, inWords),
  pool: (node, inWords) => inWords ? poolWords(node) : poolNotation(node),
  sum(node, inWords) {
    if (!node.times) return "(" + writeTree(node.a, inWords) + ")" + tagOf(node, inWords);
    let part = firstPart(node);
    if (part.kind === "sum" && !part.times) part = part.a;
    return node.times + (inWords ? " times (" : "x(") + writeTree(part, inWords) + ")";
  },
  sets: (node, inWords) => node.n + (inWords ? " sets of " : " ") + writeTree(node.a, inWords),
  call: (node, inWords) => node.f + "(" + writeList(node.items, inWords) + ")",
  group(node, inWords) {
    const choice = inWords ? choiceWords(node) : choiceNotation(node);
    return "{" + writeList(node.items, inWords) + "}" + choice + tagOf(node, inWords);
  },
  if(node, inWords) {
    const [a, b, yes, no] = [node.a, node.b, ...node.items].map((part) => writeTree(part, inWords));
    if (!inWords) return a + " " + node.op + " " + b + " ? " + yes + " : " + no;
    return "if " + a + " is " + COMPARISONS[node.op] + b + " then " + yes + ", otherwise " + no;
  },
  test({ a, test }, inWords) {
    const roll2 = writeTree(a, inWords);
    if (!inWords) return roll2 + " " + testNotation(test).replace(/(?<=[=])(?=[-\d])/, " ");
    if (test.op === ">=") return roll2 + " against " + signed(test.n);
    return roll2 + " , is it " + testWords(test) + "?";
  },
  do({ op, a, b }, inWords) {
    const sign = { "-": "−", "*": "×", "/": "÷" }[op] || op;
    return (a ? writeTree(a, inWords) + " " + sign + " " : sign) + writeTree(b, inWords);
  }
};
function writeTree(node, inWords) {
  return WRITERS[node.kind](node, inWords);
}
var writeList = (items, inWords) => items.map((item) => writeTree(item, inWords)).join(", ");
function finishTree(tree, input) {
  const pools = poolsOf(tree);
  for (const pool2 of pools) pool2.words = writeTree(pool2, true);
  return {
    notation: writeTree(tree, false).replace(/−/g, "-").replace(/×/g, "*").replace(/÷/g, "/"),
    spoken: writeTree(tree, true),
    tree,
    input,
    terms: pools.map((pool2) => Object.assign({}, pool2, { kind: "dice", sign: 1, keep: null, pool: pool2 })),
    count: sumBy(pools, (pool2) => pool2.count),
    modifier: 0
  };
}

// src/long-reader.js
function giveType(node, type) {
  if (node.kind === "pool") node.type = node.type || type;
  else partsOf(node).forEach((part) => giveType(part, type));
}
function fixedValue(node) {
  if (node.kind === "number") return node.n;
  if (node.kind === "sum") return fixedValue(node.a);
  if (node.kind !== "do") return null;
  const a = node.a ? fixedValue(node.a) : 0;
  const b = fixedValue(node.b);
  return a === null || b === null ? null : calculate(node.op, a, b);
}
var LongReader = class {
  constructor(input, isStrict) {
    this.input = input;
    this.strict = isStrict;
    this.text = input.replace(/[−–]/g, "-").replace(/[×]/g, "*").replace(/÷/g, "/");
    this.at = 0;
    this.dice = 0;
    this.parts = 0;
    this.openIfs = 0;
  }
  // Fails with a message about a place, which is where the reader stands unless another is given.
  refuse(message, at) {
    return fail(message, this.input, at === void 0 ? this.at : at);
  }
  // Matches a pattern at a place without moving on.
  matchAt(pattern2, at) {
    return matchAt(pattern2, this.text, at);
  }
  // Matches a pattern here and moves behind it.
  eat(pattern2) {
    const match = this.matchAt(pattern2, this.at);
    if (match) this.at += match[0].length;
    return match;
  }
  // The next place that is not blank.
  placeAfterSpace() {
    let at = this.at;
    while (/\s/.test(this.text[at] || "")) at++;
    return at;
  }
  // Moves over blanks.
  skipSpace() {
    this.at = this.placeAfterSpace();
  }
  // Matches a pattern behind any blanks.
  eatAfterSpace(pattern2) {
    this.skipSpace();
    return this.eat(pattern2);
  }
  // Takes away what stands around a roll: “/roll …”, “!r …”, “[[ … ]]”, and a remark after #.
  unwrap() {
    this.eat(ROLL.command);
    const start = this.at;
    if (/^\[\[[^]*\]\]\s*$/.test(this.text.slice(this.at))) {
      this.at += 2;
      this.text = this.text.replace(/\]\]\s*$/, "");
    }
    this.text = this.text.replace(/\s+#[^]*$/, "");
    return start;
  }
  // The whole roll.
  read() {
    const start = this.unwrap();
    this.skipSpace();
    const sets = this.readSets(start);
    let tree = readChoice(this);
    this.skipSpace();
    const rounded = this.eat(ROLL.rounded);
    if (rounded) {
      let name = "round";
      if (rounded[1]) name = /^d/i.test(rounded[1]) ? "floor" : "ceil";
      tree = { kind: "call", f: name, items: [tree] };
      this.skipSpace();
    }
    const against = this.eat(ROLL.against);
    const test = against ? { op: ">=", n: Number(against[1]) } : readTest(this);
    if (test) tree = { kind: "test", a: tree, test };
    this.skipSpace();
    if (this.at < this.text.length) {
      this.refuse("Could not read “" + this.text.slice(this.at).split(/\s/)[0] + "”.");
    }
    if (!this.dice) this.refuse(MESSAGES.noDice, 0);
    if (countTerms(tree) > MAX_TERMS) this.refuse(MESSAGES.tooManyTerms, 0);
    if (this.dice * sets > MAX_DICE) this.refuse(MESSAGES.tooManyDice, 0);
    return finishTree(sets > 1 ? { kind: "sets", n: sets, a: tree } : tree, this.input);
  }
  // “6 4d6kh3” or “three sets of 4d6”.
  readSets(start) {
    const match = this.eat(ROLL.sets);
    if (!match) return 1;
    const sets = numberOf(match[1] || match[2]);
    if (!isWhole(sets, 2, 20)) this.refuse("Roll 2 to 20 sets.", start);
    return sets;
  }
  // Plus and minus.
  readSum() {
    return this.readLevel(ARITHMETIC.sum, () => this.readProduct());
  }
  // Times and divided by, which go before plus and minus.
  readProduct() {
    return this.readLevel(ARITHMETIC.product, () => this.readPower());
  }
  // Powers, which go before all others.
  readPower() {
    return this.readLevel(ARITHMETIC.power, () => this.readSigned());
  }
  // Parts joined by operations of the same rank, from left to right.
  readLevel(pattern2, readNext) {
    let node = readNext();
    for (; ; ) {
      const match = this.eatAfterSpace(pattern2);
      if (!match) return node;
      const written = match[0].toLowerCase();
      const op = written in SAME_OPERATION ? SAME_OPERATION[written] : match[0];
      node = { kind: "do", op, a: node, b: readNext() };
    }
  }
  // A part with any signs in front of it.
  readSigned() {
    if (this.eatAfterSpace(ARITHMETIC.minus)) return { kind: "do", op: "-", a: null, b: this.readSigned() };
    if (this.eat(ARITHMETIC.plus)) return this.readSigned();
    return this.readNamedPart();
  }
  // A part and the damage type or [label] behind it.
  readNamedPart() {
    const node = this.readPart();
    const match = this.eat(NOTATION.type) || this.eat(ROLL.label);
    if (!match) return node;
    const label = match[1].trim();
    const name = label.toLowerCase();
    const type = DAMAGE_TYPES.find((known) => name === known || name === known + " damage");
    if (type) giveType(node, type);
    else node.label = label;
    return node;
  }
  // One part of the arithmetic: dice, a number, or something in brackets. The first way that fits is taken.
  readPart() {
    this.skipSpace();
    this.parts++;
    if (this.parts > MAX_TERMS * 2) this.refuse(MESSAGES.tooManyTerms);
    const start = this.at;
    const node = this.readBrackets(start) || this.readCall(start) || this.readDiceInWords(start) || this.readBestOf(start) || this.readHalf() || this.readGroup(start) || this.readRepeat(start) || this.readDice(start) || this.readNumber(start);
    if (node) return node;
    const rest = /^[^\s+\-*/(){},]+|^./.exec(this.text.slice(this.at));
    return this.refuse(rest ? "Could not read “" + rest[0] + "”." : "Add a die or a number at the end.");
  }
  // (2d6 + 3), or (1 + 2)d6.
  readBrackets(start) {
    if (!this.eat(ARITHMETIC.open)) return null;
    const inner = readChoice(this);
    this.closeBracket();
    if (!this.matchAt(DICE.dieBehindBrackets, this.at)) return { kind: "sum", a: inner };
    const count = fixedValue(inner);
    if (count === null) this.refuse("The number of dice in brackets must be a plain number.", start);
    return this.readPool(count, start);
  }
  // The bracket that must be here.
  closeBracket() {
    if (!this.eatAfterSpace(ARITHMETIC.close)) this.refuse("Close the bracket with ).");
  }
  // The parts of a list, separated by a pattern.
  readList(separator, readItem) {
    const items = [readItem()];
    while (this.eatAfterSpace(separator)) items.push(readItem());
    return items;
  }
  // floor(1d6 / 2), max(1d6, 1d8).
  readCall(start) {
    const match = this.eat(ARITHMETIC.call);
    if (!match) return null;
    const items = this.readList(ARITHMETIC.comma, () => readChoice(this));
    this.closeBracket();
    const name = match[1].toLowerCase();
    const takesMany = name === "min" || name === "max";
    if (items.length > 1 !== takesMany) {
      this.refuse("“" + name + "” takes " + (takesMany ? "two or more values." : "one value."), start);
    }
    return { kind: "call", f: name, items };
  }
  // “two d6”, “four fate dice”, “3 coins”.
  readDiceInWords(start) {
    const count = this.eat(DICE.countInWords);
    if (count) return this.readPool(numberOf(count[1]), start);
    const match = this.eat(DICE.coinsOrFate);
    if (!match) return null;
    const [, written, fate] = match;
    const number = /^an?$/i.test(written) ? 1 : numberOf(written);
    this.text = this.text.slice(0, start) + number + (fate ? "dF" : "d2") + this.text.slice(this.at);
    this.at = start;
    this.eat(DICE.digits);
    return this.readPool(number, start);
  }
  // “the better of 4d6 and 3d8”.
  readBestOf(start) {
    const match = this.eat(ARITHMETIC.best);
    if (!match) return null;
    const picks = [{ which: /^(?:b|h)/i.test(match[1]) ? "kh" : "kl", n: 1 }];
    const items = this.readList(ARITHMETIC.nextOfBest, () => this.readSum());
    if (items.length < 2) this.refuse("Name two rolls, such as “the better of 4d6 and 3d8”.", start);
    return { kind: "group", index: start, items, picks, count1: null, fail: null };
  }
  // “half of 2d6”, “twice 1d8”.
  readHalf() {
    const match = this.eat(ARITHMETIC.half);
    if (!match) return null;
    const op = /^h/i.test(match[1]) ? "/" : "*";
    return { kind: "do", op, a: this.readNamedPart(), b: { kind: "number", n: 2 } };
  }
  // {2d6, 1d20}kh1.
  readGroup(start) {
    if (!this.eat(ARITHMETIC.openGroup)) return null;
    const items = this.readList(ARITHMETIC.comma, () => readChoice(this));
    if (!this.eat(ARITHMETIC.closeGroup)) this.refuse("Close the group with }.");
    const only = items.length === 1 && items[0].kind === "pool" ? items[0] : null;
    if (only && !only.count1) {
      readChanges(this, only, false);
      return only;
    }
    const group = { kind: "group", index: start, items, picks: [], count1: null, fail: null };
    readChanges(this, group, true);
    return group;
  }
  // 2x(1d8 + 3): two rolls added together. The dice are thrown for each, so the part is read again each time.
  readRepeat(start) {
    const match = this.eat(ARITHMETIC.repeat);
    if (!match) return null;
    const times = Number(match[1]);
    const again = this.at;
    if (!isWhole(times, 1, 100)) this.refuse("Repeat 1 to 100 times.", start);
    let sum = this.readNamedPart();
    for (let i = 1; i < times; i++) {
      this.at = again;
      const parts = this.parts;
      const part = this.readNamedPart();
      this.parts = parts;
      sum = { kind: "do", op: "+", a: sum, b: part };
    }
    return { kind: "sum", a: sum, times };
  }
  // “2d6” or “d20”.
  readDice(start) {
    const count = this.eat(DICE.count);
    return count && this.readPool(count[1] === "" ? 1 : Number(count[1]), start);
  }
  // A plain number.
  readNumber(start) {
    const match = this.eat(ARITHMETIC.number);
    if (!match) return null;
    const n = Number(match[0]);
    if (n > MAX_NUMBER) this.refuse(MESSAGES.numberTooLarge, start);
    return { kind: "number", n };
  }
  // The die and its changes. The number of dice is read already.
  readPool(count, start) {
    const match = this.eat(DICE.die);
    if (!match) this.refuse("Write the die after d, such as d6.");
    let sides = Number(match[1]);
    if (match[1] === "%") sides = 100;
    if (/f/i.test(match[1])) sides = FATE;
    if (sides !== FATE && (sides < 1 || sides > MAX_SIDES)) {
      this.refuse("Dice here have 1 to 1,000 sides, or are fate dice, dF.", start);
    }
    if (!isWhole(count, 1, MAX_DICE)) {
      this.refuse(count < 1 ? MESSAGES.noDie : MESSAGES.tooManyDice, start);
    }
    const pool2 = {
      kind: "pool",
      index: start,
      count,
      sides,
      rolls: [],
      picks: [],
      low: null,
      high: null,
      count1: null,
      fail: null,
      type: null
    };
    this.dice += count;
    readChanges(this, pool2, false);
    pool2.end = this.at;
    return pool2;
  }
};
var readLong = (input, isStrict) => new LongReader(input, isStrict).read();

// src/terms.js
var keptCount = (term) => term.keep ? term.keep.count : term.count;
function keptOf(term, values) {
  if (!term.keep) return values.map(() => true);
  const way = term.keep.which === "high" ? -1 : 1;
  const chosen = values.map((_, i) => i).sort((i, j) => way * (values[i] - values[j]) || i - j).slice(0, term.keep.count);
  return values.map((_, i) => chosen.includes(i));
}
function meanOfDice(term) {
  const { count: n, sides, keep: keep2 } = term;
  if (!keep2) return n * (sides + 1) / 2;
  const k = keep2.count;
  const logs = [0];
  for (let i = 1; i <= n; i++) logs.push(logs[i - 1] + Math.log(i));
  let mean = k;
  for (let face = 2; face <= sides; face++) {
    const p = (sides - face + 1) / sides;
    for (let i = 1; i <= n; i++) {
      const chance = Math.exp(logs[n] - logs[i] - logs[n - i] + i * Math.log(p) + (n - i) * Math.log(1 - p));
      mean += chance * (keep2.which === "high" ? Math.min(i, k) : Math.max(0, i - (n - k)));
    }
  }
  return mean;
}
var meanOfTerms = (terms) => sumBy(terms, (term) => term.sign * (term.kind === "dice" ? meanOfDice(term) : term.value));
var isAverage = (number, terms) => Math.abs(Number(number) - meanOfTerms(terms)) <= 1;

// src/notation.js
var breaksSum = (gap, sign) => (sign === "+" ? /\n[^\S\n]*\n/ : /\n/).test(gap);
var skipSpace = (text, at) => at + matchAt(NOTATION.space, text, at)[0].length;
var highestTotal = (terms) => sumBy(terms, (term) => {
  if (term.kind === "number") return term.sign * term.value;
  return term.sign * (term.sign < 0 ? 1 : term.sides) * keptCount(term);
});
var isMinusInText = (gapBefore, gapAfter, last) => gapBefore === gapAfter && last.kind !== "number";
function readKeep(text, at, term, written, refuse) {
  const keep2 = matchAt(NOTATION.keep, text, at);
  if (keep2) {
    const way = keep2[1].toLowerCase();
    const number = keep2[2] === "" ? 1 : Number(keep2[2]);
    const drops = way[0] === "d";
    const kept = drops ? term.count - number : number;
    if (number < 1 || kept < 1 || kept > term.count) {
      return refuse(
        "“" + keep2[0] + "” does not fit " + written + ". Keep at least one die and no more than you roll.",
        at
      );
    }
    if (kept < term.count) {
      term.keep = { which: way === "kl" || way === "dh" ? "low" : "high", count: kept };
      if (drops) term.keep.drop = number;
    }
    return at + keep2[0].length;
  }
  const advantage = matchAt(NOTATION.advantage, text, at);
  if (!advantage) return at;
  if (term.count !== 1) return refuse(MESSAGES.advantage, at);
  term.count = 2;
  term.keep = { which: /^a/i.test(advantage[1]) ? "high" : "low", count: 1, edge: true };
  return at + advantage[0].length;
}
function readDice(text, term, match, refuse) {
  const [written, count, sides] = match;
  Object.assign(term, {
    kind: "dice",
    count: count === "" ? 1 : Number(count),
    sides: sides === "%" ? 100 : Number(sides),
    keep: null,
    bare: count === ""
  });
  if (!SIDES.includes(term.sides)) {
    return refuse("There is no d" + sides + " here. Use d4, d6, d8, d10, d12, d20 or d100.", term.index);
  }
  if (term.count < 1) return refuse(MESSAGES.noDie, term.index);
  if (term.count > MAX_DICE) return refuse(MESSAGES.tooManyDice, term.index);
  const end = readKeep(text, term.index + written.length, term, written, refuse);
  if (end === null) return null;
  const rest = /^\w+/.exec(text.slice(end));
  if (rest)
    return refuse("Could not read “" + rest[0] + "” after " + written + ". Try kh, kl, adv or dis.", end);
  return end;
}
function readNumber(term, match, refuse) {
  Object.assign(term, { kind: "number", value: Number(match[0]) });
  return term.value > MAX_NUMBER ? refuse(MESSAGES.numberTooLarge, term.index) : term.index + match[0].length;
}
function refuseWord(text, at, refuse) {
  const word = /^[^\s+\-]+/.exec(text.slice(at))[0];
  const message = /^[()]/.test(word) ? "Parentheses are not used here. Write the terms with + and −." : "Could not read “" + word + "”. Join terms with + or −. Damage types are " + DAMAGE_TYPES.join(", ") + ".";
  refuse(message, at);
}
function missingTerm(text, mark) {
  if (!text.trim()) return "Enter a roll, such as 2d6 + 3.";
  if (mark) return "Add a die or a number after “" + mark[0] + "”.";
  return "Start with dice, such as 2d6 or 1d20 + 5.";
}
function readTerms(text, start, strict) {
  const terms = [];
  const refuse = (message, at2) => {
    if (strict) fail(message, text, at2);
    return null;
  };
  let at = start;
  let end = start;
  let untyped = 0;
  for (; ; ) {
    const next = readTerm(text, at, terms, strict, refuse);
    if (!next) break;
    terms.push(next);
    end = next.end;
    at = next.end;
    const type = matchAt(NOTATION.type, text, at);
    if (!type) continue;
    const first = next.kind === "number" ? untyped : terms.length - 1;
    for (const term of terms.slice(first)) term.type = type[1].toLowerCase();
    untyped = terms.length;
    at += type[0].length;
  }
  return { terms, end };
}
function readTerm(text, at, terms, strict, refuse) {
  const isFirst = !terms.length;
  let start = skipSpace(text, at);
  if (strict && !isFirst && start >= text.length) return null;
  const mark = matchAt(NOTATION.sign, text, start);
  if (mark && terms.length === MAX_TERMS) return refuse(MESSAGES.tooManyTerms, start);
  if (!mark && !isFirst) {
    if (strict) refuseWord(text, start, refuse);
    return null;
  }
  let isHyphen = false;
  if (mark) {
    const signAt = start;
    start = skipSpace(text, signAt + 1);
    if (!strict && !isFirst) {
      if (breaksSum(text.slice(at, start), mark[0])) return null;
      isHyphen = mark[0] === "-";
      if (isHyphen && !isMinusInText(signAt > at, start > signAt + 1, terms[terms.length - 1])) return null;
    }
  }
  const term = { sign: !mark || mark[0] === "+" ? 1 : -1, index: start };
  const dice = matchAt(NOTATION.dice, text, start);
  const number = dice ? null : matchAt(NOTATION.number, text, start);
  if (isHyphen) {
    if (!number || Number(number[0]) >= highestTotal(terms)) return null;
    if (TEXT2.notMinus.test(text.slice(start + number[0].length))) return null;
  }
  if (number && !strict && !isFirst) {
    const behind = start + number[0].length;
    if (diceInBrackets(text.slice(behind, behind + WINDOW))) return null;
  }
  if (!dice && !number) return refuse(missingTerm(text, mark), start);
  const end = dice ? readDice(text, term, dice, refuse) : readNumber(term, number, refuse);
  if (end === null) return null;
  term.end = end;
  return term;
}
function diceInBrackets(text) {
  const match = /^\s*[(\[]\s*([^()[\]]*?)\s*[)\]]/.exec(text);
  if (!match || !/d(?:%|\d)/i.test(match[1])) return null;
  const inside = match[1];
  const { terms, end } = readTerms(inside, 0, false);
  const type = TEXT2.typed.exec(inside.slice(end)) || [""];
  const isAll = end + type[0].length === inside.length;
  return isAll && terms.some((term) => term.kind === "dice") ? terms : null;
}
function writeTerms(terms, writeTerm) {
  const types = terms.map((term) => term.type);
  for (let i = 0; i < terms.length; i++) {
    if (!terms[i].type || i && !terms[i - 1].type) continue;
    let next = i;
    let last = i;
    while (next < terms.length && terms[next].type === terms[i].type) {
      if (terms[next].kind === "number") last = next;
      next++;
    }
    for (let k = i; k < last; k++) types[k] = null;
    i = next - 1;
  }
  return terms.map((term, i) => {
    const plus2 = i ? " + " : "";
    const minus = i ? " − " : "−";
    return (term.sign < 0 ? minus : plus2) + writeTerm(term) + (types[i] ? " " + types[i] : "");
  }).join("");
}
function termNotation(term) {
  if (term.kind === "number") return String(term.value);
  const { count, sides, keep: keep2 } = term;
  const dice = count + "d" + sides;
  if (!keep2) return dice;
  if (keep2.drop) return dice + "d" + (keep2.which === "high" ? "l" : "h") + keep2.drop;
  return dice + "k" + keep2.which[0] + keep2.count;
}
function termWords(term) {
  if (term.pool) return term.pool.words;
  if (term.kind === "number") return String(term.value);
  const { count, sides, keep: keep2 } = term;
  if (keep2 && keep2.edge)
    return "1d" + sides + " with " + (keep2.which === "high" ? "advantage" : "disadvantage");
  const dice = count + "d" + sides;
  if (!keep2) return dice;
  const number = (n) => n > 1 ? " " + n : "";
  if (keep2.drop) return dice + " drop " + (keep2.which === "high" ? "lowest" : "highest") + number(keep2.drop);
  return dice + " keep " + keep2.which + "est" + number(keep2.count);
}
function finishTerms(terms, input) {
  const dice = terms.filter((term) => term.kind === "dice");
  const count = sumBy(dice, (term) => term.count);
  if (!dice.length) fail(MESSAGES.noDice, input, 0);
  if (count > MAX_DICE) fail(MESSAGES.tooManyDice, input, 0);
  return {
    notation: writeTerms(terms, termNotation),
    spoken: writeTerms(terms, termWords),
    terms,
    count,
    modifier: sumBy(terms, (term) => term.kind === "number" ? term.sign * term.value : 0)
  };
}

// src/parse.js
function readLongOr(notation, shortError) {
  try {
    return readLong(notation, settings.strict);
  } catch (error) {
    const isHelpful = error instanceof KabidDiceError && notation.trim() && !/^Could not read|^Add a die or/.test(error.message);
    throw isHelpful ? error : shortError;
  }
}
function parse(notation) {
  if (typeof notation !== "string") fail('Dice notation must be text, such as "2d6 + 3".', notation, 0);
  if (notation.length > MAX_LENGTH) {
    fail("Use at most " + MAX_LENGTH + " characters.", notation, MAX_LENGTH);
  }
  const short = attempt(() => finishTerms(readTerms(notation, 0, true).terms, notation));
  if (!short.error) return short.value;
  const long = readLongOr(notation, short.error);
  if (long.tree.kind === "sets") return long;
  const plain = attempt(() => {
    const { terms } = readTerms(long.notation, 0, true);
    terms.filter((term) => term.kind === "dice").forEach((term, i) => {
      if (long.terms[i].pool.edge && term.keep) term.keep.edge = true;
    });
    return finishTerms(terms, notation);
  });
  return plain.error ? long : plain.value;
}
function checkedKeep({ keep: keep2, count }) {
  if (!keep2 || keep2.count >= count) return null;
  const checked = { which: keep2.which, count: keep2.count };
  if (keep2.drop === count - keep2.count) checked.drop = keep2.drop;
  if (keep2.edge === true && keep2.count === 1 && count === 2) checked.edge = true;
  return checked;
}
function checkedTerm(term, refuse) {
  if (!term || term.sign !== 1 && term.sign !== -1) refuse();
  const { kind, sign, value, count, sides, keep: keep2, type } = term;
  if (type && !DAMAGE_TYPES.includes(type)) refuse();
  const typed = type ? { type } : {};
  if (kind === "number") {
    if (!isWhole(value, 0, MAX_NUMBER)) refuse();
    return Object.assign({ kind, sign, value }, typed);
  }
  if (kind !== "dice" || !SIDES.includes(sides) || !isWhole(count, 1, MAX_DICE)) refuse();
  if (keep2 && (!["high", "low"].includes(keep2.which) || !isWhole(keep2.count, 1, count))) refuse();
  return Object.assign({ kind, sign, count, sides, keep: checkedKeep(term) }, typed);
}
function parsed(given) {
  if (!given || typeof given !== "object" || !Array.isArray(given.terms)) return parse(given);
  if (given.tree) return readLong(String(given.notation), false);
  const refuse = () => fail("This parsed roll was changed and no longer makes sense.", given, 0);
  if (!given.terms.length || given.terms.length > MAX_TERMS) refuse();
  return finishTerms(
    given.terms.map((term) => checkedTerm(term, refuse)),
    given.notation
  );
}

// src/dice-chains.js
function rollChain(pool2, draw) {
  const drawFace = () => pool2.sides === FATE ? draw(3) - 2 : draw(pool2.sides);
  let last = { value: drawFace(), wave: 0 };
  const rolls = [last];
  const throwNext = (extra) => {
    last = Object.assign({ value: drawFace(), wave: last.wave + 1 }, extra);
    rolls.push(last);
  };
  for (const rule of pool2.rolls) {
    if (rule.kind !== "again") continue;
    for (let n = 0; n < MAX_EXTRA && passes(rule.test, last.value); n++) {
      last.gone = true;
      throwNext();
      if (rule.once) break;
    }
  }
  const parts = [{ value: withinLimits(pool2, last.value), rolls: [last] }];
  const explosion = explosionOf(pool2);
  if (explosion) {
    for (let n = 0; n < MAX_EXTRA && passes(explosion.test, last.value); n++) {
      throwNext({ extra: true });
      const value = withinLimits(pool2, last.value) - explosion.less;
      if (explosion.way === "pile") {
        parts[0].value += value;
        parts[0].rolls.push(last);
      } else parts.push({ value, rolls: [last] });
      if (explosion.once) break;
    }
  }
  return { rolls, parts, sum: sumBy(parts, (part) => part.value) };
}
var rollPool = (pool2, draw) => Array.from({ length: pool2.count }, () => rollChain(pool2, draw));

// src/tree-result.js
function successOf(pool2, value) {
  if (passes(pool2.count1, value)) return 1;
  return pool2.fail && passes(pool2.fail, value) ? -1 : 0;
}
function dieOf(pool2, roll2, part, sign) {
  const die2 = {
    sides: pool2.sides,
    value: roll2.value,
    type: pool2.type || null,
    kept: !!part && part.kept,
    sign
  };
  if (roll2.gone) die2.rerolled = true;
  if (roll2.extra) die2.extra = true;
  if (part && part.rolls.length === 1 && part.value !== roll2.value) die2.counts = part.value;
  if (part && pool2.count1) die2.success = successOf(pool2, part.value);
  if (pool2.crit && passes(pool2.crit, roll2.value)) die2.critical = true;
  if (pool2.fumble && passes(pool2.fumble, roll2.value)) die2.fumble = true;
  return die2;
}
function chainWords({ rolls, parts }) {
  const faces = rolls.map(({ value, extra }, i) => {
    const join = extra ? " then " : " rerolled to ";
    return (i ? join : "") + signed(value);
  });
  return faces.join("") + (parts.every((part) => !part.kept) ? " dropped" : "");
}
function poolResultWords(pool2, chains, total) {
  const count = sumBy(chains, (chain) => chain.parts.length);
  if (count > MAX_SINGLE) return count + " dice making " + signed(tidy(total));
  const each = chains.map(chainWords);
  if (pool2.sort) {
    const way = pool2.sort === "down" ? -1 : 1;
    const firstNumber = (words) => parseFloat(words.replace("−", "-"));
    each.sort((a, b) => way * (firstNumber(a) - firstNumber(b)));
  }
  const successes = signed(total) + (total === 1 ? " success" : " successes");
  return listed(each) + (pool2.count1 ? ", " + successes : "");
}
var TreeScorer = class {
  // `rolled` is a list with the chains of every pool, in order, or a function that throws a pool when its
  // turn comes.
  constructor(rolled) {
    this.rolled = rolled;
    this.next = 0;
    this.depth = 0;
    this.dice = [];
    this.words = [];
    this.marks = [];
    this.sets = [];
    this.answers = /* @__PURE__ */ new Map();
  }
  // Were all dice thrown before, also those of answers that are not given?
  isThrown() {
    return typeof this.rolled !== "function";
  }
  // The value of a node. `sign` is −1 for what is taken away.
  score(node, sign) {
    if (node.kind === "number") return node.n;
    if (node.kind === "sum") return this.score(node.a, sign);
    if (node.kind === "call") return CALLS[node.f](...node.items.map((item) => this.score(item, sign)));
    if (node.kind === "test") return passes(node.test, this.score(node.a, sign)) ? 1 : 0;
    if (node.kind === "do") {
      const a = node.a ? this.score(node.a, sign) : 0;
      return calculate(node.op, a, this.score(node.b, node.op === "-" ? -sign : sign));
    }
    if (node.kind === "if") return this.scoreChoice(node, sign);
    if (node.kind === "sets") return this.scoreSets(node, sign);
    if (node.kind === "group") return this.scoreGroup(node, sign);
    return this.scorePool(node, sign);
  }
  // An “if”: only the dice of its answer count.
  scoreChoice(node, sign) {
    const isYes = compareTotals(node.op, this.score(node.a, sign), this.score(node.b, sign));
    this.words.push(isYes ? "yes" : "no");
    this.answers.set(node, isYes);
    let value = 0;
    node.items.forEach((item, i) => {
      this.depth++;
      if (i === 0 === isYes) value = this.score(item, sign);
      else this.passBy(item, sign);
      this.depth--;
    });
    return value;
  }
  // The answer that was not given. Its dice stay in the hand. Dice of a text lie there already: they count as
  // dropped.
  passBy(node, sign) {
    for (const pool2 of poolsOf(node)) {
      if (this.isThrown()) {
        for (const roll2 of this.rolled[this.next].flatMap((chain) => chain.rolls)) {
          roll2.die = { sides: pool2.sides, value: roll2.value, type: pool2.type || null, kept: false, sign };
          this.dice.push(roll2.die);
        }
      }
      this.marks.push(Array(pool2.count).fill(false));
      this.next++;
    }
  }
  // The same roll several times.
  scoreSets(node, sign) {
    let total = 0;
    for (let i = 0; i < node.n; i++) {
      const value = this.score(node.a, sign);
      this.sets.push(tidy(value));
      total += value;
    }
    return total;
  }
  // Several rolls of which some are kept. The dice of the others count as dropped.
  scoreGroup(node, sign) {
    const starts = [];
    const values = node.items.map((item) => {
      starts.push(this.dice.length);
      return this.score(item, sign);
    });
    starts.push(this.dice.length);
    const kept = choose(values, node.picks);
    kept.forEach((isKept, i) => {
      if (isKept) return;
      for (const die2 of this.dice.slice(starts[i], starts[i + 1])) die2.kept = false;
    });
    return values.reduce((sum, value, i) => sum + (kept[i] ? scoreOf(node, value) : 0), 0);
  }
  // Dice that are thrown together.
  scorePool(pool2, sign) {
    const chains = this.isThrown() ? this.rolled[this.next] : this.rolled(pool2);
    this.next++;
    const parts = chains.flatMap((chain) => chain.parts);
    const kept = choose(
      parts.map((part) => part.value),
      pool2.picks
    );
    let total = 0;
    parts.forEach((part, i) => {
      part.kept = kept[i];
      if (part.kept) total += scoreOf(pool2, part.value);
    });
    for (const chain of chains) {
      for (const roll2 of chain.rolls) {
        const part = chain.parts.find(({ rolls }) => rolls.includes(roll2));
        roll2.die = dieOf(pool2, roll2, part, sign);
        if (this.depth) Object.defineProperty(roll2.die, "stage", { value: this.depth });
        this.dice.push(roll2.die);
      }
    }
    this.marks.push(chains.map((chain) => chain.parts.some((part) => part.kept)));
    this.words.push(poolResultWords(pool2, chains, total));
    return total;
  }
};
function resultOfTree(roll2, rolled) {
  const scorer = new TreeScorer(rolled);
  const total = tidy(scorer.score(roll2.tree, 1));
  const { dice, words, sets, marks, answers } = scorer;
  const result = { notation: roll2.notation, dice, modifier: 0, total, text: "" };
  if (sets.length) result.sets = sets;
  result.text = roll2.spoken + ": " + words.join("; ") + (sets.length ? ". Sets: " + listed(sets.map(signed)) : "") + ", total " + signed(roundTo(total, 100));
  return Object.defineProperties(result, { marks: { value: marks }, answers: { value: answers } });
}

// src/result.js
function diceWords(values, kept, sum) {
  if (values.length > MAX_SINGLE) return values.length + " dice making " + sum;
  const dropped = values.filter((_, i) => !kept[i]);
  return listed(values.filter((_, i) => kept[i])) + (dropped.length ? " kept, " + listed(dropped) + " dropped" : "");
}
function resultOf(roll2, rolled) {
  if (roll2.tree) return resultOfTree(roll2, rolled);
  const dice = [];
  const words = [];
  let total = roll2.modifier;
  let next = 0;
  roll2.terms.forEach((term, i) => {
    const plus2 = i ? "plus " : "";
    const join = term.sign < 0 ? "minus " : plus2;
    if (term.kind === "number") {
      words.push(join + term.value);
      return;
    }
    const values = rolled[next++];
    const kept = keptOf(term, values);
    values.forEach((value, k) => {
      dice.push({ sides: term.sides, value, type: term.type || null, kept: kept[k], sign: term.sign });
    });
    const sum = sumBy(values, (value, k) => kept[k] ? value : 0);
    total += term.sign * sum;
    words.push(join + diceWords(values, kept, sum));
  });
  return {
    notation: roll2.notation,
    dice,
    modifier: roll2.modifier,
    total,
    text: roll2.spoken + ": " + words.join(", ") + ", total " + signed(total)
  };
}
function drawResult(roll2, draw) {
  if (roll2.tree) return resultOf(roll2, (pool2) => rollPool(pool2, draw));
  const dice = roll2.terms.filter((term) => term.kind === "dice");
  return resultOf(
    roll2,
    dice.map((term) => Array.from({ length: term.count }, () => draw(term.sides)))
  );
}

// src/roll.js
var MAX_TOLD = 4;
var openRolls = /* @__PURE__ */ new Set();
var endCount = 0;
function cancelRolls() {
  endCount += 1;
  for (const roll2 of openRolls) roll2.cancel();
}
var roll = (notation, given) => startRolls([{ roll: notation }], given, false);
function rollAll(list, given) {
  if (!Array.isArray(list) || !list.length || list.length > MAX_ROLLS) {
    const error = new KabidDiceError(`rollAll() takes a list of 1 to ${MAX_ROLLS} rolls.`, list);
    return quietly(Promise.reject(error));
  }
  const entries = list.map((entry) => typeof entry === "string" ? { roll: entry } : entry);
  return startRolls(entries, given, true);
}
function readEntry(entry, options) {
  if (!entry || typeof entry !== "object") fail("A roll in the list must be text or an object.", entry);
  const present = withPresentNames(entry);
  const job = { parsed: parsed(entry.roll) };
  for (const name of ["look", "from", "colorBlind"]) {
    job[name] = present[name] === void 0 ? options[name] : present[name];
  }
  for (const name of ["look", "from", "colorBlind"]) checkOption(name, job[name], entry);
  return job;
}
function addToWaves(waves, result, job, at, firstIndex) {
  const last = [-1];
  let before = null;
  result.dice.forEach((die2, i) => {
    const isReroll = die2.rerolled === void 0 && before && before.rerolled && before.sides === die2.sides;
    const isSetOff = die2.extra || isReroll;
    const stage2 = die2.stage || 0;
    let wave = 0;
    if (isSetOff) wave = before.wave + 1;
    else if (stage2) wave = 1 + Math.max(-1, ...last.slice(0, stage2).filter(Number.isFinite));
    const index = firstIndex + i;
    waves[wave] = waves[wave] || [];
    waves[wave].push({
      sides: die2.sides,
      value: die2.value,
      look: lookFor(die2.type, job.look),
      tint: job.colorBlind && colorBlindTint(die2.type),
      isDropped: !die2.kept,
      from: job.from,
      index,
      popsFrom: isSetOff ? before.index : null,
      result: at,
      die: i
    });
    last[stage2] = Math.max(wave, last[stage2] === void 0 ? -1 : last[stage2]);
    before = { wave, index, rerolled: die2.rerolled, sides: die2.sides };
  });
}
function goalFor({ target: target2 }, radius, width, height) {
  let x = width / 2;
  let y = height * 0.45;
  if (target2 && isFunction(target2.getBoundingClientRect)) {
    const box = target2.getBoundingClientRect();
    x = box.left + box.width / 2;
    y = box.top + box.height / 2;
  } else if (target2) {
    if (isFinite(target2.x)) ({ x } = target2);
    if (isFinite(target2.y)) ({ y } = target2);
  }
  return {
    x: clamp(x, radius * 1.5, width - radius * 1.5),
    y: clamp(y, radius * 1.5, height - radius * 1.5)
  };
}
var OpenRoll = class {
  // `settle` has the resolve and reject of the promise.
  constructor(jobs, results, options, isList, settle2) {
    this.jobs = jobs;
    this.results = results;
    this.options = options;
    this.isList = isList;
    this.settle = settle2;
    this.state = "open";
    this.answer = isList ? results : results[0];
    this.waves = [];
    this.left = 0;
    results.forEach((result, i) => {
      addToWaves(this.waves, result, jobs[i], i, this.left);
      this.left += result.dice.length;
    });
  }
  // Names the roll and throws the first dice. Read aloud, a roll is named while its dice are in the air, and
  // the message for screen readers would say it twice.
  start() {
    const { jobs, results, options, isList } = this;
    const isAnnounced = !!(doc && doc.body && options.announce);
    const texts = isAnnounced ? results.map((result, i) => resultInWords(jobs[i].parsed, result, options.announce)) : [];
    openRolls.add(this);
    this.isAnnounced = isAnnounced && !isHeard(options);
    this.isNarrated = isTold(options);
    this.text = texts.join(". ");
    if (this.isAnnounced) liveRegion();
    if (this.isNarrated) {
      if (isList) hush();
      else narrateName(jobs[0].parsed, options, this);
    }
    this.throwWave(0);
  }
  // Throws one wave, and the next when all of it has landed.
  throwWave(number) {
    const { waves, options } = this;
    const specs = waves[number];
    const plan = {
      owner: this,
      place: (radius, width, height) => goalFor(options, radius, width, height),
      hasMore: number + 1 < waves.length,
      isChained: number > 0
    };
    let left = specs.length;
    launch(specs, options, plan, (i) => {
      if (this.state !== "open") return;
      left -= 1;
      this.land(specs[i]);
      if (!left && this.left && this.state === "open") this.throwWave(number + 1);
    });
  }
  // A die has landed.
  land({ result, die: die2, index }) {
    const { options, results, isList, answer } = this;
    this.left -= 1;
    const isLast = !this.left;
    const info = Object.assign({ index, left: this.left }, results[result].dice[die2]);
    if (isList) info.roll = result;
    if (isLast) this.finish();
    callPage(options.onDie, info);
    if (!isLast) return;
    if (this.state === "done") callPage(options.onResult, answer);
    openRolls.delete(this);
  }
  // The last die has landed.
  finish() {
    const { jobs, results, options, isList } = this;
    this.state = "done";
    this.settle.resolve(this.answer);
    if (this.isNarrated) {
      results.slice(0, MAX_TOLD).forEach((result, i) => {
        narrateResult(jobs[i].parsed, result, options, this, isList);
      });
    }
    if (this.isAnnounced) say(this.text, { record: this });
  }
  // Ends it without a result.
  cancel() {
    this.state = "cancelled";
    openRolls.delete(this);
    dropDice(this);
    if (this.isNarrated) hush();
    this.settle.reject(calledOff(namesOf(this.jobs)));
  }
};
var namesOf = (jobs) => jobs.map((job) => job.parsed.notation).join(", ");
function startRolls(list, given, isList) {
  return quietly(
    new Promise((resolve, reject) => {
      const before = endCount;
      const options = optionsOf(given);
      const jobs = list.map((entry) => readEntry(entry, options));
      const draw = drawerFor(given, options);
      const results = jobs.map((job) => drawResult(job.parsed, draw));
      if (before !== endCount) throw calledOff(namesOf(jobs));
      new OpenRoll(jobs, results, options, isList, { resolve, reject }).start();
    })
  );
}

// src/configure.js
function configure(given) {
  const looksBefore = Object.assign({}, LOOKS);
  const { looks: looks2, ...options } = given || {};
  let next;
  try {
    if (looks2 !== void 0) addLooks(looks2);
    next = optionsOf(options);
  } catch (error) {
    replaceLooks(looksBefore);
    throw error;
  }
  const hasNewColors = next.colorBlind !== settings.colorBlind;
  replaceSettings(next);
  if (doc && hasNewColors) {
    for (const roll2 of allRolls()) roll2.repaintDice();
    repaintDice();
  }
  if (settings.narrate === "off" && !settings.captions) hush();
  if (options.seed !== void 0 || options.random !== void 0) renewSharedDrawer();
  return publicSettings();
}
function destroy() {
  if (doc) {
    cancelRolls();
    restore();
    stopQueue();
    for (const { onRemoved } of table.dice) if (onRemoved) onRemoved();
    table.dice = [];
    clearTable();
    closeStage();
    removeLiveRegion();
    forgetDice();
    removeStyles();
    endNarration();
    forgetDecoded();
    closeAudio();
  }
  replaceLooks();
  replaceSettings();
  renewSharedDrawer();
}
function inspect() {
  if (doc) settleRecords();
  const renderer = stage && (stage.renderer ? "webgl" : "2d");
  return {
    renderer,
    contextLost: !!(stage && stage.isLost),
    groups: allRolls().length,
    voice: hasVoice(),
    talking: isSpeaking(),
    dice: table.dice.map((die2) => ({
      sides: sidesOf2(die2.kind),
      value: die2.value,
      showing: readTop(die2.kind, die2.turn),
      resting: die2.isStill,
      dropped: !!die2.isDropped,
      x: die2.x,
      y: die2.y,
      radius: die2.radius * traitsOf(die2.kind).scale
    }))
  };
}

// src/data/sentence-words.js
var SENTENCE_WORDS = {
  // “the higher”, “the best”.
  rank: String.raw`
    high(?:er|est)? low(?:er|est)? favou?rite preferred better best worse worst larg(?:er|est)
    small(?:er|est) great(?:er|est) bigg(?:er|est) top bottom middle median
  `,
  // “one”, “both”, “the first”.
  many: String.raw`
    \d+ one two three four five six both either neither any another other others single half first
    second third last
  `,
  // “it”, “whichever”.
  pointer: String.raw`
    it them these those this that which whichever what whatever how
  `,
  // The dice themselves and what they show.
  die: String.raw`
    dice die rolls? results? numbers? values? scores? throws? d\d+s?
  `,
  // Faces by name, and what is counted.
  face: String.raw`
    \d+s ones twos threes fours fives sixes success(?:es)? hits fail(?:ure)?s faces pips evens odds
    doubles matches
  `,
  // “each die”.
  each: String.raw`
    each every
  `,
  // Words that may stand between a verb and what it chooses, or inside that.
  filler: String.raw`
    the a an of your my their his her its our only just up then together all out away back aside
    down is are was were simply always also exactly to many much
  `,
  // Words that end what is chosen without naming another thing.
  end: String.raw`
    between never not is are was were and or but nor so if as when while until unless because since
    for from in on at with without by per than instead again you they we he she i who where how be
    come comes? shows? showing counts? wins? applies apply stands? matters? becomes? goes go gets?
    has have can may must will would should now later afterwards? here there too twice once
    separately individually yourself freely more use uses used keep kept take taken dropped rolled
    each every to before after during against towards? into onto over under above below within
    through throughout plus minus times via about along like except though although whether whenever
    wherever rather otherwise no this next .*ly .*sel(?:f|ves)
  `,
  // Verbs that choose.
  choose: String.raw`
    tak(?:es?|en|ing) took us(?:es?|ed|ing) choos(?:es?|ing) chose pick(?:s|ed|ing)?
    select(?:s|ed|ing)? ke(?:eps?|pt|eping) drop(?:s|ped|ping)? discard(?:s|ed|ing)?
    ignor(?:es?|ed|ing) remov(?:es?|ed|ing) count(?:s|ed|ing)? re-?roll(?:s|ed|ing)?
    disregard(?:s|ed|ing)? eliminat(?:es?|ed|ing) toss(?:es|ed|ing)? throw(?:s|ing)? threw
    swap(?:s|ped|ping)? replac(?:es?|ed|ing) set(?:s|ting)? leav(?:es?|ing) left los(?:es?|ing)
    decid(?:es?|ed|ing) read(?:s|ing)?
  `,
  // These choose only with a rank, a number or a die: “without the lowest”, not “without it”.
  weak: String.raw`
    without except exclud(?:es?|ed|ing) but omit(?:s|ted|ting)? appl(?:y|ies|ied|ying)
    treat(?:s|ed|ing)? assign(?:s|ed|ing)? go(?:es|ing)? with
  `,
  // Verbs that add up.
  add: String.raw`
    add(?:s|ed|ing)? total(?:s|l?ed|l?ing)? sum(?:s|med|ming)? combin(?:es?|ed|ing)
    subtract(?:s|ed|ing)?
  `,
  // Words that only link two parts of a sentence.
  link: String.raw`
    and then but or now next finally you they we players? may can could must should will to the
    always simply only just please instead being be
  `,
  // In front of a verb these make a noun of it: “the use of it”.
  article: String.raw`
    the a an each every one per its your this no of
  `,
  // What makes dice an amount.
  unit: String.raw`
    damage healing hit hp health points? pts? feet foot ft inch(?:es)? yards? miles? met(?:re|er)s?
    squares? paces rounds? turns? seconds? minutes? hours? days? nights? weeks? months? years? gold
    silver copper electrum platinum gp sp cp ep pp coins? pieces? gems? pounds? lbs? levels?
    charges?
  `,
  // Words between the dice and their unit. The damage types count here as well.
  unitPrefix: String.raw`
    extra additional bonus temporary temp more points? of magical weapon worth total
  `,
  // Verbs and nouns in front of an amount: “deals 2d6”.
  gives: String.raw`
    deal(?:s|t|ing)? takes taking suffer(?:s|ed|ing)? regain(?:s|ed|ing)? heal(?:s|ed|ing)?
    los(?:es?|ing) lost restor(?:es?|ed|ing) recover(?:s|ed|ing)? gain(?:s|ed|ing)? costs?
    inflict(?:s|ed|ing)? hit damage hp points health last(?:s|ing)
  `,
  // Words between those and the dice.
  givesFiller: String.raw`
    a an the up to for about around only just extra additional another is are it them you him her
    yourself itself themselves : ,
  `
};

// src/named-thing.js
var wordPattern = (words) => new RegExp("^(?:" + words.join("|") + ")$");
var EXTRA_WORDS = { end: [""], unitPrefix: DAMAGE_TYPES };
var WORDS = {};
for (const name of Object.keys(SENTENCE_WORDS)) {
  WORDS[name] = wordPattern(
    SENTENCE_WORDS[name].trim().split(/\s+/).concat(EXTRA_WORDS[name] || [])
  );
}
var TOTAL = /^(?:totals?|sums?)$/;
var isTotal = (word) => TOTAL.test(word || "");
var wordsOf = (text) => text.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}'’-]*|[^\s\p{L}\p{N}]/gu) || [];
var isMark = (word) => word !== void 0 && !/^[\p{L}\p{N}]/u.test(word);
function readWord(thing, word, next) {
  const isNamed = thing.rank || thing.many || thing.die || thing.face;
  if (/^(?:is|are|was|were)$/.test(word) && isNamed && (thing.rank || !WORDS.rank.test(next || "")))
    return false;
  if (word === "to" && (isNamed || thing.pointer)) return false;
  if (WORDS.rank.test(word)) thing.rank = true;
  else if (WORDS.many.test(word)) {
    thing.many = true;
    if (/^(?:\d+|one|two|three|four|five|six)$/.test(word)) thing.number = true;
  } else if (WORDS.pointer.test(word)) {
    thing.pointer = true;
    if (word === "whichever") thing.whichever = true;
  } else if (WORDS.die.test(word) || thing.rank && isTotal(word)) thing.die = true;
  else if (WORDS.face.test(word)) thing.face = true;
  else if (WORDS.each.test(word)) {
    if (isNamed || thing.pointer) return false;
    thing.each = true;
  } else return WORDS.filler.test(word);
  return true;
}
function isDieSoon(words, at) {
  const soon = words.slice(at, at + 2);
  const end = soon.findIndex((word) => isMark(word) || WORDS.end.test(word));
  return (end < 0 ? soon : soon.slice(0, end)).some((word) => WORDS.die.test(word));
}
function thingAt(words, start) {
  const thing = {
    rank: false,
    many: false,
    number: false,
    pointer: false,
    whichever: false,
    die: false,
    face: false,
    each: false,
    other: false,
    next: ""
  };
  let at = start;
  while (at < words.length && !isMark(words[at]) && readWord(thing, words[at], words[at + 1])) at++;
  thing.next = isMark(words[at]) ? "" : words[at] || "";
  if (thing.next === "hit" || thing.rank && thing.next === "than") thing.other = true;
  else if (!thing.die && !WORDS.end.test(thing.next)) {
    const isChoice = thing.rank || thing.many || thing.pointer;
    thing.die = isChoice && isDieSoon(words, at + 1);
    thing.other = !thing.die;
  }
  return thing;
}

// src/sentence.js
var SENTENCE_END = /[.!?]["”’)\]]*(?:\s+|$)/;
var NEXT_DICE = /\d*d(?:%|\d)/i;
var APART = /^(?:separately|individually)$/;
var upToDice = (text) => wordsOf(text.split(NEXT_DICE)[0]);
function verbKind(word) {
  if (WORDS.choose.test(word)) return "choose";
  if (WORDS.add.test(word)) return "add";
  return WORDS.weak.test(word) ? "weak" : "";
}
function picksDice(kind, verb, thing, isAmount) {
  if (!isAmount && thing.whichever) return true;
  if (thing.other) return false;
  if (thing.rank) return true;
  const isLeftOpen = !thing.next || thing.next === "between";
  if (!isAmount && isLeftOpen && /^(?:choos|pick|select)/.test(verb)) return true;
  if (thing.face && /^(?:count|re-?roll)/.test(verb)) return true;
  if (isAmount) return kind !== "add" && thing.die && (thing.many || thing.each || thing.pointer);
  if (kind === "add") return thing.number;
  return thing.many || thing.die || thing.face || thing.each || kind === "choose" && thing.pointer;
}
function choosesAt(words, at, isAmount) {
  const verb = words[at];
  const kind = verbKind(verb);
  if (!kind) return false;
  if (at > 0 && WORDS.article.test(words[at - 1]) && kind !== "weak") return false;
  if (/^go/.test(verb) && /^(?:first|second|third|last)$/.test(words[at + 1] || "")) return false;
  return picksDice(kind, verb, thingAt(words, at + 1), isAmount);
}
function startsWithChoice(words, at, isAmount) {
  const thing = thingAt(words, at);
  if (thing.other) return false;
  if (thing.rank) {
    if (isTotal(words[at + 1]) && !WORDS.rank.test(words[at + 2] || "")) return false;
    const decides = /^(?:counts?|wins?|applies|stands?)$/.test(thing.next);
    return !isAmount || thing.die || !thing.next || decides;
  }
  if (thing.each) {
    if (!isAmount) return thing.die || thing.many || thing.face;
    return thing.die && (words.includes("separately") || words.includes("individually"));
  }
  if (isAmount || !thing.many || /^\d+$/.test(words[at])) return false;
  return thing.die || /^(?:to|for|per|as|is|are|counts?)$/.test(thing.next);
}
function skipLinks(words) {
  const isLink = (word, i) => {
    if (isMark(word)) return !/[.!?]/.test(word);
    return WORDS.link.test(word) && (word !== "the" || !!verbKind(words[i + 1] || ""));
  };
  const first = words.findIndex((word, i) => !isLink(word, i));
  return first < 0 ? words.length : first;
}
function isMatching(words, at) {
  if (words[at] === "same") return WORDS.die.test(words[at + 1] || "");
  if (!/^match(?:es|ing)?$/.test(words[at])) return false;
  const before = words.slice(Math.max(0, at - 4), at);
  return before.some((word) => WORDS.die.test(word) || /^(?:they|both|two)$/.test(word));
}
var isNoSum = (words, at) => /^(?:explod.*|separately|individually|differences?|doubles)$/.test(words[at]) || isMatching(words, at);
function isAmountBehind(words) {
  let at = 0;
  while (at < 4 && WORDS.unitPrefix.test(words[at] || "")) at++;
  const isUnit = WORDS.unit.test(words[at] || "");
  if (isUnit && (words[at] !== "hit" || /^points?$/.test(words[at + 1] || ""))) return true;
  return at > 0 && WORDS.unit.test(words[at - 1]);
}
function isAmountAhead(words) {
  let at = words.length - 1;
  while (at >= 0 && words.length - at <= 4 && WORDS.givesFiller.test(words[at])) at--;
  if (at < 0) return false;
  const word = words[at];
  const before = words[at - 1];
  if (WORDS.gives.test(word)) return !(word === "hit" && before === "to");
  return word === "take" && at > 0 && !WORDS.link.test(before) && !isMark(before);
}
function isChoiceOf(words, isAmount) {
  let at = words.length - 1;
  while (at >= 0 && (/^(?:the|a|your|my|these|those|:)$/.test(words[at]) || WORDS.die.test(words[at]))) at--;
  if (at <= 0 || !/^(?:of|from|among|on)$/.test(words[at])) return false;
  let hasRank = false;
  let hasMany = false;
  let hasDie = false;
  for (at--; at >= 0; at--) {
    const word = words[at];
    if (WORDS.rank.test(word)) hasRank = true;
    else if (WORDS.many.test(word)) hasMany = hasMany || !/^\d+$/.test(word);
    else if (WORDS.die.test(word)) hasDie = true;
    else if (!/^(?:the|of|your)$/.test(word)) break;
  }
  return hasRank || hasMany && (hasDie || !isAmount);
}
var isChosenBefore = (words) => words.some((word, i) => verbKind(word) && thingAt(words, i + 1).rank && choosesAt(words, i, false));
function tellsApart(words, at) {
  const word = words[at];
  const before = words[at - 1] || "";
  const isAlone = /^(?:one|either|neither|another)$/.test(word) && !/^(?:for|per|than|of|by|from|no|every|each|level)$/.test(before);
  const isPair = /^(?:two|three|both)$/.test(word) && before === "the";
  const thing = thingAt(words, at);
  if (thing.other) return false;
  if ((isAlone || isPair) && /^(?:|and|or|to|as)$/.test(thing.next)) return true;
  if (/^(?:the|your)$/.test(word) && (thing.rank || thing.many && thing.die)) return true;
  return WORDS.each.test(word) && !/^(?:for|on|per|to)$/.test(before) && (thing.die || thing.pointer);
}
function choosesInRest(words, isAmount) {
  const first = skipLinks(words);
  if (startsWithChoice(words, first, isAmount)) return true;
  const text = words.slice(words.findIndex((word) => !isMark(word))).join(" ");
  if (!isAmount && /^(?:your|(?:the )?\S+['’]s) choice\b/i.test(text)) return true;
  return words.some((word, i) => {
    if (choosesAt(words, i, isAmount)) return true;
    if (!isAmount) return isNoSum(words, i) || tellsApart(words, i);
    return APART.test(word) && words.slice(Math.max(0, i - 3), i).some((before) => WORDS.die.test(before));
  });
}
function choosesInNext(text, isAmount) {
  const all = upToDice(text);
  const stop = all.findIndex((word) => /[.!?;]/.test(word));
  const words = stop < 0 ? all : all.slice(0, stop);
  const first = skipLinks(words);
  const needsDice = isAmount || /^(?:on|if|when|whenever|after|before|at|once|unless|with|in|for)$/.test(words[first] || "");
  if (startsWithChoice(words, first, isAmount)) return true;
  for (let i = first; i < Math.min(words.length, first + 5); i++) {
    if (choosesAt(words, i, needsDice)) return true;
  }
  return !isAmount && words.some((_, i) => isNoSum(words, i));
}
function choosesDice(roll2, before, after, below) {
  const loose = roll2.terms.filter((term) => term.kind === "dice" && !term.keep);
  if (sumBy(loose, (term) => term.count) < 2) return false;
  const type = TEXT2.typed.exec(after);
  const rest = type ? after.slice(type[0].length) : after;
  const behind = rest.slice(0, WINDOW * 2) + (below ? ". " + below.slice(0, WINDOW) : "");
  const near = before.slice(-WINDOW);
  const ahead = near.replace(/[(\[]\s*$/, "");
  const isInBrackets = ahead.length < near.length;
  const sentenceAhead = ahead.split(/[.!?]["”’)\]]*\s+/).pop();
  const wordsAhead = wordsOf(sentenceAhead);
  const printed = TEXT2.average.exec(ahead);
  const isAmount = !!type || roll2.terms.some((term) => term.type) || isAmountBehind(wordsOf(behind)) || isAmountAhead(wordsAhead) || isInBrackets && !!printed && isAverage(printed[1], roll2.terms);
  if (isChoiceOf(wordsAhead, isAmount)) return true;
  if (!isAmount && !NEXT_DICE.test(sentenceAhead) && isChosenBefore(wordsAhead)) return true;
  const end = SENTENCE_END.exec(behind);
  const sentence = end ? behind.slice(0, end.index) : behind;
  if (choosesInRest(upToDice(sentence), isAmount)) return true;
  if (!end || NEXT_DICE.test(sentence)) return false;
  return choosesInNext(behind.slice(end.index + end[0].length), isAmount);
}

// src/find.js
var endsOpen = (text) => TEXT2.openEnd.test(text) || TEXT2.openWord.test(text);
function isAverageOf(number, text) {
  const dice = diceInBrackets(text.slice(0, WINDOW));
  return !!dice && isAverage(number, dice);
}
function isClearBefore(before, isPrinted) {
  const text = before.replace(/\s+$/, "");
  if (!text) return true;
  if (text.length === before.length) {
    return text.endsWith("/") ? TEXT2.dicePair.test(text) : !TEXT2.touching.test(text);
  }
  const { bullet, wordDash, wordEquals, dicePair, amountBefore, plusFirst } = TEXT2;
  const isBreak = [bullet, wordDash, wordEquals, dicePair, amountBefore, plusFirst].some((p) => p.test(text));
  if (isBreak || !endsOpen(text)) return true;
  const other = isPrinted && TEXT2.printedBefore.exec(text);
  return !!other && isAverageOf(other[1], other[2]);
}
function isClearAfter(after, isTyped, isPrinted) {
  if (TEXT2.joined.test(after) || TEXT2.changes.test(after)) return false;
  const next = (isTyped || isPrinted) && TEXT2.amountAfter.exec(after);
  if (next) {
    const rest = after.slice(next[0].length);
    const number = /^\d+(?=\s*\()/.exec(rest);
    return number ? isAverageOf(number[0], rest.slice(number[0].length)) : isTyped;
  }
  if (isTyped && TEXT2.remark.test(after)) return true;
  if (TEXT2.operator.test(after)) return false;
  if (TEXT2.slash.test(after) && !TEXT2.slashDice.test(after)) return false;
  return !TEXT2.word.test(after);
}
function standsAlone(text, from, end, terms) {
  let before = (from > WINDOW ? "a" : "") + text.slice(Math.max(0, from - WINDOW), from);
  let after = text.slice(end, end + WINDOW);
  let isTyped = false;
  let isPrinted = false;
  const readType = () => {
    const typed = TEXT2.typed.exec(after);
    if (!typed) return null;
    isTyped = true;
    const type = matchAt(NOTATION.type, after, 0);
    after = after.slice(typed[0].length);
    return type && type[1].toLowerCase();
  };
  readType();
  while (isClearBefore(before, isPrinted) && isClearAfter(after, isTyped, isPrinted)) {
    const isInBrackets = /[(\[]$/.test(before) && /^\s*[)\]]/.test(after);
    if (!isInBrackets) return true;
    before = before.slice(0, -1);
    after = after.replace(/^\s*[)\]]/, "");
    const number = TEXT2.average.exec(before);
    if (number) {
      const ahead = before.slice(0, number.index);
      if (isAverage(number[1], terms)) {
        before = ahead;
        isPrinted = true;
      } else if (endsOpen(ahead.replace(/\s+$/, ""))) return false;
    }
    const type = readType();
    for (const term of type ? terms : []) term.type = term.type || type;
  }
  return false;
}
function moveMatch(match, by) {
  for (const term of match.parsed.terms) {
    term.index += by;
    term.end += by;
  }
  match.index += by;
  match.end += by;
  return match;
}
function findMarked(text) {
  const spans = [];
  const matches = [];
  for (const { 0: source, index } of text.matchAll(/\[\[([^[\]]{1,200}(?:\[[^[\]]*\][^[\]]*)*)\]\]/g)) {
    spans.push([index, index + source.length]);
    const { value: parsed2 } = attempt(() => readLong(source, settings.strict));
    if (!parsed2 || parsed2.tree.kind === "sets") continue;
    if (parsed2.terms.some((term) => term.count > MAX_IN_TEXT)) continue;
    matches.push(moveMatch({ index: 0, end: source.length, source, parsed: parsed2 }, index));
  }
  return { spans, matches };
}
function startOfSum(text, dice) {
  let from = dice;
  const behind = (length2) => text.slice(Math.max(0, from - WINDOW), from - length2);
  for (; ; ) {
    const number = /(\d+)\s*([+−])\s*$/.exec(behind(0));
    if (!number || breaksSum(number[0], number[2])) break;
    from -= number[0].length;
  }
  const sign = /(?:^|[\s(\[])([-+−])$/.exec(behind(0)) || /(?:^|[\s(\[])(−[^\S\n]+)$/.exec(behind(0));
  if (!sign) return from;
  const ahead = behind(sign[1].length);
  if (/[\d)\]%]\s*$/.test(ahead) || TEXT2.unknownBefore.test(ahead)) return -1;
  return from - sign[1].length;
}
var isBareDie = (terms) => {
  const [term] = terms;
  return terms.length === 1 && term.bare && !term.keep && !term.type;
};
function findInLine(line, allowsBare, left, right) {
  const text = left + line + right;
  const base = left.length;
  const { spans, matches } = findMarked(line);
  const dicePattern = /\d*d(?:%|\d+)/gi;
  for (let found = dicePattern.exec(text); found; found = dicePattern.exec(text)) {
    const place = found.index - base;
    const span = spans.find(([start, end2]) => place >= start && place < end2);
    if (span) {
      dicePattern.lastIndex = base + span[1];
      continue;
    }
    const from = startOfSum(text, found.index);
    if (from < 0) continue;
    const { terms, end } = readTerms(text, from, false);
    const dice = terms.filter((term) => term.kind === "dice");
    if (!dice.length) continue;
    dicePattern.lastIndex = Math.max(end, dicePattern.lastIndex);
    if (from < base || end > base + line.length || !standsAlone(text, from, end, terms)) continue;
    const isSystem = /^\s+system\b/i.test(text.slice(end, end + WINDOW));
    if (isBareDie(terms) && (!allowsBare || isSystem)) continue;
    if (dice.some((term) => term.count > MAX_IN_TEXT) || sumBy(dice, (term) => term.count) > MAX_DICE) continue;
    const match = { index: from, end, source: text.slice(from, end), parsed: finishTerms(terms, line) };
    matches.push(moveMatch(match, -base));
  }
  return matches.sort((a, b) => a.index - b.index);
}
function isHalfOfSum(match, before, after, above, below) {
  const goesOn = !after.replace(TEXT2.typed, "").trim() && TEXT2.carriesOn.test(below);
  const cameFrom = !before.trim() && /^[-+−]/.test(match.source) && /[\d%)\]]\s*$/.test(above);
  return goesOn || cameFrom;
}
var ALONE = { before: "", after: "", above: "", below: "", lines: false };
function findRolls(text, allowsBare, around) {
  const lines = around.lines ? text.split(/\n(?![^\S\n]*\+)/) : [text];
  const matches = [];
  let start = 0;
  lines.forEach((line, i) => {
    const isFirst = i === 0;
    const isLast = i === lines.length - 1;
    const left = isFirst ? around.before : "";
    const right = isLast ? around.after : "";
    const above = isFirst ? around.above : lines[i - 1];
    const below = isLast ? around.below : lines[i + 1];
    for (const match of findInLine(line, allowsBare, left, right)) {
      const before = left + line.slice(0, match.index);
      const after = line.slice(match.end) + right;
      if (isHalfOfSum(match, before, after, above, below)) continue;
      if (choosesDice(match.parsed, before, after, below)) continue;
      matches.push(moveMatch(match, start));
    }
    start += line.length + 1;
  });
  return matches;
}
function find(text, given) {
  if (typeof text !== "string") fail("Search a string of text.", text);
  return findRolls(text, optionsOf(given).bare, ALONE);
}

// src/look-list.js
var floorToHundredths = (ratio) => Math.floor(ratio * 100) / 100;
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
function describeLook(name) {
  const tint = tintOf(name);
  const { body, flat, ink, halo } = tint;
  const colors = LOOKS[name].wrap ? [halo] : SIDES.flatMap((sides) => iconOf(sides).facets.map((facet) => facetColor(tint, facet)));
  return {
    name,
    rim: hexOf(rimColor(tint)),
    edge: hexOf(edgeColor(tint)),
    contrast: floorToHundredths(Math.min(...colors.map((color) => contrast(ink, color)))),
    type: DAMAGE_TYPES.includes(name),
    body: hexOf(body),
    flat: hexOf(flat),
    ink: hexOf(ink),
    halo: hexOf(halo)
  };
}
function looks(given) {
  const wantsSet = given && withPresentNames(given).colorBlind;
  return wantsSet ? COLOR_BLIND_NAMES.map(describeColorBlind) : Object.keys(LOOKS).map(describeLook);
}

// src/surroundings.js
var BLOCKS = new Set(
  [
    "ADDRESS ARTICLE ASIDE BLOCKQUOTE BODY DD DL DT DIV FIELDSET FIGCAPTION FIGURE FOOTER FORM",
    "H1 H2 H3 H4 H5 H6 HR HEADER LI MAIN NAV OL P PRE SECTION TABLE TBODY TD TH TR TFOOT THEAD UL"
  ].flatMap((names) => names.split(" "))
);
function isInline(element) {
  const { display } = root.getComputedStyle(element);
  return display ? /^(?:inline|contents|ruby)/.test(display) : !BLOCKS.has(element.nodeName);
}
var oneSpace = (text) => text.replace(/\s+/g, " ");
function textOf(node) {
  if (node.nodeType === 3) return oneSpace(node.data);
  if (node.nodeName === "BR") return "\n";
  if (node.nodeType !== 1 || root.getComputedStyle(node).display === "none") return "";
  return isInline(node) ? oneSpace(node.textContent) : null;
}
function textBeside(node, side) {
  let text = "";
  let at = node;
  while (text.length < WINDOW * 2) {
    while (!at[side]) {
      at = at.parentNode;
      if (!at || at.nodeType !== 1 || !isInline(at)) return text;
    }
    at = at[side];
    const piece = textOf(at);
    if (piece === null) return text;
    text = side === "previousSibling" ? piece + text : text + piece;
  }
  return text;
}
function surroundingsOf(node) {
  const before = textBeside(node, "previousSibling").split("\n");
  const after = textBeside(node, "nextSibling").split("\n");
  const parent = node.parentElement;
  return {
    before: before[before.length - 1],
    after: after[0],
    above: before[before.length - 2] || "",
    below: after[1] || "",
    lines: !!parent && /^(?:pre|break-spaces)/.test(root.getComputedStyle(parent).whiteSpace)
  };
}

// src/on-screen.js
function isOnScreen(element) {
  if (doc.hidden || !element.isConnected) return false;
  if (root.getComputedStyle(element).visibility !== "visible") return false;
  const how = { opacityProperty: true, visibilityProperty: true };
  if (isFunction(element.checkVisibility) && !element.checkVisibility(how)) return false;
  const own = element.getBoundingClientRect();
  let box = { top: 0, left: 0, right: root.innerWidth, bottom: root.innerHeight };
  const isInside = () => own.width > 0 && own.bottom > box.top && own.top < box.bottom && own.right > box.left && own.left < box.right;
  let parent = element.parentElement;
  while (parent && parent !== doc.body && isInside()) {
    if (root.getComputedStyle(parent).overflow !== "visible") box = parent.getBoundingClientRect();
    parent = parent.parentElement;
  }
  return isInside();
}

// src/odds.js
var TOO_MANY_WAYS = {};
var MAX_PAIRS = 3e6;
var MAX_OPEN = 2e4;
var MAX_STEPS = 4e6;
var MAX_LINKS = 60;
var LEAST_CHANCE = 1e-13;
var CERTAIN_ZERO = () => /* @__PURE__ */ new Map([[0, 1]]);
var plus = (a, b) => a + b;
function addChance(chances, value, chance) {
  if (chance) chances.set(value, (chances.get(value) || 0) + chance);
}
function combine(chancesA, chancesB, work) {
  if (chancesA.size * chancesB.size > MAX_PAIRS) throw TOO_MANY_WAYS;
  const chances = /* @__PURE__ */ new Map();
  chancesA.forEach((p, a) => chancesB.forEach((q, b) => addChance(chances, roundTo(work(a, b), 1e6), p * q)));
  return chances;
}
function change(before, work) {
  const chances = /* @__PURE__ */ new Map();
  before.forEach((p, value) => addChance(chances, roundTo(work(value), 1e6), p));
  return chances;
}
function repeat(one, n) {
  let chances = CERTAIN_ZERO();
  let doubled = one;
  for (let left = n; left; ) {
    if (left & 1) chances = combine(chances, doubled, plus);
    left >>= 1;
    if (left) doubled = combine(doubled, doubled, plus);
  }
  return chances;
}
function freshFaces(pool2) {
  const faces = facesOf(pool2.sides);
  return new Map(faces.map((value) => [value, 1 / faces.length]));
}
function facesAfterRerolls(pool2) {
  const all = facesOf(pool2.sides);
  let faces = freshFaces(pool2);
  for (const { kind, once, test } of pool2.rolls) {
    if (kind !== "again") continue;
    let again = 0;
    const next = /* @__PURE__ */ new Map();
    faces.forEach((p, value) => {
      if (passes(test, value)) again += p;
      else next.set(value, p);
    });
    if (once) all.forEach((value) => addChance(next, value, again / all.length));
    else next.forEach((p, value) => next.set(value, p / (1 - again)));
    faces = next;
  }
  return faces;
}
function chainChances(pool2, score) {
  const explosion = explosionOf(pool2);
  const longest = explosion && explosion.once ? 1 : MAX_LINKS;
  const fresh = freshFaces(pool2);
  const chances = /* @__PURE__ */ new Map();
  let open = CERTAIN_ZERO();
  let faces = facesAfterRerolls(pool2);
  let less = 0;
  for (let link = 0; open.size; link++) {
    const next = /* @__PURE__ */ new Map();
    open.forEach(
      (p, sum) => faces.forEach((q, value) => {
        const goesOn = explosion && passes(explosion.test, value) && link < longest && p * q > LEAST_CHANCE;
        addChance(goesOn ? next : chances, sum + score(withinLimits(pool2, value) - less), p * q);
      })
    );
    if (next.size > MAX_OPEN) throw TOO_MANY_WAYS;
    open = next;
    faces = fresh;
    less = explosion ? explosion.less : 0;
  }
  return chances;
}
function rankedChances(one, n, picks, score) {
  let first = 0;
  let end = n;
  for (const { which, n: count } of picks) {
    if (which === "kh") first = end - count;
    else if (which === "kl") end = first + count;
    else if (which === "dh") end -= count;
    else first += count;
  }
  const faces = [...one].sort((a, b) => a[0] - b[0]);
  let states = /* @__PURE__ */ new Map([[0, CERTAIN_ZERO()]]);
  let steps = 0;
  faces.forEach(([value, p], i) => {
    const isLast = i === faces.length - 1;
    const next = /* @__PURE__ */ new Map();
    states.forEach((sums, used2) => {
      let ways = 1;
      for (let count = 0; count <= n - used2; count++) {
        if (count) ways *= (n - used2 - count + 1) / count * p;
        if (isLast && count < n - used2) continue;
        const laid = used2 + count;
        const counted = Math.max(0, Math.min(end, laid) - Math.max(first, used2));
        const added = counted * score(value);
        if (!next.has(laid)) next.set(laid, /* @__PURE__ */ new Map());
        steps += sums.size;
        if (steps > MAX_STEPS) throw TOO_MANY_WAYS;
        sums.forEach((q, sum) => addChance(next.get(laid), sum + added, q * ways));
      }
    });
    states = next;
  });
  return states.get(n) || CERTAIN_ZERO();
}
function poolChances(pool2) {
  const explosion = explosionOf(pool2);
  const score = (value) => scoreOf(pool2, value);
  const pilesToCount = explosion && explosion.way === "pile" && pool2.count1;
  if (!pool2.picks.length && !pilesToCount) return repeat(chainChances(pool2, score), pool2.count);
  if (explosion && explosion.way === "add") throw TOO_MANY_WAYS;
  return rankedChances(
    chainChances(pool2, (value) => value),
    pool2.count,
    pool2.picks,
    score
  );
}
function choiceChances(node) {
  const isYes = combine(
    chancesOf(node.a),
    chancesOf(node.b),
    (a, b) => compareTotals(node.op, a, b) ? 1 : 0
  );
  const chances = /* @__PURE__ */ new Map();
  node.items.forEach((item, i) => {
    const p = isYes.get(1 - i);
    if (p) chancesOf(item).forEach((q, value) => addChance(chances, value, p * q));
  });
  return chances;
}
function groupChances(node) {
  const items = node.items.map(chancesOf);
  const score = (value) => scoreOf(node, value);
  if (!node.picks.length) {
    return items.map((item) => change(item, score)).reduce((a, b) => combine(a, b, plus));
  }
  const [{ which, n }] = node.picks;
  if (node.picks.length > 1 || !keeps(which) || n > 1) throw TOO_MANY_WAYS;
  const better = which === "kh" ? Math.max : Math.min;
  return change(
    items.reduce((a, b) => combine(a, b, better)),
    score
  );
}
function chancesOf(node) {
  if (node.kind === "number") return /* @__PURE__ */ new Map([[node.n, 1]]);
  if (node.kind === "sum" || node.kind === "sets") return chancesOf(node.a);
  if (node.kind === "pool") return poolChances(node);
  if (node.kind === "if") return choiceChances(node);
  if (node.kind === "group") return groupChances(node);
  if (node.kind === "test") return change(chancesOf(node.a), (value) => passes(node.test, value) ? 1 : 0);
  if (node.kind === "do") {
    const a = node.a ? chancesOf(node.a) : CERTAIN_ZERO();
    return combine(a, chancesOf(node.b), (x, y) => calculate(node.op, x, y));
  }
  const items = node.items.map(chancesOf);
  const call = CALLS[node.f];
  return items.length === 1 ? change(items[0], call) : items.reduce((a, b) => combine(a, b, call));
}
function fixedDrawer() {
  let state = 2654435769;
  return (sides) => {
    state = Math.imul(state ^ state >>> 15, 739982445) + 1831565813 | 0;
    let word = Math.imul(state ^ state >>> 12, 695872825);
    word ^= word >>> 15;
    return Math.floor((word >>> 0) / WORD_RANGE * sides) + 1;
  };
}
function estimateChances(tree) {
  const draw = fixedDrawer();
  const one = tree.kind === "sets" ? tree.a : tree;
  const pools = poolsOf(one);
  const dice = 1 + sumBy(pools, (pool2) => pool2.count);
  const tries = Math.max(2e3, Math.min(6e4, Math.floor(3e6 / dice)));
  const roll2 = { tree: one, notation: "", spoken: "" };
  const chances = /* @__PURE__ */ new Map();
  for (let i = 0; i < tries; i++) {
    const { total } = resultOfTree(
      roll2,
      pools.map((pool2) => rollPool(pool2, draw))
    );
    addChance(chances, total, 1 / tries);
  }
  return chances;
}
function meanOfTree(tree) {
  let chances;
  let steps = 1e9;
  try {
    chances = chancesOf(tree);
  } catch (error) {
    if (error !== TOO_MANY_WAYS) throw error;
    chances = estimateChances(tree);
    steps = 100;
  }
  let mean = 0;
  chances.forEach((p, value) => {
    mean += p * value;
  });
  return (tree.kind === "sets" ? tree.n : 1) * roundTo(mean, steps);
}
function choiceBounds(node) {
  const [a, b, yes, no] = [node.a, node.b, ...node.items].map(boundsOf);
  const outcomes = a.flatMap((x) => b.map((y) => compareTotals(node.op, x, y)));
  const isOrdered = /[<>]/.test(node.op);
  const open = [];
  if (!isOrdered || outcomes.includes(true)) open.push(yes);
  if (!isOrdered || outcomes.includes(false)) open.push(no);
  return [Math.min(...open.map((bounds) => bounds[0])), Math.max(...open.map((bounds) => bounds[1]))];
}
function poolBounds(pool2) {
  const explosion = explosionOf(pool2);
  const kept = pool2.picks.reduce((left, { which, n }) => keeps(which) ? n : left - n, pool2.count);
  if (explosion && explosion.way === "pile" && pool2.count1) return [pool2.fail ? -kept : 0, kept];
  const scores = facesOf(pool2.sides).map((value) => scoreOf(pool2, withinLimits(pool2, value)));
  const lowest = kept * Math.min(...scores);
  const highest2 = kept * Math.max(...scores);
  const addsToChoice = explosion && explosion.way === "add" && pool2.picks.length;
  if (!explosion || highest2 <= 0 || addsToChoice) return [lowest, highest2];
  return [lowest, explosion.once ? 2 * highest2 : Infinity];
}
function groupBounds(node) {
  const items = node.items.map(boundsOf);
  const counted = [node.fail ? -1 : 0, 1];
  return [0, 1].map((end) => {
    const totals = items.map((bounds) => bounds[end]);
    const kept = choose(totals, node.picks);
    return totals.reduce((sum, total, i) => {
      if (!kept[i]) return sum;
      return sum + (node.count1 ? counted[end] : total);
    }, 0);
  });
}
function arithmeticBounds(node) {
  const parts = partsOf(node).map(boundsOf);
  let work = CALLS[node.f];
  if (node.kind === "do") work = node.a ? (a, b) => calculate(node.op, a, b) : (a) => -a;
  const valueOf = (numbers) => {
    try {
      const value = work(...numbers);
      return Number.isNaN(value) ? 0 : value;
    } catch (error) {
      return 0;
    }
  };
  const ways = parts.reduce(
    (list, [low, high]) => list.flatMap((numbers) => [numbers.concat(low), numbers.concat(high)]),
    [[]]
  );
  const values = ways.map(valueOf);
  if (node.f === "abs" && parts[0][0] < 0 && parts[0][1] > 0) values.push(0);
  return [Math.min(...values), Math.max(...values)];
}
function boundsOf(node) {
  if (node.kind === "number") return [node.n, node.n];
  if (node.kind === "sum") return boundsOf(node.a);
  if (node.kind === "sets") return boundsOf(node.a).map((value) => value * node.n);
  if (node.kind === "test") return [0, 1];
  if (node.kind === "if") return choiceBounds(node);
  if (node.kind === "pool") return poolBounds(node);
  return node.kind === "group" ? groupBounds(node) : arithmeticBounds(node);
}

// src/statistics.js
var sumOfDice = (roll2, figureOf) => roll2.terms.filter((term) => term.kind === "dice").reduce((sum, term) => sum + term.sign * figureOf(term), roll2.modifier);
function boundsOfRoll(roll2) {
  if (roll2.tree) return boundsOf(roll2.tree);
  return [1, -1].map((way) => sumOfDice(roll2, (term) => keptCount(term) * (term.sign === way ? 1 : term.sides)));
}
function average(notation) {
  const roll2 = parsed(notation);
  return roll2.tree ? meanOfTree(roll2.tree) : sumOfDice(roll2, meanOfDice);
}
var min = (notation) => boundsOfRoll(parsed(notation))[0];
var max = (notation) => boundsOfRoll(parsed(notation))[1];

// src/roll-markup.js
var SPACE = " ";
function makeSpan(className, text) {
  const element = doc.createElement("span");
  element.className = className;
  if (text !== void 0) element.textContent = text;
  return element;
}
function setAttribute(element, name, value) {
  if (value === null) element.removeAttribute(name);
  else if (element.getAttribute(name) !== value) element.setAttribute(name, value);
}
function placeWords(i, count) {
  if (count < 2) return "";
  if (count > 10) return ", " + (i + 1) + " of " + count;
  return ", " + ORDINALS[i] + " of " + SMALL_NUMBERS[count];
}
var isSet = (unit2) => unit2.values !== null;
var unitName = (unit2) => unit2.count > 1 ? termWords(unit2.term) : "d" + unit2.term.sides;
var sumOfKept = (values, kept) => sumBy(values, (value, i) => !kept || kept[i] ? value : 0);
var RollMarkup = class {
  /**
   * @param {object} match as findRolls() gives it, with the whole `text` it was found in
   * @param {object} options
   */
  constructor(match, options) {
    this.match = match;
    this.roll = match.parsed;
    this.isManual = options.mode === "manual";
    this.name = nameInWords(this.roll);
    this.element = makeSpan("kdice");
    this.units = [];
    this.element.setAttribute("role", "group");
    this.element.setAttribute("aria-label", this.name);
    this.element.dataset.mode = options.mode;
    if (options.showNotation) this.element.dataset.notation = "";
    this.addTerms(options.look);
    this.addTotal(options.total);
  }
  // Adds the terms, with the text of the page between them. The brackets of the long notation are left out.
  addTerms(look) {
    const { element, match, roll: roll2 } = this;
    const { text } = match;
    const end = roll2.tree ? match.end - 2 : match.end;
    let at = roll2.tree ? match.index + 2 : match.index;
    for (const term of roll2.terms) {
      if (term.kind !== "dice") continue;
      if (term.index > at) element.append(text.slice(at, term.index));
      at = term.end;
      this.addDice(term, look);
    }
    if (at < end) element.append(text.slice(at, end));
  }
  // Adds the dice of one term. Many dice share one small die, and the words beside it say which dice they
  // are.
  addDice(term, look) {
    const { element, units } = this;
    const isShared = term.count > MAX_SINGLE;
    const source = makeSpan("kdice-src");
    const siblings = [];
    source.setAttribute("aria-hidden", "true");
    element.append(source);
    for (let i = 0; i < (isShared ? 1 : term.count); i++) {
      const unit2 = {
        term,
        count: isShared ? term.count : 1,
        look: lookFor(term.type, look),
        ...this.makeButton(term, isShared),
        source,
        // the notation, for copying and printing
        siblings,
        // all units of the term, this one included
        words: null,
        values: null,
        // the numbers of its dice
        chains: null,
        // and how they came about, in the long notation
        kept: null,
        // which of them count, in the long notation
        flight: null,
        // the throw it is in
        isDropped: null,
        isColorBlind: void 0,
        text: void 0
      };
      siblings.push(unit2);
      units.push(unit2);
      element.append(unit2.button);
      if (!isShared) continue;
      unit2.words = makeSpan("kdice-many");
      unit2.words.setAttribute("aria-hidden", "true");
      element.append(SPACE, unit2.words);
    }
  }
  // Makes the button of a small die, with an empty drawing in it.
  makeButton({ count, sides, type }, isShared) {
    const button = doc.createElement("button");
    const art = svgElement("svg", { viewBox: "0 0 24 24", class: "kdice-svg", focusable: "false" });
    button.type = "button";
    button.className = "kdice-die";
    if (!this.isManual && this.units.length) button.tabIndex = -1;
    const face = makeSpan("");
    face.title = (isShared ? count : "") + "d" + sides + (type ? " " + type : "");
    face.setAttribute("aria-hidden", "true");
    face.append(art);
    button.append(face);
    return { button, art };
  }
  // Adds the total, with room for the widest there can be, so that the sentence does not move when the dice
  // land.
  addTotal(wanted) {
    const { roll: roll2, element, isManual } = this;
    this.total = makeSpan("kdice-total");
    this.hasTotal = wanted === true || wanted === "auto" && (roll2.terms.length > 1 || roll2.count > 1);
    this.unknown = "?";
    if (!this.hasTotal) return;
    const widest = Math.max(
      ...boundsOfRoll(roll2).map((bound) => {
        const shown = Number.isFinite(bound) ? Math.round(bound) : roll2.count * 100;
        return signed(roll2.tree ? shown : bound).length;
      })
    );
    const room = Math.max(widest + 1.9, isManual ? String(roll2.count).length + 4.4 : 0);
    this.unknown = "?".repeat(widest);
    this.total.style.setProperty("min-width", room + "ch");
    element.append(SPACE, this.total);
  }
  // Which dice of a term count, once all of them have numbers. Null when nothing was left out.
  keptIn({ term, siblings, kept }) {
    if (!siblings.every(isSet)) return null;
    if (this.roll.tree) return kept ? siblings.flatMap((unit2) => unit2.kept || [true]) : null;
    if (!term.keep) return null;
    return keptOf(
      term,
      siblings.flatMap((unit2) => unit2.values)
    );
  }
  /**
   * Paints one small die.
   * @param {object} unit
   * @param {boolean} isColorBlind
   */
  paintUnit(unit2, isColorBlind) {
    const isShared = unit2.count > 1;
    const kept = this.keptIn(unit2);
    const isDropped = !!kept && !isShared && !kept[unit2.siblings.indexOf(unit2)];
    const sum = isSet(unit2) ? sumOfKept(unit2.values, isShared ? kept : null) : "";
    this.paintArt(unit2, sum, isDropped, isColorBlind);
    this.paintNames(unit2, sum, isDropped);
    this.paintWords(unit2, sum);
  }
  // Draws the die, unless it shows all of this already.
  paintArt(unit2, sum, isDropped, isColorBlind) {
    const { art, look, term } = unit2;
    const number = unit2.count > 1 ? CHECK_MARK : signed(sum);
    const shown = isSet(unit2) ? number : "";
    const text = shown + (isDropped ? "-" : "");
    const isSame = unit2.isColorBlind === isColorBlind && unit2.isDropped === isDropped && unit2.text === text;
    if (isSame) return;
    if (isColorBlind) drawColorBlindSVG(art, term.sides, term.type, shown, isDropped);
    else {
      art.removeAttribute("data-solid");
      const isBodyNew = unit2.isColorBlind || unit2.isDropped !== isDropped;
      if (isBodyNew) drawBodySVG(art, term.sides, look, isDropped);
      drawNumberSVG(art, look, shown, isDropped);
    }
    Object.assign(unit2, { isColorBlind, isDropped, text });
  }
  // Names the button. The place in the group stays in the name, so every die can be told apart and called by
  // voice.
  paintNames(unit2, sum, isDropped) {
    const { button, term } = unit2;
    const place = placeWords(this.units.indexOf(unit2), this.units.length);
    const type = term.type ? ", " + term.type : "";
    let name = "Roll " + (this.isManual ? unitName(unit2) + place + type : this.name + place);
    if (isSet(unit2)) {
      let dropped = isDropped ? ", dropped" : "";
      if (unit2.count > 1 && term.keep) dropped = ", " + (term.count - term.keep.count) + " dropped";
      name = unitName(unit2) + " rolled " + sum + place + type + dropped;
    }
    setAttribute(button, "aria-label", name);
    const hint = isSet(unit2) ? liveRegion().hints[this.isManual ? "one" : "all"] : null;
    setAttribute(button, "aria-describedby", hint);
  }
  // Writes the words beside a shared die, or the hidden notation with what the dice showed.
  paintWords({ term, siblings, values, words, source }, sum) {
    if (words) {
      const text = termWords(term) + (values && !this.hasTotal ? " = " + sum : "");
      if (words.textContent !== text) words.textContent = text;
      return;
    }
    let shown = "";
    if (siblings.every(isSet)) {
      if (siblings.length > 1) shown = " (" + siblings.map((unit2) => unit2.values[0]).join(", ") + ")";
      else if (!this.hasTotal) shown = " (" + sum + ")";
    }
    source.textContent = this.match.text.slice(term.index, term.end) + shown;
  }
  /**
   * Paints everything.
   * @param {boolean} isColorBlind
   * @param {object} state
   * @param {number} state.left how many dice have no number yet
   * @param {boolean} state.isMoving
   * @param {number} state.sum the total once none is left
   */
  paint(isColorBlind, { left, isMoving: isMoving2, sum }) {
    const { element, total, isManual } = this;
    for (const unit2 of this.units) this.paintUnit(unit2, isColorBlind);
    const atRest = left ? "unset" : "set";
    element.dataset.state = isMoving2 ? "rolling" : atRest;
    if (!left) total.textContent = "= " + signed(sum);
    else total.textContent = isManual ? "(" + left + " left)" : "= " + this.unknown;
    setAttribute(total, "aria-hidden", left && !isManual ? "true" : null);
  }
};

// src/text-roll.js
var TextRoll = class {
  /**
   * @param {object} match as findRolls() gives it, with the whole `text` it was found in
   * @param {object} options those of the scan
   * @param {function(number): number} draw
   * @param {object} [given] the options as the page gave them. They are read again for every throw.
   */
  constructor(match, options, draw, given) {
    this.parsed = match.parsed;
    this.options = options;
    this.draw = draw;
    this.given = given;
    this.isManual = options.mode === "manual";
    this.isToRoll = options.mode === "auto";
    this.isGone = false;
    this.round = null;
    this.result = null;
    this.sum = 0;
    this.clearCount = 0;
    this.news = [];
    this.isTellingPage = false;
    this.record = null;
    this.markup = new RollMarkup(match, options);
    this.element = this.markup.element;
    this.units = this.markup.units;
    this.group = this.makeGroup(match.source);
    this.onClick = (event) => this.press(event);
    this.element.addEventListener("click", this.onClick);
    this.paint();
  }
  // What the page gets for this roll.
  makeGroup(source) {
    const roll2 = this;
    return {
      element: this.element,
      notation: this.parsed.notation,
      source,
      mode: this.options.mode,
      get result() {
        return roll2.left() ? null : roll2.result;
      },
      get left() {
        return roll2.left();
      },
      roll: () => quietly(new Promise((resolve, reject) => roll2.join(resolve, reject))),
      reset() {
        roll2.reset();
        return roll2.group;
      },
      restore() {
        restoreRolls([roll2]);
      }
    };
  }
  /** How many dice have no number yet, also when many share one small die. */
  left() {
    return sumBy(this.units, (unit2) => isSet(unit2) ? 0 : unit2.count);
  }
  // Are any of its dice in the air?
  isMoving() {
    return this.units.some(({ flight }) => flight);
  }
  /** Is it on the page and on screen? */
  isSeen() {
    return !this.isGone && isOnScreen(this.element);
  }
  /** Is it still to roll by itself? */
  isWaiting() {
    return this.isToRoll && !this.isGone;
  }
  /** Paints all of it. */
  paint() {
    this.markup.paint(wantsColorBlind(this.given), {
      left: this.left(),
      isMoving: this.isMoving(),
      sum: this.sum
    });
  }
  /** Paints the dice again, after the setting colorBlind has changed. */
  repaintDice() {
    for (const unit2 of this.units) this.markup.paintUnit(unit2, wantsColorBlind(this.given));
  }
  // Tells the page some news, in order. Code of the page that calls back in adds to the end of the list.
  tellPage(news) {
    this.news.push(...news);
    if (this.isTellingPage) return;
    this.isTellingPage = true;
    try {
      while (this.news.length) {
        if (!this.element.isConnected) {
          this.callOff();
          return;
        }
        this.news.shift()();
      }
    } finally {
      this.isTellingPage = false;
    }
  }
  // News: an event, and then the callback of the option.
  newsOf(type, detail, callback) {
    const init = { bubbles: true, composed: true, detail };
    return [
      () => sendEvent(this.element, new root.CustomEvent("kabiddice:" + type, init)),
      () => callPage(callback, detail, this.group)
    ];
  }
  // Works out the result once every die has a number.
  finishRound(round) {
    const { parsed: parsed2, units } = this;
    const terms = parsed2.terms.filter(({ kind }) => kind === "dice");
    const unitsOf = (term) => units.filter((unit2) => unit2.term === term);
    const rolled = terms.map(
      (term) => unitsOf(term).flatMap(({ chains, values }) => parsed2.tree ? chains : values)
    );
    const result = resultOf(parsed2, rolled);
    if (parsed2.tree) {
      terms.forEach((term, i) => {
        let at = 0;
        for (const unit2 of unitsOf(term)) {
          unit2.kept = result.marks[i].slice(at, at + unit2.count);
          at += unit2.count;
        }
      });
    }
    this.result = result;
    this.sum = result.total;
    round.state = "done";
    return result;
  }
  // A die has landed, or many that share one. `how` is as in throwUnits().
  land(unit2, flight, how, isStill) {
    if (unit2.flight !== flight) return;
    if (!this.element.isConnected) {
      this.callOff();
      return;
    }
    const { round, values, chains } = flight;
    unit2.flight = null;
    unit2.values = values;
    unit2.chains = chains;
    if (!isStill) unit2.button.dataset.new = "";
    const left = this.left();
    const result = left ? null : this.finishRound(round);
    this.paint();
    if (result) for (const { resolve } of round.waiters.splice(0)) resolve(result);
    this.tellReader(unit2, result, round, how, left);
    const { onDie, onResult } = this.options;
    const { sides, type } = unit2.term;
    const news = values.flatMap(
      (value) => this.newsOf("die", { sides, value, type: type || null, left }, onDie)
    );
    if (result) news.push(...this.newsOf("result", result, onResult));
    this.tellPage(news);
  }
  // Tells the reader what a die or the whole roll shows: by the voice, or by a message for screen readers.
  tellReader(unit2, result, round, how, left) {
    const { parsed: parsed2 } = this;
    const { announce } = this.options;
    const now = optionsOf(this.given);
    const isAuto = how === "auto";
    const isOne = how === "one";
    if (isTold(now)) {
      if (result) narrateResult(parsed2, result, now, round, isAuto);
      else if (isOne && now.narrate !== "total") narrateNumber(sumOfKept(unit2.values, null), now, round);
    }
    if (isHeard(now) || !announce) return;
    const from = { key: this.element, record: round, isSeen: () => this.isSeen() };
    if (result) say(resultInWords(parsed2, result, announce), from, isAuto);
    else if (isOne) {
      const { term, count, values } = unit2;
      const sum = sumOfKept(values, count > 1 && term.keep ? keptOf(term, values) : null);
      const text = unitName(unit2) + " rolled " + sum + ", " + left + " left";
      say(text, Object.assign(from, { isStep: true }));
    }
  }
  // Ends the round without a result. Runs no code of the page: the browser tells promises afterwards.
  cancel() {
    const { round } = this;
    this.round = null;
    this.clearCount += 1;
    this.news = [];
    for (const unit2 of this.units) unit2.flight = null;
    dropDice(this);
    unsay(this.element);
    if (!round) return;
    if (isTelling() && round.state === "open") hush();
    round.state = "cancelled";
    for (const { reject } of round.waiters.splice(0)) reject(calledOff(this.parsed.notation));
  }
  // Cancels and shows it.
  callOff() {
    this.cancel();
    this.paint();
  }
  // Draws the numbers for some small dice. The source of numbers may be code of the page.
  drawValues(units) {
    const { draw } = this;
    if (!this.parsed.tree) {
      return units.map(({ count, term }) => ({
        values: Array.from({ length: count }, () => draw(term.sides)),
        chains: null
      }));
    }
    return units.map(({ count, term }) => {
      const chains = Array.from({ length: count }, () => rollChain(term.pool, draw));
      return { values: chains.map(({ sum }) => sum), chains };
    });
  }
  // The dice of a flight for launch(). In the long notation each die of a chain is thrown.
  specsOf(unit2, kept, isColorBlind) {
    const { term, look, button, siblings, count, flight } = unit2;
    const base = {
      sides: term.sides,
      look,
      tint: isColorBlind && colorBlindTint(term.type),
      slot: button,
      unit: unit2,
      flight
    };
    if (flight.chains) {
      return flight.chains.flatMap(
        ({ rolls }) => rolls.map(({ value, gone }) => ({ ...base, value, isDropped: !!gone }))
      );
    }
    return flight.values.map((value, i) => ({
      ...base,
      value,
      isDropped: !!kept && !kept[count > 1 ? i : siblings.indexOf(unit2)]
    }));
  }
  // Throws some of the dice. `how` is “one” die pressed, “all” at once or “auto”. With isStill there is no
  // motion.
  throwUnits(units, how, isStill, waiter) {
    const now = optionsOf(this.given);
    const { clearCount } = this;
    const drawn = this.drawValues(units);
    if (this.clearCount !== clearCount) {
      if (waiter) throw calledOff(this.parsed.notation);
      return;
    }
    const hasNoMotion = isStill || isWithoutMotion(now);
    if (hasNoMotion) now.motion = "none";
    if (!this.round || this.round.state !== "open") this.round = { state: "open", waiters: [] };
    const { round } = this;
    if (waiter) round.waiters.push(waiter);
    units.forEach((unit2, i) => {
      const { values, chains } = drawn[i];
      unit2.flight = { round, values, chains, pending: 0 };
      unit2.values = null;
      unit2.kept = null;
      delete unit2.button.dataset.new;
    });
    const isWhole2 = units.length === this.units.length;
    const specs = units.flatMap((unit2) => {
      const { term, siblings, flight } = unit2;
      const hasDropped = isWhole2 && term.keep;
      const kept = hasDropped ? keptOf(
        term,
        siblings.flatMap((other) => other.flight.values)
      ) : null;
      const own = this.specsOf(unit2, kept, now.colorBlind);
      flight.pending = own.length;
      return own;
    });
    this.paint();
    if (how !== "auto" && isWhole2 && isTold(now)) narrateName(this.parsed, now, round);
    const plan = {
      owner: this,
      isText: true,
      isAuto: how === "auto",
      onRemoved: () => {
        if (specs.some(({ unit: unit2, flight }) => unit2.flight === flight)) this.callOff();
      },
      place: (radius, width, height) => goalBeside(units, specs.length, radius, width, height)
    };
    launch(specs, now, plan, (i) => {
      const { unit: unit2, flight } = specs[i];
      flight.pending -= 1;
      if (!flight.pending) this.land(unit2, flight, how, hasNoMotion);
    });
  }
  // A small die was pressed. Pressing again while the dice move skips the wait.
  press(event) {
    const unit2 = this.units.find(({ button }) => button.contains(event.target));
    if (!unit2) return;
    event.preventDefault();
    if (this.isManual ? unit2.flight : this.isMoving()) {
      finishNow(({ owner }) => owner === this);
      return;
    }
    this.stopWaiting();
    if (this.isManual) this.throwUnits([unit2], "one", false);
    else this.throwUnits(this.units, "all", false);
  }
  // From now on it does not roll by itself.
  stopWaiting() {
    this.isToRoll = false;
    unwatch(this);
  }
  // Rolls every die, or joins the round that is open and throws the dice nobody has thrown yet.
  join(resolve, reject) {
    if (this.isGone || !this.element.isConnected) {
      fail("This roll is no longer in the text.", this.parsed.notation);
    }
    const waiter = { resolve, reject };
    const isOpen = this.round && this.round.state === "open";
    const rest = isOpen ? this.units.filter((unit2) => !isSet(unit2) && !unit2.flight) : this.units;
    this.stopWaiting();
    if (rest.length) this.throwUnits(rest, "all", false, waiter);
    else this.round.waiters.push(waiter);
  }
  /** Takes all numbers away. */
  reset() {
    if (this.isGone) return;
    this.cancel();
    for (const unit2 of this.units) {
      unit2.values = null;
      delete unit2.button.dataset.new;
    }
    this.paint();
    if (this.options.mode !== "auto") return;
    this.isToRoll = true;
    watch(this);
  }
  /**
   * Its turn in the queue has come.
   * @param {boolean} isQuick with true it does without motion
   * @returns {boolean} true when dice started to move
   */
  rollItself(isQuick) {
    if (!this.isWaiting()) return false;
    if (!this.isSeen()) {
      park(this);
      return false;
    }
    const now = optionsOf(this.given);
    const isStill = isQuick || isWithoutMotion(now) || !mayMove(longestThrow(now));
    this.stopWaiting();
    this.throwUnits(this.units, "auto", isStill);
    return !isStill;
  }
  /**
   * Out of the page: a roll under way is called off. Numbers stay, and a roll that waits for its turn still
   * may.
   */
  leavePage() {
    unqueue(this);
    if (this.isMoving()) this.callOff();
  }
  /** The text comes back: this roll is over for good. */
  end() {
    this.isGone = true;
    this.stopWaiting();
    this.cancel();
    this.element.removeEventListener("click", this.onClick);
  }
};
function goalBeside(units, count, radius, width, height) {
  const first = units[0].button.getBoundingClientRect();
  const last = units[units.length - 1].button.getBoundingClientRect();
  const x = (first.left + last.right) / 2;
  const depth2 = radius * (1.6 + 0.35 * Math.sqrt(count));
  const y = first.top > depth2 + radius ? first.top - depth2 : last.bottom + depth2;
  return {
    x: clamp(x, radius * 2, width - radius * 2),
    y: clamp(y, radius * 1.6, height - radius * 1.6)
  };
}

// src/scan.js
var ROLES = [
  "button",
  "link",
  "tab",
  "option",
  "menuitem",
  "checkbox",
  "radio",
  "switch",
  "textbox",
  "img"
];
var SKIPPED = [
  "code,pre,kbd,samp,script,style,noscript,template",
  "textarea,input,select,option,button,summary,label,a[href]",
  "svg,canvas,iframe,object",
  '[contenteditable]:not([contenteditable="false"]),[aria-hidden="true"],[data-kabid-dice="off"]',
  ".kdice,.kdice-live",
  ...ROLES.map((role) => `[role="${role}"]`)
].join(",");
var LIKE_A_DIE = /d[\d%]/i;
var ELEMENT2 = 1;
var TEXT3 = 3;
var [ACCEPT, REJECT, SKIP] = [1, 2, 3];
var SHOW_ELEMENTS_AND_TEXT = 1 + 4;
function textNodesIn(roots, skipped) {
  const nodes = /* @__PURE__ */ new Set();
  const acceptNode = (node) => {
    if (node.nodeType === TEXT3) return LIKE_A_DIE.test(node.data) ? ACCEPT : SKIP;
    return node.matches(skipped) ? REJECT : SKIP;
  };
  for (const top of roots) {
    const host = top.nodeType === ELEMENT2 ? top : top.parentElement;
    if (host && host.closest(skipped)) continue;
    const walker = doc.createTreeWalker(top, SHOW_ELEMENTS_AND_TEXT, { acceptNode });
    if (top.nodeType === TEXT3) nodes.add(top);
    while (walker.nextNode()) nodes.add(walker.currentNode);
  }
  return Array.from(nodes);
}
function optionsFor(node, options) {
  const host = node.parentElement && node.parentElement.closest("[data-kabid-dice]");
  const mode = host && host.dataset.kabidDice;
  return MODES.includes(mode) ? Object.assign({}, options, { mode }) : options;
}
function splitText(node, matches, rolls) {
  const pieces = [];
  for (let i = matches.length - 1; i >= 0; i--) {
    const { index, end, source } = matches[i];
    const roll2 = rolls[i];
    const tail = node.splitText(end);
    if (tail.data) pieces.unshift({ node: tail, start: end, text: tail.data });
    else tail.remove();
    node.splitText(index).replaceWith(roll2.element);
    pieces.unshift({ node: roll2.element, start: index, text: source, roll: roll2 });
  }
  pieces.unshift({ node, start: 0, text: node.data });
  return pieces;
}
function replaceText(node, rolls, matches) {
  const text = node.data;
  const place = node.getRootNode();
  addStyles(place.adoptedStyleSheets ? place : doc);
  const record = { node, text, rolls, pieces: [], ends: [] };
  const home = node.parentNode;
  const first = indexInParent(node);
  const setSelection = keepSelection((other, offset) => other === node || other === home && offset > first);
  for (const roll2 of rolls) roll2.record = record;
  addRecord(record);
  record.pieces = splitText(node, matches, rolls);
  setSelection((other, offset, i) => {
    if (other === home && offset > first + 1) return [home, offset + record.pieces.length - 1];
    const inText = other === home ? text.length : offset;
    const at = placeInPieces(record.pieces, inText);
    record.ends[i] = { at, offset: inText };
    return at;
  });
}
function scan(target2, given) {
  if (!doc) fail("KabidDice.scan() needs a browser.");
  const options = optionsOf(given);
  const draw = drawerFor(given, options);
  const skipped = SKIPPED + (options.skip ? "," + options.skip : "");
  const rolls = [];
  settleRecords();
  const work = textNodesIn(rootsOf(target2), skipped).filter((node) => node.parentNode && LIKE_A_DIE.test(node.data)).map((node) => ({ node, matches: findRolls(node.data, options.bare, surroundingsOf(node)) })).filter(({ matches }) => matches.length);
  try {
    for (const { node, matches } of work) {
      const own = optionsFor(node, options);
      const text = node.data;
      const made = matches.map((match) => new TextRoll({ text, ...match }, own, draw, given));
      replaceText(node, made, matches);
      rolls.push(...made);
    }
  } catch (error) {
    restoreRolls(rolls);
    throw error;
  }
  if (rolls.length) liveRegion();
  for (const roll2 of rolls) if (roll2.options.mode === "auto") watch(roll2);
  return handleOf(rolls);
}
function handleOf(rolls) {
  const handle = {
    groups: rolls.map(({ group }) => group),
    roll: () => quietly(Promise.all(rolls.filter(({ isGone }) => !isGone).map(({ group }) => group.roll()))),
    reset() {
      for (const { group } of rolls) group.reset();
      return handle;
    },
    restore: () => restoreRolls(rolls)
  };
  return handle;
}

// src/index.js
var version2 = "1.10.0";
var KabidDice = {
  version: version2,
  sides: SIDES.slice(),
  types: DAMAGE_TYPES.slice(),
  Error: KabidDiceError,
  roll,
  rollAll,
  parse,
  average,
  min,
  max,
  find,
  scan,
  restore,
  configure,
  looks,
  wraps,
  die,
  skip,
  addVoice,
  sayAgain,
  hush,
  inspect,
  destroy
};
function scanWhenReady({ scan: target2, mode }) {
  let hasBegun = false;
  const begin = () => {
    if (hasBegun) return;
    hasBegun = true;
    scan(target2 || null, mode ? { mode } : {});
  };
  if (doc.readyState === "complete") {
    setTimeout(begin);
    return;
  }
  doc.addEventListener("DOMContentLoaded", begin, { once: true });
  root.addEventListener("load", begin, { once: true });
}
function startFromTag({ dataset }) {
  if (!dataset) return;
  const { colorBlind = dataset.colourBlind } = dataset;
  if (colorBlind !== void 0) configure({ colorBlind: colorBlind !== "false" });
  if (dataset.scan !== void 0) scanWhenReady(dataset);
}
if (doc && doc.currentScript) startFromTag(doc.currentScript);
var src_default = KabidDice;
return src_default;
});
