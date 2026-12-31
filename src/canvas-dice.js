// Draws one die on the plain canvas.

import { BLACK, cssColor, hexOf, mix } from './colors.js';
import { drawNumber2D } from './digits.js';
import { HALO, metalColor } from './looks.js';
import { meshOf } from './mesh.js';
import { TAU } from './util.js';
import { UP, add, dot, joinTurns, matrixOf, meanAlong, outlineOf, rotate, scale, unit } from './vectors.js';
import {
  FAR_INK_2D,
  LIGHT,
  OTHER_INK,
  PERSPECTIVE,
  TILT,
  creaseWidth,
  drawMark2D,
  eachCrease,
  grayOf,
  placeOnCanvas,
  pouredShare,
  readingOf,
  topOf
} from './view.js';

const NUMBER_CELL = 128; // numbers are drawn this large and then laid on their faces
const HALFWAY = unit(add(LIGHT, UP));

// The stroke through a die, as [line width, color], one over the other. It begins when the die is this gray.
const STRIKE_FROM = 0.25;
const STRIKE = [
  [0.132, [0.05, 0.06, 0.08]],
  [0.072, [1, 0.98, 0.94]]
];

/**
 * Starts a path through some points.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number[][]} points
 */
export function tracePath(ctx, points) {
  ctx.beginPath();
  points.forEach(([x, y], i) => {
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  });
}

// The colors of a die that is turning gray.
function grayTint(tint, gray) {
  const faded = color => {
    const light = 0.32 * color[0] + 0.54 * color[1] + 0.14 * color[2];
    return mix(color, [light * 0.84, light * 0.88, light * 0.93], gray);
  };
  return Object.assign({}, tint, {
    body: faded(tint.body),
    glow: faded(tint.glow),
    trim: tint.trim && faded(tint.trim)
  });
}

// Draws the shadow of a die on the table.
function drawShadow2D(ctx, die, tint, alpha, { radius, shadow, lift }) {
  const strength = alpha * die.ground * pouredShare(die);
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

// Draws a die of the color-blind set. `points` are those of its mesh on the canvas.
function drawColorBlind2D(ctx, die, points, alpha, { radius, x, y }) {
  const { tint, kind, turn } = die;
  const { text, room } = readingOf(die, radius);
  const ink = hexOf(tint.ink);
  const edge = Math.max(1.15, radius * 0.036);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineJoin = 'round';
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
  eachCrease(kind, matrixOf(joinTurns(TILT, turn)), radius, (x0, y0, x1, y1) => {
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
  });
  ctx.strokeStyle = hexOf(tint.line);
  ctx.lineWidth = creaseWidth(radius);
  ctx.stroke();
  if (tint.mark) {
    // The body color behind the mark covers the edges there.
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

// Draws the numbers on one side of a die, each laid on its face. `project` brings a point of the turned die
// to the canvas.
function drawNumbers2D(ctx, die, turn, faces, project, { isFarSide, alpha, rest }) {
  const { tint } = die;
  const step = 0.05;
  for (const { normal, labels } of faces) {
    const facing = rotate(turn, normal)[2];
    if (isFarSide ? facing > -0.1 : facing < 0.2) continue;
    for (const label of labels) {
      if (!label.text) continue;
      const placeOf = point => project(rotate(turn, point));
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
        // At rest every number but the one on top steps back.
        const isOther = rest && dot(rotate(die.turn, label.center), topOf(die)) < die.topLevel - 0.04;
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

// Paints a polygon on the far side, seen through the glass.
function paintFar2D(ctx, { body, glow, frost }, alpha) {
  ctx.fillStyle = cssColor(
    body.map((part, i) => part * part * 1.4 + part * 0.25 + glow[i] * 0.9),
    (0.36 + 0.2 * frost) * alpha
  );
  ctx.fill();
}

// Paints a polygon on the near side: glass, or metal where the look has some.
function paintNear2D(ctx, tint, { normal, isFlat }, radius, alpha) {
  const { body, glow, frost, trim } = tint;
  const light = Math.max(0, dot(normal, LIGHT));
  const mirror = 0.06 + 0.94 * Math.pow(1 - normal[2], 3);
  const shine = Math.pow(Math.max(0, dot(normal, HALFWAY)), 60);
  const glass = () =>
    cssColor(
      body.map(
        (part, i) =>
          (part * (0.38 + 0.5 * light) + glow[i] * 0.8) * (1 - mirror) + mirror * 0.75 + shine * 1.2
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
  ctx.lineJoin = 'round';
  ctx.stroke();
}

// Draws a glass die: the far side with its numbers, then the near side with its numbers.
function drawGlass2D(ctx, die, tint, mesh, turn, project, { alpha, rest, radius }) {
  const points = mesh.points.map(point => project(rotate(turn, point)));
  const polygons = mesh.polygons
    .map(({ ids, normal, flat }) => {
      const own = ids.map(id => points[id]);
      return { points: own, isFlat: flat, normal: rotate(turn, normal), depth: meanAlong(own, 2) };
    })
    .sort((a, b) => a.depth - b.depth);
  for (const isFarSide of [true, false]) {
    for (const polygon of polygons) {
      if (polygon.normal[2] > 0 === isFarSide) continue;
      tracePath(ctx, polygon.points);
      ctx.closePath();
      if (isFarSide) paintFar2D(ctx, tint, alpha);
      else paintNear2D(ctx, tint, polygon, radius, alpha);
    }
    drawNumbers2D(ctx, die, turn, mesh.faces, project, { isFarSide, alpha, rest: isFarSide ? 0 : rest });
  }
}

// Draws the stroke through a die that does not count, from the lower left to the upper right.
function drawStrike2D(ctx, gray, alpha, { radius, x, y }) {
  const reach = 0.7 * radius;
  const end = ((gray - STRIKE_FROM) / (1 - STRIKE_FROM)) * 2 - 1;
  ctx.lineCap = 'round';
  for (const [width, color] of STRIKE) {
    ctx.beginPath();
    ctx.moveTo(x - reach, y + reach);
    ctx.lineTo(x + reach * end, y - reach * end);
    ctx.lineWidth = width * radius;
    ctx.strokeStyle = cssColor(color, alpha);
    ctx.stroke();
  }
}

/**
 * Draws a die with its shadow.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} ratio pixels of the canvas for each pixel of the page
 * @param {{die: object, alpha: number, rest: number}} item rest goes from 0 to 1 once the die lies
 */
export function drawDie2D(ctx, ratio, { die, alpha, rest }) {
  const place = placeOnCanvas(die, ratio, 1);
  const { radius, x, y } = place;
  const gray = grayOf(die);
  const tint = gray && !die.tint.colorBlind ? grayTint(die.tint, gray) : die.tint;
  const mesh = meshOf(die.kind, 'coarse');
  const turn = joinTurns(TILT, die.turn);
  const project = point => {
    const k = PERSPECTIVE / (PERSPECTIVE - point[2]);
    return [x + point[0] * radius * k, y - point[1] * radius * k, point[2]];
  };
  drawShadow2D(ctx, die, tint, alpha, place);
  if (tint.colorBlind) {
    const points = mesh.points.map(point => project(rotate(turn, point)));
    drawColorBlind2D(ctx, die, points, alpha, place);
  } else drawGlass2D(ctx, die, tint, mesh, turn, project, { alpha, rest, radius });
  if (gray > STRIKE_FROM) drawStrike2D(ctx, gray, alpha, place);
}
