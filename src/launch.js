// Starts a throw: decides what moves, how large and where, and sees to it that every number arrives.

import {
  FLIGHT,
  followPath,
  followPaths,
  isRushing,
  landDice,
  paintFrame,
  startFrames
} from './animation.js';
import { doc, media } from './browser.js';
import { MAX_ANIMATED } from './data/limits.js';
import { layOut } from './obstacles.js';
import { isInPageCode, postpone } from './page-code.js';
import { neighborsOf } from './simulate.js';
import { solidsFor } from './solids.js';
import { closeStage, keepStage, openStage, releaseStage, stage } from './stage.js';
import { table } from './table.js';
import { LONGEST, makeDie, throwDice } from './throw.js';
import { clamp } from './util.js';

const HOLD = 1400; // how long dice lie, in milliseconds
const HOLD_IN_TEXT = 380;

// Dice wait this long when other dice are still to come. It stands for “until the last of them rest”.
const WAITING = 1e7;

const CROWD = 20; // with more dice than this on the table, those that have been read make room for a vase

/**
 * Is nothing to move, by the options, by the wish of the reader or because nobody can see it?
 * @param {object} options
 * @returns {boolean}
 */
export const isWithoutMotion = options =>
  options.motion === 'none' ||
  !doc ||
  doc.hidden ||
  !doc.body ||
  options.maxAnimated < 1 ||
  media('(prefers-reduced-motion: reduce)');

// How long the dice lie.
function holdFor({ hold }, isText) {
  if (hold !== null) return hold;
  return isText ? HOLD_IN_TEXT : HOLD;
}

/**
 * The longest that dice thrown into the text can move.
 * @param {object} options
 * @returns {number} milliseconds
 */
export const longestThrow = options => (LONGEST + holdFor(options, true) + FLIGHT) / options.speed + 100;

/**
 * Throws dice.
 * @param {object[]} specs the dice: sides, value, look, tint for the color-blind set, isDropped, and for some
 *   slot, from, index and popsFrom, the index of the die that set this one off
 * @param {object} options
 * @param {object} plan
 * @param {object} plan.owner the roll they belong to
 * @param {function(number, number, number): {x: number, y: number}} plan.place gives the goal for a die
 *   radius and the size of the window
 * @param {boolean} [plan.isText] whether they fly into the text
 * @param {boolean} [plan.isAuto] whether nobody asked for the roll
 * @param {boolean} [plan.hasMore] whether other dice of the roll come after these
 * @param {boolean} [plan.isChained] whether other dice of the roll came before these
 * @param {function()} [plan.onRemoved] called when the page has taken out the slot of a die
 * @param {function(number)} onLand called once for each die, with its number in specs, when its value shows
 */
export function launch(specs, options, plan, onLand) {
  const told = specs.map(() => false);
  const tell = i => {
    if (told[i]) return;
    told[i] = true;
    onLand(i);
  };
  const tellAll = () => specs.forEach((_, i) => tell(i));
  if (isMoving(specs, options, plan, tell)) return;
  if (!plan.isText && !isRushing()) showLying(specs, options, plan);
  if (isInPageCode()) postpone(plan.owner, !!plan.isAuto, tellAll);
  else tellAll();
}

// Takes back the dice of a throw that failed.
function dropBatch(batch) {
  table.dice = table.dice.filter(die => die.batch !== batch);
}

// Tries to animate dice. When that fails, what was begun is taken back.
function isMoving(specs, options, plan, tell) {
  const batch = {}; // these dice and no others
  try {
    return animate(specs, options, plan, tell, batch);
  } catch (error) {
    dropBatch(batch);
    return false;
  }
}

// Nothing may move. The throw is worked out all the same, and its dice are shown lying where it ends, for as
// long as they would have rested. They come and go without a fade.
function showLying(specs, options, plan) {
  if (!doc || !doc.body || doc.hidden || options.maxAnimated < 1) return;
  table.dice = table.dice.filter(die => !die.isSudden || die.owner === plan.owner); // the roll before goes
  const batch = {};
  const lyingPlan = Object.assign({}, plan, { isLying: true });
  try {
    if (!animate(specs, Object.assign({}, options, { sound: false }), lyingPlan, () => {}, batch)) return;
    skipToEnd(batch);
    paintFrame();
  } catch (error) {
    dropBatch(batch);
  }
}

// Sets the times of dice back so that their throw is over now.
function skipToEnd(batch) {
  const own = table.dice.filter(die => die.batch === batch);
  const ahead = Math.max(...own.map(die => die.path.end)) - table.clock;
  // Dice of earlier throws may have got new paths as well.
  for (const { path } of table.dice) {
    if (path.from !== table.clock) continue;
    path.from -= ahead;
    path.end -= ahead;
  }
  for (const die of own) {
    die.isSudden = true;
    die.hasLanded = true;
    die.start -= ahead + 1000;
    die.rest -= ahead;
  }
  for (const obstacle of table.obstacles || []) obstacle.start -= 1000;
  followPaths();
}

// How many dice can still be animated.
function roomFor(options, { isLying, isChained }) {
  if ((isWithoutMotion(options) && !isLying) || (isRushing() && isChained)) return 0;
  return Math.max(0, Math.floor(Math.min(options.maxAnimated, MAX_ANIMATED - table.dice.length)));
}

// Takes as many dice as there is room for and lists their solids, which are two for a d100. The numbers of
// the others arrive with the last die that is animated.
function partsOf(specs, room, plan, tell) {
  const parts = [];
  let shown = 0;
  let waiting = 0;
  while (shown < specs.length) {
    const i = shown;
    const spec = specs[i];
    const solids = solidsFor(spec.sides, spec.value);
    if (parts.length + solids.length > room) break;
    shown += 1;
    waiting += 1;
    let left = solids.length;
    const onLand = () => {
      left -= 1;
      if (left) return;
      tell(i);
      waiting -= 1;
      if (waiting) return;
      for (let k = shown; k < specs.length; k++) tell(k);
    };
    for (const [kind, value] of solids) {
      parts.push(Object.assign({}, spec, { kind, value, onLand, onRemoved: plan.onRemoved }));
    }
  }
  return parts;
}

// Do these dice come out of a vase?
function comesFromVase({ from }, { isAuto, isLying }, parts) {
  if (from !== 'vase' && from !== 'cup') return false;
  return !isAuto && !isLying && !parts.some(({ popsFrom }) => typeof popsFrom === 'number');
}

// The radius of the dice. Many dice share the window, so they are smaller.
function radiusFor({ size }, count, hasVase) {
  const { width, height } = stage;
  const share = ((hasVase ? 0.2 : 0.3) * width * height) / (count * Math.PI);
  return Math.max(13, Math.min(size / 2, hasVase ? width / 15 : Infinity, Math.sqrt(share) / 1.2));
}

// Where the dice go, from which side, and to whom they belong.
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

// On a crowded table the oldest dice that have been read go first.
function makeRoom(count) {
  let crowd = table.dice.length + count;
  for (const die of table.dice) {
    if (crowd <= CROWD || die.slot || !die.hasLanded) continue;
    die.hold = Math.min(die.hold, table.clock - die.rest);
    crowd -= 1;
  }
}

// Finds out which dice lean on others. Nothing may push those away any more.
function findProps(dice, bodies, allDice) {
  const first = allDice.length - dice.length;
  dice.forEach((die, i) => {
    if (!die.isPropped) return;
    die.isFixed = true;
    die.restsOn = neighborsOf(first + i, bodies, die.path.end).map(k => allDice[k]);
    for (const other of die.restsOn) other.isFixed = true;
  });
}

// Sets how long dice with nowhere to go lie: they wait for the last of their throw, and for the dice they set
// off, then all fade together. A die that others lean on lies as long as those.
function setHolds(dice, plan, hold, lastRest) {
  for (const die of dice) {
    if (!die.slot) die.hold = plan.hasMore ? WAITING : die.hold + lastRest - die.rest;
  }
  if (!plan.hasMore && plan.owner) {
    for (const die of table.dice) {
      if (die.owner === plan.owner && die.hold === WAITING) die.hold = hold + lastRest - die.rest;
    }
  }
  // Four rounds, for dice on dice on dice.
  for (let round = 0; round < 4; round++) {
    for (const die of dice) {
      for (const other of die.restsOn) {
        if (die.hold >= WAITING || other.hold >= WAITING) continue;
        other.hold = Math.max(other.hold, die.rest + die.hold - other.rest);
      }
    }
  }
}

// Puts dice on the table and starts the frames. False when these dice are not to move, or cannot.
function animate(specs, options, plan, tell, batch) {
  const room = roomFor(options, plan);
  if (room) {
    openStage(options.renderer);
    if (!stage.renderer && !stage.ctx) closeStage();
  }
  if (!room || !stage) return false;
  keepStage();
  const parts = partsOf(specs, room, plan, tell);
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
  findProps(dice, old.concat(bodies), old.map(({ die }) => die).concat(dice));
  setHolds(dice, plan, hold, lastRest);
  startFrames();
  // If the browser stops drawing, the numbers still arrive.
  const longest = lastRest - table.clock + hold + FLIGHT;
  setTimeout(
    () => {
      if (dice.some(die => !die.hasLanded)) landDice(die => dice.includes(die));
    },
    longest / table.pace + 2500
  );
  return true;
}

// Puts the clicks of a throw among those that are still to come.
function addSounds(sounds) {
  table.sounds.push(
    ...sounds.map(({ time, strength, size }) => ({ time: table.clock + time, strength, size }))
  );
  table.sounds.sort((a, b) => a.time - b.time);
}
