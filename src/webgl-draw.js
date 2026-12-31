// Draws one frame with WebGL: the book and the rock, then the glass from back to front.

import { stage } from './stage.js';
import { table } from './table.js';
import { vaseNow } from './vase.js';
import { isInVase } from './view.js';
import { drawDieGL } from './webgl-dice.js';
import { drawObstaclesGL, drawVaseGL } from './webgl-items.js';

/**
 * Draws a frame.
 * @param {{die: object, alpha: number, rest: number}[]} items the dice from back to front
 */
export function drawFrameGL(items) {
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
  const drawDice = dice => dice.forEach(item => drawDieGL(renderer, frame, item));
  if (!vases.length) {
    drawDice(items);
    return;
  }
  // The dice in a vase are drawn between its far side and its near side.
  drawDice(items.filter(({ die }) => !isInVase(die)));
  for (const vase of vases) drawVaseGL(renderer, frame, vase, true);
  drawDice(items.filter(({ die }) => isInVase(die)));
  for (const vase of vases) drawVaseGL(renderer, frame, vase, false);
}
