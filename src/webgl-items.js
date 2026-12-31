// Draws the vase, the book and the rock with WebGL.

import { VASE_GLASS } from './data/table-items.js';
import { obstacleMesh } from './obstacle-mesh.js';
import { obstaclesNow } from './obstacles.js';
import { add, joinTurns, matrixOf, rotate } from './vectors.js';
import { vaseMesh } from './vase.js';
import { DEPTH, TILT, viewDepth } from './view.js';
import { drawQuadGL } from './webgl-dice.js';
import { createMesh } from './webgl-program.js';

// The vase is seen from so far away that it does not grow toward the eye.
const FAR_PERSPECTIVE = 60;

// The soft shadow of the book and the rock is their shape, flat and dark, four times and a little larger each
// time.
const SHADOW_SIZES = [1.02, 1.07, 1.13, 1.2];

// Puts the vase on the graphics card, once.
function vaseBuffers(renderer) {
  if (!renderer.vase) {
    const { points, quads } = vaseMesh();
    renderer.vase = createMesh(
      renderer.gl,
      [
        ['aPosition', 3],
        ['aNormal', 3]
      ],
      points.flatMap(({ place, normal }) => [...place, ...normal]),
      quads.flatMap(([a, b, c, d]) => [a, b, c, a, c, d])
    );
  }
  return renderer.vase;
}

// Draws the shadow of a vase.
function drawVaseShadowGL(renderer, frame, { place, turn, radius, alpha }) {
  const { view, ratio } = frame;
  const size = radius * ratio;
  const middle = add(place, rotate(turn, [0, 0, 1.1 * radius]));
  drawQuadGL(renderer, renderer.programs.shadow, {
    uView: view,
    uCenter: [middle[0] * ratio + size * 0.35, (-middle[1] + middle[2] * 0.25) * ratio + size * 0.3],
    uSize: [size * 1.5, size],
    uBody: VASE_GLASS,
    uAlpha: alpha * 0.8,
    uLift: 0.6,
    uLevel: -viewDepth(middle[1], 0) / DEPTH
  });
}

/**
 * Draws one side of a vase. Its far side goes behind the dice in it and its near side over them.
 * @param {object} renderer
 * @param {{view: number[], ratio: number}} frame
 * @param {object} vase as vaseNow() gives it
 * @param {boolean} isFarSide
 */
export function drawVaseGL(renderer, frame, vase, isFarSide) {
  const { gl, programs } = renderer;
  const { view, ratio } = frame;
  const { place, turn, radius, x, y, alpha } = vase;
  if (isFarSide) drawVaseShadowGL(renderer, frame, vase);
  gl.cullFace(isFarSide ? gl.FRONT : gl.BACK);
  programs.vase.use({
    uTurn: matrixOf(joinTurns(TILT, turn)),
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

// Puts the book or the rock on the graphics card, once.
function obstacleBuffers({ gl, obstacles }, kind) {
  if (!obstacles[kind]) {
    obstacles[kind] = createMesh(
      gl,
      [
        ['aPosition', 3],
        ['aNormal', 3],
        ['aColor', 3],
        ['aMaterial', 1]
      ],
      obstacleMesh(kind).flatMap(({ points, normal, color, material }) =>
        points.flatMap(point => [...point, ...normal, ...color, material])
      )
    );
  }
  return obstacles[kind];
}

// The matrix of a rotation that also presses everything flat on the table.
const flattened = matrix => matrix.slice(0, 6).concat(0, 0, 0);

// Draws one copy of the shadow of the book or the rock. `size` is how much larger it is.
function drawObstacleShadowGL(renderer, frame, { obstacle, alpha, x, turn, floor }, size) {
  const { ratio } = frame;
  const { y, unitSize, kind } = obstacle;
  const { obstacle: program } = renderer.programs;
  program.set({
    uTurn: flattened(matrixOf(turn)),
    uRadius: unitSize * ratio * size,
    uShadow: 1,
    uAlpha: alpha * 0.09,
    uFloor: floor,
    uCenter: [(x + 0.16 * unitSize) * ratio, (-y + 0.5 * unitSize) * ratio],
    uDepth: [viewDepth(y, 0) * ratio, 1 / (DEPTH * ratio)]
  });
  program.draw(obstacleBuffers(renderer, kind));
}

// Draws the book or the rock itself.
function drawObstacleGL(renderer, frame, { obstacle, alpha, x, y, turn, floor }) {
  const { ratio } = frame;
  const { unitSize, kind } = obstacle;
  const { obstacle: program } = renderer.programs;
  program.set({
    uTurn: matrixOf(turn),
    uRadius: unitSize * ratio,
    uShadow: 0,
    uAlpha: alpha,
    uFloor: floor,
    uCenter: [x * ratio, y * ratio],
    uDepth: [viewDepth(obstacle.y, obstacle.z) * ratio, 1 / (DEPTH * ratio)]
  });
  program.draw(obstacleBuffers(renderer, kind));
}

/**
 * Draws the book and the rock with their shadows. They go into the depth buffer, so that they can hide dice.
 * @param {object} renderer
 * @param {{view: number[], ratio: number}} frame
 */
export function drawObstaclesGL(renderer, frame) {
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
  gl.depthMask(false); // dice do not hide each other
}
