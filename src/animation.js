// The frames of a throw: the clock, every die, the sounds and the picture.

import { root } from './browser.js';
import { drawFrame2D } from './canvas-draw.js';
import { FADE, groundUnder } from './obstacles.js';
import { dropPostponed, runPostponed } from './page-code.js';
import { pathAt } from './paths.js';
import { traitsOf } from './solids.js';
import { playClick } from './sound.js';
import { closeStage, releaseStage, stage } from './stage.js';
import { clearTable, table } from './table.js';
import { clamp, smooth } from './util.js';
import { turnBetween } from './vectors.js';
import { VASE_GONE } from './vase.js';
import { topOf } from './view.js';
import { drawFrameGL } from './webgl-draw.js';

/** How long a die flies to its place in the text, in milliseconds. */
export const FLIGHT = 380;

const LONGEST_GAP = 2; // seconds that the clock goes on at most from one frame to the next
const DIM_TIME = 350; // while the numbers that are not on top step back

let isRunning = false;
let lastFrame = null;
let rushes = 0; // how many calls of land() are under way

/**
 * Are dice being landed at once just now?
 * @returns {boolean}
 */
export const isRushing = () => rushes > 0;

/**
 * Moves a die along its path to the present moment.
 * @param {object} die
 */
export function followPath(die) {
  const { place, turn } = pathAt(die.path, table.clock);
  die.x = place[0];
  die.y = -place[1];
  die.height = place[2] - die.sits;
  die.turn = turn;
  die.below = die.height > 0 ? groundUnder(die.x, -die.y, place[2]) : 0;
  die.isStill = table.clock >= die.rest;
}

/**
 * Moves all dice along that do not fly to the text yet.
 */
export function followPaths() {
  for (const die of table.dice) if (!die.isFlying) followPath(die);
}

// Tells whoever waits that the die has its number, once.
function tellLanded(die) {
  if (die.hasLanded) return;
  die.hasLanded = true;
  die.onLand();
}

// Moves a die on its way to its small die in the text. `time` is how long it has flown.
function flyToSlot(die, time) {
  if (!die.isFlying) {
    const { x, y, height, radius, turn } = die;
    die.takeoff = { x, y, height, radius };
    die.up = topOf(die);
    die.pose = turn;
    die.isFlying = true;
  }
  const { takeoff } = die;
  const t = Math.min(1, time / FLIGHT);
  const share = smooth(t);
  const box = die.slot.getBoundingClientRect();
  const radius = (box.width / 2 / traitsOf(die.kind).scale) * 0.96;
  die.x = takeoff.x + (box.left + box.width / 2 - takeoff.x) * share;
  die.y = takeoff.y + (box.top + box.height / 2 - takeoff.y) * share;
  die.radius = takeoff.radius + (radius - takeoff.radius) * share;
  die.height = takeoff.height * (1 - share);
  die.below *= 1 - share;
  die.turn = turnBetween(die.pose, die.flatPose, share);
  die.ground = 1 - share;
  if (t > 0.85) tellLanded(die);
  if (t >= 1) die.isOver = true;
}

// What a die does once it rests: it flies into its small die in the text, or fades where it lies.
function leaveTable(die) {
  const resting = table.clock - die.rest;
  if (resting < 0) return;
  if (!die.slot) {
    tellLanded(die);
    if (resting >= die.hold + (die.isSudden ? 0 : FADE)) die.isOver = true;
    return;
  }
  if (resting < die.hold) return;
  if (!die.slot.isConnected) {
    die.isOver = true;
    die.onRemoved();
    return;
  }
  flyToSlot(die, resting - die.hold);
}

// Plays the clicks whose time has come. Those of a long gap between two frames are left out.
function playSounds() {
  const { sounds, clock } = table;
  while (sounds.length && sounds[0].time <= clock) {
    const { time, strength, size } = sounds.shift();
    if (clock - time < 120) playClick(strength, size);
  }
}

/**
 * Starts the frames if they are not running.
 */
export function startFrames() {
  if (isRunning) return;
  isRunning = true;
  lastFrame = null;
  root.requestAnimationFrame(runFrame);
}

// Ends them.
function stopFrames() {
  isRunning = false;
  lastFrame = null;
}

// One frame.
function runFrame(now) {
  if (!stage || !table.dice.length) {
    stopFrames();
    return;
  }
  const seconds = lastFrame === null ? 1 / 60 : clamp((now - lastFrame) / 1000, 0, LONGEST_GAP);
  lastFrame = now;
  table.clock += seconds * table.pace * 1000;
  followPaths();
  playSounds();
  for (const die of table.dice.slice()) if (!die.isOver) leaveTable(die);
  table.dice = table.dice.filter(die => !die.isOver);
  table.vases = table.vases.filter(
    ({ start, batch }) => table.clock < start + VASE_GONE + 300 && table.dice.some(die => die.batch === batch)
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

// How clearly a die shows at this moment.
function alphaOf(die) {
  const resting = table.clock - die.rest;
  let alpha = Math.min(1, 0.2 + (table.clock - die.start) / 90);
  if (resting > 0 && !die.slot && !die.isSudden) alpha *= 1 - clamp((resting - die.hold) / FADE, 0, 1);
  if (resting > 0 && die.isDropped && !die.tint.colorBlind) alpha *= Math.max(0.78, 1 - resting / 1500);
  if (die.isFlying) {
    alpha *= 1 - clamp((resting - die.hold - FLIGHT * 0.85) / (FLIGHT * 0.15), 0, 1) * 0.9;
  }
  return alpha;
}

/**
 * Draws everything as it is at this moment, from back to front.
 */
export function paintFrame() {
  if (!stage) return;
  const items = table.dice
    .map(die => ({
      die,
      alpha: alphaOf(die),
      rest: clamp((table.clock - die.rest) / DIM_TIME, 0, 1)
    }))
    .sort((a, b) => a.die.y + 2 * a.die.height - b.die.y - 2 * b.die.height);
  try {
    if (stage.renderer) drawFrameGL(items);
    else if (stage.ctx) drawFrame2D(items);
  } catch (error) {
    giveUp();
  }
}

// Drawing failed: show the numbers and do without the canvas.
function giveUp() {
  const { dice } = table;
  table.dice = [];
  clearTable();
  closeStage();
  for (const die of dice) {
    die.isOver = true;
    tellLanded(die);
  }
}

// Leaves an empty table behind when the last dice were taken away.
function clearIfEmpty() {
  if (table.dice.length || !stage) return;
  clearTable();
  paintFrame();
  releaseStage();
}

/**
 * Lands dice at once. They show their numbers and go.
 * @param {function(object): boolean} [isWanted] all of them when left out
 */
export function landDice(isWanted = () => true) {
  const wanted = table.dice.filter(isWanted);
  if (!wanted.length) return; // the timer that closes the stage runs on
  table.dice = table.dice.filter(die => !wanted.includes(die));
  rushes += 1;
  try {
    for (const die of wanted) {
      die.isOver = true;
      tellLanded(die);
    }
  } finally {
    rushes -= 1;
  }
  clearIfEmpty();
}

/**
 * Lands dice at once, together with everything that was postponed for them.
 * @param {function({owner: object, isAuto: boolean}): boolean} [isWanted] all of them when left out
 */
export function finishNow(isWanted = () => true) {
  runPostponed(isWanted);
  landDice(isWanted);
}

/**
 * Takes the dice of a roll off the table without a word to anyone.
 * @param {object} owner
 */
export function dropDice(owner) {
  dropPostponed(owner);
  const own = table.dice.filter(die => die.owner === owner);
  if (!own.length) return;
  for (const die of own) {
    die.isOver = true;
    die.hasLanded = true;
  }
  table.dice = table.dice.filter(die => die.owner !== owner);
  clearIfEmpty();
}
