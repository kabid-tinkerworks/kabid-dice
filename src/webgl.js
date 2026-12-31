// Starts WebGL: the programs, the pictures and the buffers that every frame needs.
//
// Glass is drawn die by die without a depth buffer: shadow, far walls, far numbers, near walls, near numbers.

import { HALO, LIT } from './looks.js';
import BODY from './shaders/body.frag.glsl';
import COLOR_BLIND from './shaders/color-blind.frag.glsl';
import DECAL from './shaders/decal.frag.glsl';
import FADE from './shaders/fade.glsl';
import GLASS from './shaders/glass.glsl';
import GRAIN from './shaders/grain.glsl';
import LACE from './shaders/lace.frag.glsl';
import OBSTACLE from './shaders/obstacle.frag.glsl';
import OBSTACLE_POINT from './shaders/obstacle.vert.glsl';
import QUAD_POINT from './shaders/quad.vert.glsl';
import ROOM from './shaders/room.glsl';
import SHADOW from './shaders/shadow.frag.glsl';
import SOLID_POINT from './shaders/solid.vert.glsl';
import STRIKE from './shaders/strike.frag.glsl';
import VASE from './shaders/vase.frag.glsl';
import { FAR_INK, LIGHT, OTHER_INK } from './view.js';
import { drawLacePicture, drawNumbersPicture } from './webgl-pictures.js';
import { Program, createMesh, createTexture } from './webgl-program.js';

// The constants the shaders share with the rest of the kit.
const CONSTANTS = [
  ['KEY', `vec3(${LIGHT.map(x => x.toFixed(4)).join(', ')})`],
  ['HALO', HALO.toFixed(2)],
  ['LIT', LIT.toFixed(2)],
  ['LIGHT_SHARE', (1 - LIT).toFixed(2)],
  ['FAR_INK', FAR_INK.toFixed(2)],
  ['OTHER_INK', OTHER_INK.toFixed(2)]
]
  .map(([name, value]) => `#define ${name} ${value}\n`)
  .join('');

const MEDIUM = 'precision mediump float;\n';
const DECAL_POINT = '#define DECAL\n' + SOLID_POINT;

/**
 * Gives the memory of a context back.
 * @param {WebGLRenderingContext} gl
 */
export function loseContext(gl) {
  const extension = gl.getExtension('WEBGL_lose_context');
  if (extension) extension.loseContext();
}

// Asks for a context, or gives null.
function contextOf(canvas, isCoarse) {
  try {
    return canvas.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: !isCoarse,
      depth: true,
      stencil: false,
      powerPreference: 'low-power'
    });
  } catch (error) {
    return null;
  }
}

// Joins the parts of a shader for a part of a die or of the vase.
const partOfGlass = (...parts) => [CONSTANTS, GLASS, ...parts].join('\n');

// Compiles the programs. The one for the color-blind set waits until it is needed.
const createPrograms = gl => ({
  body: new Program(gl, SOLID_POINT, partOfGlass(GRAIN, ROOM, BODY, FADE)),
  decal: new Program(gl, DECAL_POINT, partOfGlass(DECAL, FADE)),
  lace: new Program(gl, DECAL_POINT, partOfGlass(GRAIN, ROOM, LACE, FADE)),
  vase: new Program(gl, SOLID_POINT, partOfGlass(VASE)),
  shadow: new Program(gl, QUAD_POINT, SHADOW),
  strike: new Program(gl, QUAD_POINT, STRIKE),
  obstacle: new Program(gl, OBSTACLE_POINT, [CONSTANTS, MEDIUM, GRAIN, OBSTACLE].join('\n')),
  colorBlind: null
});

// Makes the texture with the numbers, as sharp as can be on faces seen from the side.
function createNumbersTexture(gl) {
  const texture = createTexture(gl, drawNumbersPicture());
  const extension = gl.getExtension('EXT_texture_filter_anisotropic');
  if (!extension) return texture;
  const most = gl.getParameter(extension.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 1;
  gl.texParameterf(gl.TEXTURE_2D, extension.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, most));
  return texture;
}

// Makes the texture with the ornament. It does not repeat.
function createLaceTexture(gl) {
  const texture = createTexture(gl, drawLacePicture());
  for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) {
    gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
  }
  return texture;
}

/**
 * Sets up WebGL on a canvas.
 * @param {HTMLCanvasElement} canvas
 * @param {boolean} isCoarse whether to do without smooth edges
 * @returns {object|null} the renderer, or null when anything about it fails
 */
export function startWebGL(canvas, isCoarse) {
  const gl = contextOf(canvas, isCoarse);
  if (!gl) return null;
  try {
    const renderer = {
      gl,
      programs: createPrograms(gl),
      numbers: createNumbersTexture(gl),
      lace: createLaceTexture(gl),
      quad: createMesh(gl, [['aCorner', 2]], [-1, -1, 1, -1, -1, 1, 1, 1]),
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

/**
 * The program for dice of the color-blind set, compiled at first use.
 * @param {object} renderer
 * @returns {Program}
 */
export function colorBlindProgram({ gl, programs }) {
  if (!programs.colorBlind) programs.colorBlind = new Program(gl, SOLID_POINT, COLOR_BLIND);
  return programs.colorBlind;
}
