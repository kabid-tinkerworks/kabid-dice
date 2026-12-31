// Draws one die with WebGL.

import { LOOKS, looksVersion } from './looks.js';
import { bulkOf, solidOf } from './solids.js';
import { joinTurns, matrixOf, rotate } from './vectors.js';
import {
  DEPTH,
  PERSPECTIVE,
  TILT,
  creaseWidth,
  eachCrease,
  grayOf,
  placeOnCanvas,
  pouredShare,
  readingOf,
  topOf,
  viewDepth
} from './view.js';
import { colorBlindProgram } from './webgl.js';
import { diceMeshOf } from './webgl-dice-mesh.js';
import { cellOfMark, cellOfText } from './webgl-pictures.js';
import { createTexture } from './webgl-program.js';
import { wrapPicture } from './wraps.js';

const NO_TILT = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const NO_TRIM = [0, 0, 0, 0];

// The stroke through a die begins when it is this gray.
const STRIKE_FROM = 0.25;

// Makes a texture the one a program reads as this uniform.
function bindTexture(gl, program, name, texture, unit) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  program.set({ [name]: unit });
}

/**
 * Draws a flat square: a shadow, or the stroke through a die.
 * @param {object} renderer
 * @param {object} program
 * @param {object} uniforms
 */
export function drawQuadGL({ gl, quad }, program, uniforms) {
  program.use(uniforms);
  gl.disable(gl.CULL_FACE);
  program.draw(quad, gl.TRIANGLE_STRIP);
  gl.enable(gl.CULL_FACE);
}

// The texture of a wrap, or null while its picture is on its way. New looks make the old textures useless.
function wrapTexture({ gl, wraps }, name) {
  const picture = wrapPicture(name, LOOKS[name]);
  if (wraps.version !== looksVersion()) {
    for (const texture of Object.values(wraps.textures)) gl.deleteTexture(texture);
    wraps.textures = {};
    wraps.version = looksVersion();
  }
  if (!picture) return null;
  if (!wraps.textures[name]) {
    gl.activeTexture(gl.TEXTURE1);
    wraps.textures[name] = createTexture(gl, picture.canvas);
  }
  return { texture: wraps.textures[name], scale: picture.scale };
}

// Draws the shadow of a die on the table.
function drawShadowGL(renderer, frame, die, alpha, { radius, shadow, lift }) {
  const { tint } = die;
  const light = tint.colorBlind
    ? [0, 0, 0]
    : tint.body.map((part, i) => Math.min(1, part + tint.glow[i]) * (1 - grayOf(die)));
  drawQuadGL(renderer, renderer.programs.shadow, {
    uView: frame.view,
    uCenter: [shadow.x, shadow.y],
    uLevel: -viewDepth(-die.y - die.radius * 0.8, die.below + die.radius * 0.1) / DEPTH,
    uSize: [shadow.radius, radius * (0.36 - 0.1 * lift)],
    uBody: light,
    uAlpha: alpha * (1 - 0.55 * lift) * die.ground * pouredShare(die),
    uLift: lift
  });
}

// How deep a die is in the picture. `height` is that of its middle above its lowest point.
const depthOf = (die, height, ratio) => [
  viewDepth(-die.y, die.height + (die.sits || height)) * ratio,
  1 / (DEPTH * ratio)
];

// Draws the edges between the faces of a die of the color-blind set. WebGL guarantees only hairlines, so each
// is a strip of two triangles.
function drawCreasesGL(renderer, program, die, matrix, radius) {
  const { gl } = renderer;
  const points = [];
  const half = creaseWidth(radius) / 2;
  eachCrease(die.kind, matrix, radius, (x0, y0, x1, y1) => {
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
  program.set({ uTurn: NO_TILT, uRadius: 1, uIsLine: 1, uBase: die.tint.line });
  gl.disable(gl.CULL_FACE);
  program.draw({
    points: renderer.lines,
    count: points.length / 2,
    stride: 2,
    fields: [['aPosition', 2, 0]]
  });
  gl.enable(gl.CULL_FACE);
}

// Draws a die of the color-blind set: the rim, the edge and the body one over the other, then the edges of
// its faces.
function drawColorBlindGL(renderer, frame, die, alpha, { radius, x, y }) {
  const { gl } = renderer;
  const program = colorBlindProgram(renderer);
  const { tint } = die;
  const { text, room } = readingOf(die, radius);
  const { body } = diceMeshOf(renderer, die.kind);
  const matrix = matrixOf(joinTurns(TILT, die.turn));
  gl.cullFace(gl.BACK);
  program.use({
    uTurn: matrix,
    uCenter: [x, y],
    uView: frame.view,
    uPerspective: PERSPECTIVE,
    uDepth: depthOf(die, room / frame.ratio, frame.ratio),
    uPlace: [x, gl.drawingBufferHeight - y, room, alpha],
    uIsLine: 0,
    uCells: [cellOfText(text), cellOfMark(tint)]
  });
  bindTexture(gl, program, 'uPictures', renderer.numbers, 0);
  const edge = Math.max(1.4, radius * 0.045);
  for (const [size, base, ink] of [
    [radius + 2 * edge, tint.rim, tint.rim],
    [radius + edge, tint.ink, tint.ink],
    [radius, tint.body, tint.ink]
  ]) {
    program.set({ uRadius: size, uBase: base, uInk: ink });
    program.draw(body);
  }
  drawCreasesGL(renderer, program, die, matrix, radius);
}

// Draws the glass of a die, or the metal and the wrap on it.
function drawBodyGL(renderer, die, common, mesh, radius) {
  const { tint } = die;
  const { gl, programs, numbers } = renderer;
  const wrap = wrapTexture(renderer, tint.name);
  programs.body.use(common);
  programs.body.set({
    uGlow: tint.glow,
    uFrost: tint.frost,
    uWrapScale: wrap ? wrap.scale : 0,
    uTrim: tint.trim ? [...tint.trim, tint.trimWidth] : NO_TRIM,
    uPixel: 0.8 / (radius * mesh.inner),
    uFacets: tint.facets
  });
  // Without a wrap any texture will do. It is not read.
  bindTexture(gl, programs.body, 'uWrap', wrap ? wrap.texture : numbers, 1);
  programs.body.draw(mesh.body);
}

// Draws the ornaments.
function drawLaceGL({ gl, programs, lace }, die, common, mesh) {
  programs.lace.use(common);
  programs.lace.set({ uInk: die.tint.trim });
  bindTexture(gl, programs.lace, 'uPictures', lace, 0);
  programs.lace.draw(mesh.lace);
}

// Draws the numbers.
function drawLabelsGL({ gl, programs, numbers }, die, common, mesh, rest) {
  programs.decal.use(common);
  programs.decal.set({
    uInk: die.tint.ink,
    uHalo: die.tint.halo,
    uUp: rotate(TILT, topOf(die)),
    uTopLevel: die.topLevel,
    uRest: rest
  });
  bindTexture(gl, programs.decal, 'uPictures', numbers, 0);
  programs.decal.draw(mesh.decal);
}

// Draws a glass die: first the far side with everything on it, then the near side.
function drawGlassGL(renderer, frame, die, alpha, rest, { radius, x, y }) {
  const { gl } = renderer;
  const { tint, kind } = die;
  const mesh = diceMeshOf(renderer, kind);
  const common = {
    uGray: grayOf(die),
    uTurn: matrixOf(joinTurns(TILT, die.turn)),
    uCenter: [x, y],
    uRadius: radius,
    uView: frame.view,
    uPerspective: PERSPECTIVE,
    uBody: tint.body,
    uAlpha: alpha,
    uDepth: depthOf(die, solidOf(kind).innerRadius * die.radius * bulkOf(kind), frame.ratio)
  };
  for (const uBack of [1, 0]) {
    gl.cullFace(uBack ? gl.FRONT : gl.BACK);
    common.uBack = uBack;
    drawBodyGL(renderer, die, common, mesh, radius);
    if (tint.filigree) drawLaceGL(renderer, die, common, mesh);
    drawLabelsGL(renderer, die, common, mesh, rest);
  }
}

/**
 * Draws a die with its shadow.
 * @param {object} renderer
 * @param {{view: number[], ratio: number}} frame the size of the canvas, and its pixels for each pixel of the
 *   page
 * @param {{die: object, alpha: number, rest: number}} item rest goes from 0 to 1 once the die lies
 */
export function drawDieGL(renderer, frame, { die, alpha, rest }) {
  const place = placeOnCanvas(die, frame.ratio, pouredShare(die));
  drawShadowGL(renderer, frame, die, alpha, place);
  if (die.tint.colorBlind) drawColorBlindGL(renderer, frame, die, alpha, place);
  else drawGlassGL(renderer, frame, die, alpha, rest, place);
  const gray = grayOf(die);
  if (gray <= STRIKE_FROM) return;
  drawQuadGL(renderer, renderer.programs.strike, {
    uView: frame.view,
    uCenter: [place.x, place.y],
    uSize: [place.radius, -place.radius],
    uLevel: -1,
    uPixel: 0.8 / place.radius,
    uGrow: (gray - STRIKE_FROM) / (1 - STRIKE_FROM),
    uAlpha: alpha
  });
}
