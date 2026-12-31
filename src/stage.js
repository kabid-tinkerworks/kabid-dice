// The stage: one canvas over the page, there only while large dice are.

import { doc, media, root, setStyles } from './browser.js';
import { table } from './table.js';
import { loseContext, startWebGL } from './webgl.js';

const RELEASE_AFTER = 4000; // milliseconds after the last die

const STAGE_STYLES = {
  'position': 'fixed',
  'inset': '0',
  'width': '100%',
  'height': '100%',
  'margin': '0',
  'border': '0',
  'pointer-events': 'none',
  'z-index': '2147483000'
};

/**
 * The open stage, or null. Only this module changes it.
 *   wanted    the option “renderer” it was opened with
 *   canvas    the canvas on the page
 *   renderer  as made by startWebGL(), or null for the plain canvas
 *   ctx       the context of the plain canvas, or null
 *   width, height, ratio  its size in pixels of the page, and how many pixels of the canvas make one of those
 *   isCoarse  set on a touch screen, which gets a picture a little less sharp
 *   isLost    set when the graphics card has dropped the drawing
 */
export let stage = null;

let releaseTimer = 0;
let onHide = () => {};

/**
 * Sets what is done when the reader goes to another tab or window.
 * @param {function()} callback
 */
export function whenPageHides(callback) {
  onHide = callback;
}

/**
 * Opens the stage, with WebGL when it is there and wanted.
 * @param {string} wanted the option “renderer”
 */
export function openStage(wanted) {
  keepStage();
  if (stage && (stage.wanted === wanted || table.dice.length)) return;
  closeStage();
  const isCoarse = media('(pointer: coarse)');
  stage = { wanted, isCoarse, canvas: null, renderer: null, ctx: null, width: 0, height: 0, ratio: 1 };
  mountCanvas();
  if (wanted !== '2d') {
    stage.renderer = startWebGL(stage.canvas, isCoarse);
    if (stage.renderer) stage.canvas.addEventListener('webglcontextlost', onContextLost);
    else mountCanvas(); // a canvas that failed as WebGL cannot be used for 2D
  }
  if (!stage.renderer) stage.ctx = stage.canvas.getContext('2d');
  root.addEventListener('resize', fitStage);
  doc.addEventListener('visibilitychange', onVisibility);
  fitStage();
}

// Puts a fresh canvas on the page. It never takes the pointer or the focus.
function mountCanvas() {
  if (stage.canvas) stage.canvas.remove();
  const canvas = doc.createElement('canvas');
  stage.canvas = canvas;
  canvas.className = 'kdice-stage';
  canvas.setAttribute('aria-hidden', 'true');
  setStyles(canvas, STAGE_STYLES);
  doc.body.appendChild(canvas);
}

// The graphics card dropped the drawing: go on with a plain canvas.
function onContextLost(event) {
  event.preventDefault();
  if (!stage) return;
  stage.renderer = null;
  mountCanvas();
  stage.ctx = stage.canvas.getContext('2d');
  stage.isLost = true;
  fitStage();
}

// Fits the canvas to the window and to the sharpness of the screen.
function fitStage() {
  if (!stage) return;
  const box = stage.canvas.getBoundingClientRect();
  stage.ratio = Math.min(root.devicePixelRatio || 1, stage.isCoarse ? 1.5 : 2);
  stage.width = box.width;
  stage.height = box.height;
  stage.canvas.width = Math.max(1, Math.round(box.width * stage.ratio));
  stage.canvas.height = Math.max(1, Math.round(box.height * stage.ratio));
}

// Nobody watches a hidden page.
function onVisibility() {
  if (doc.hidden) onHide();
}

/**
 * Removes the canvas and gives its memory back.
 */
export function closeStage() {
  keepStage();
  if (!stage) return;
  stage.canvas.removeEventListener('webglcontextlost', onContextLost);
  if (stage.renderer) loseContext(stage.renderer.gl);
  stage.canvas.remove();
  root.removeEventListener('resize', fitStage);
  doc.removeEventListener('visibilitychange', onVisibility);
  stage = null;
}

/**
 * Stops the timer that closes the stage.
 */
export const keepStage = () => clearTimeout(releaseTimer);

/**
 * Closes the stage in a few seconds, unless there are dice again.
 */
export function releaseStage() {
  keepStage();
  releaseTimer = setTimeout(() => {
    if (!table.dice.length) closeStage();
  }, RELEASE_AFTER);
}
