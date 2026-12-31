// The rolls in the text that roll by themselves: once, one after another, when they come into view.
//
// Nobody asked for that motion, so all of it together stays under five seconds. Rolls that do not fit in show
// their numbers at once. A new burst can start a second after the last one, for text that has come into view
// since.

import { finishNow, landDice } from './animation.js';
import { doc, root } from './browser.js';
import { report } from './page-code.js';
import { whenPageHides } from './stage.js';
import { table } from './table.js';

// All times are in milliseconds.
const BURST = 4800;
const BETWEEN_BURSTS = 1000;
const BEFORE_FIRST = 250;
const BETWEEN = 350;
const LOOK_AGAIN = 700;

const VISIBLE_SHARE = 0.6; // of a roll, before it rolls

let queue = [];
let queueTimer = 0;
let burstUntil = 0;
let burstTimer = 0;
let watcher = null;
let watched = new WeakMap(); // the rolls by their elements

// Rolls in the window, yet hidden by a style. Nothing reports when that ends, so these few are looked at now
// and then. They are out of the queue and hold up nobody.
const parked = new Set();
let parkTimer = 0;

/**
 * Are automatic rolls waiting or on their way?
 * @returns {boolean}
 */
export const isAutoBusy = () =>
  queueTimer !== 0 || queue.length > 0 || table.dice.some(({ isAuto }) => isAuto);

/**
 * May a roll that starts by itself still move? Asking takes up the time.
 * @param {number} duration in milliseconds
 * @returns {boolean}
 */
export function mayMove(duration) {
  const now = Date.now();
  if (duration > BURST) return false;
  if (now > burstUntil + BETWEEN_BURSTS) {
    burstUntil = now + BURST;
    clearTimeout(burstTimer);
    burstTimer = setTimeout(() => landDice(({ isAuto }) => isAuto), BURST);
  }
  return now + duration <= burstUntil;
}

/**
 * Takes a roll out of the queue.
 * @param {object} roll
 */
export function unqueue(roll) {
  queue = queue.filter(other => other !== roll);
  parked.delete(roll);
}

/**
 * Rolls something by itself when it comes into view.
 * @param {object} roll
 * @param {Element} roll.element
 * @param {function(): boolean} roll.isWaiting whether it is still to roll by itself
 * @param {function(): boolean} roll.isSeen whether it is on screen
 * @param {function(boolean): boolean} roll.rollItself rolls, at once and without motion if it is told so, and
 *   says whether dice started to move
 */
export function watch(roll) {
  if (!root.IntersectionObserver) {
    queue.push(roll);
    runQueue();
    return;
  }
  watched.set(roll.element, roll);
  watcher = watcher || new root.IntersectionObserver(onSight, { threshold: VISIBLE_SHARE });
  watcher.observe(roll.element);
}

// Some rolls came into view or went out of it.
function onSight(entries) {
  for (const { target, isIntersecting } of entries) {
    const roll = watched.get(target);
    if (!roll) continue;
    unqueue(roll);
    if (isIntersecting) queue.push(roll);
  }
  runQueue();
}

/**
 * A roll is not to roll by itself any more.
 * @param {object} roll
 */
export function unwatch(roll) {
  unqueue(roll);
  watched.delete(roll.element);
  if (watcher) watcher.unobserve(roll.element);
}

/**
 * Looks again later at a roll that a style of the page hides.
 * @param {object} roll
 */
export function park(roll) {
  parked.add(roll);
  if (!parkTimer) parkTimer = setTimeout(lookAtParked, LOOK_AGAIN);
}

// Puts the parked rolls back into the queue that can be seen now.
function lookAtParked() {
  for (const roll of parked) {
    if (!roll.isWaiting()) parked.delete(roll);
    else if (roll.isSeen()) {
      parked.delete(roll);
      queue.push(roll);
    }
  }
  parkTimer = parked.size ? setTimeout(lookAtParked, LOOK_AGAIN) : 0;
  runQueue();
}

// Rolls one of the queue. Says whether anything moved.
function rollNext(roll, isQuick) {
  try {
    return roll.rollItself(isQuick);
  } catch (error) {
    report(error);
    return false;
  }
}

// Works through the queue, one roll after another. Those that show their numbers at once hold up nobody.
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

/**
 * Lands all moving dice now. Their results count.
 */
export function skip() {
  if (!doc) return;
  burstUntil = Date.now();
  const waiting = queue;
  queue = [];
  for (const roll of waiting) rollNext(roll, true);
  finishNow();
}

whenPageHides(skip);

/**
 * Forgets all rolls and stops every timer.
 */
export function stopQueue() {
  for (const timer of [parkTimer, queueTimer, burstTimer]) clearTimeout(timer);
  if (watcher) watcher.disconnect();
  watcher = null;
  watched = new WeakMap();
  queue = [];
  parked.clear();
  queueTimer = 0;
  parkTimer = 0;
  burstUntil = 0;
}
