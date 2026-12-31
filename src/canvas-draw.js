// Draws one frame on the plain canvas, for browsers without WebGL and after the graphics card has dropped the
// drawing.

import { drawDie2D, tracePath } from './canvas-dice.js';
import { cssColor } from './colors.js';
import { GILT, VASE_GLASS } from './data/table-items.js';
import { MATERIALS, obstacleMesh } from './obstacle-mesh.js';
import { obstaclesNow } from './obstacles.js';
import { stage } from './stage.js';
import { table } from './table.js';
import { sumBy } from './util.js';
import { dot, joinTurns, rotate } from './vectors.js';
import { vaseMesh, vaseNow } from './vase.js';
import { LIGHT, TILT, isInVase } from './view.js';

// Is there a gold band around the vase at this height?
const isGilt = z => z > 2.5 || z < 0.1 || Math.abs(z - 2.12) < 0.07;

// Draws one side of a vase.
function drawVase2D(ctx, ratio, vase, isFarSide) {
  const { points, quads } = vaseMesh();
  const turn = joinTurns(TILT, vase.turn);
  const places = points.map(({ place }) => {
    const [x, y] = rotate(turn, place);
    return [(vase.x + x * vase.radius) * ratio, (vase.y - y * vase.radius) * ratio];
  });
  for (const ids of quads) {
    const first = points[ids[0]];
    const normal = rotate(turn, first.normal);
    if (normal[2] > 0 === isFarSide) continue;
    const hasGold = isGilt(first.place[2]);
    const light = 0.55 + 0.7 * Math.max(0, dot(normal, LIGHT));
    const strength = hasGold ? 0.9 : 0.24 + 0.4 * Math.pow(1 - Math.abs(normal[2]), 2);
    tracePath(
      ctx,
      ids.map(id => places[id])
    );
    ctx.fillStyle = cssColor(
      (hasGold ? GILT : VASE_GLASS).map(part => part * light + 0.12),
      vase.alpha * strength
    );
    ctx.fill();
  }
}

// Draws the book or the rock. Without a depth buffer its triangles go from back to front, gold always over
// the rest.
function drawObstacle2D(ctx, ratio, { obstacle, alpha, x, y, turn, floor }) {
  obstacleMesh(obstacle.kind)
    .map(({ points, normal, color, material }) => {
      const places = points.map(point => rotate(turn, [point[0], point[1], Math.max(point[2], floor)]));
      const depth = sumBy(places, place => place[2]) + (material === MATERIALS.gold ? 1 : 0);
      return { places, normal: rotate(turn, normal), color, depth };
    })
    .filter(({ normal }) => normal[2] > 0)
    .sort((a, b) => a.depth - b.depth)
    .forEach(({ places, normal, color }) => {
      const light = 0.45 + 0.75 * Math.max(0, dot(normal, LIGHT));
      const shade = cssColor(
        color.map(part => part * light),
        alpha
      );
      tracePath(
        ctx,
        places.map(place => [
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

/**
 * Draws a frame.
 * @param {{die: object, alpha: number, rest: number}[]} items the dice
 */
export function drawFrame2D(items) {
  const { ctx, canvas, ratio } = stage;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const vases = table.vases.map(vaseNow);
  const drawDice = item => () => drawDie2D(ctx, ratio, item);
  // The book lies under everything, and the rock stands among the dice.
  const obstacles = (table.obstacles ? obstaclesNow() : []).map(item => ({
    draw: () => drawObstacle2D(ctx, ratio, item),
    depth: item.obstacle.kind === 'book' ? -Infinity : -item.obstacle.y
  }));
  const outside = items
    .filter(({ die }) => !isInVase(die))
    .map(item => ({ draw: drawDice(item), depth: item.die.y }));
  for (const { draw } of obstacles.concat(outside).sort((a, b) => a.depth - b.depth)) draw();
  // The dice in a vase are drawn between its far side and its near side.
  for (const vase of vases) drawVase2D(ctx, ratio, vase, true);
  for (const item of items) if (isInVase(item.die)) drawDie2D(ctx, ratio, item);
  for (const vase of vases) drawVase2D(ctx, ratio, vase, false);
}
