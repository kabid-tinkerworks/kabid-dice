// Puts the dice of one throw into the air, or into the vase, and makes the large dice from the ways they
// went.

import { WINDOW_CORNERS } from './data/defaults.js';
import { FADE, groundUnder } from './obstacles.js';
import { tintOf } from './looks.js';
import { meshOf } from './mesh.js';
import { STEP_SIZE, lastStep, pathAt } from './paths.js';
import { STEPS, dieBody } from './physics.js';
import { relabel, restingPose } from './poses.js';
import { isPrism, prismFor } from './prism.js';
import { FLAT, simulate, wobble } from './simulate.js';
import { bulkOf, solidOf, traitsOf } from './solids.js';
import { stage } from './stage.js';
import { table } from './table.js';
import { TAU, sumBy } from './util.js';
import { NO_TURN, add, cleanTurn, dot, joinTurns, rotate, scale, turnOnto } from './vectors.js';
import { VASE_EMPTY, makeVase, vasePose } from './vase.js';

/** How long dice roll at most, in milliseconds. */
export const LONGEST = 1900;

const PATIENCE = 1300; // how much longer they may when somebody waits for them
const MAX_TRIES = 6;

// A little spin around all axes.
const tumble = width => [wobble(width), wobble(width), wobble(width)];

// How many dice stand side by side, at most, when they start from a corner of the window.
function rowFor(count) {
  if (count < 4) return count;
  return count < 9 ? 3 : 4;
}

// The place of number i in rows: its row, and how far it is from the middle of the row, in dice.
function placeInRows(i, width, count) {
  const row = Math.floor(i / width);
  return { row, aside: (i % width) - (Math.min(width, count - row * width) - 1) / 2 };
}

/** Makes the bodies of the dice of one throw, each where it starts. */
class Starter {
  // `radius` is that of a die as drawn, `largest` that of the largest body.
  constructor(parts, radius, plan, vase) {
    this.parts = parts;
    this.radius = radius;
    this.plan = plan;
    this.vase = vase;
    this.goal = { x: plan.goal.x, y: -plan.goal.y };
    this.largest = Math.max(...parts.map(({ kind }) => radius * bulkOf(kind)));
    this.rowWidth = Math.max(1, Math.min(8, Math.ceil(Math.sqrt(parts.length * 0.8))));
  }

  // One set of bodies. Every call gives another throw.
  bodies() {
    return this.parts.map((part, i) => {
      const size = this.radius * bulkOf(part.kind);
      const turn = cleanTurn([wobble(1), wobble(1), wobble(1), wobble(1) || 1]);
      if (this.vase) return this.fromVase(part, i, size, turn);
      if (typeof part.popsFrom === 'number') return this.fromDie(part, i, size, turn);
      return WINDOW_CORNERS[part.from]
        ? this.fromCorner(part, size, turn)
        : this.fromHand(part, i, size, turn);
    });
  }

  // In layers, in the belly of the vase.
  fromVase({ kind }, i, size, turn) {
    const { vase, largest } = this;
    const room = Math.max(0, vase.radius * 0.86 - largest);
    const hasMiddle = room > 1.9 * largest;
    let layer = room > 0.55 * largest ? 2 : 1; // how many dice lie side by side
    if (room > largest * 0.95) {
      layer = Math.max(3, Math.floor((6.283 * room) / (2.05 * largest))) + (hasMiddle ? 1 : 0);
    }
    const level = Math.floor(i / layer);
    const angle = ((i % layer) / layer) * 6.283 + level * 0.7;
    const away = layer > 3 && i % layer === 0 && hasMiddle ? 0 : room;
    const pose = vasePose(vase, 0);
    const inside = [
      Math.cos(angle) * away,
      Math.sin(angle) * away,
      vase.radius * 0.42 + largest * (0.6 + 1.5 * level)
    ];
    const body = dieBody(kind, size, add(pose.place, rotate(pose.turn, inside)), turn);
    body.vase = vase;
    body.spin = tumble(14);
    return body;
  }

  // Out of the die that set it off: up, and a little to one side.
  fromDie({ kind, popsFrom }, i, size, turn) {
    const { goal, plan, parts } = this;
    const origin = table.dice.find(({ owner, index }) => owner === plan.owner && index === popsFrom);
    const angle = Math.random() * TAU;
    const x = origin ? origin.x : goal.x;
    const y = origin ? -origin.y : goal.y;
    const below = parts.slice(0, i).filter(other => other.popsFrom === popsFrom).length;
    const place = [
      x + Math.cos(angle) * size * 0.3 + ((i % 3) - 1) * size * 0.4,
      y + Math.sin(angle) * size * 0.3,
      size * (2.3 + 2.1 * below)
    ];
    const body = dieBody(kind, size, place, turn);
    body.velocity = [
      Math.cos(angle) * size * (5 + Math.random() * 4),
      Math.sin(angle) * size * (5 + Math.random() * 4),
      size * 13
    ];
    body.spin = tumble(26);
    body.isInsideX = true;
    body.isInsideY = true;
    return body;
  }

  // A loose handful from the corner, low over the table and already rolling. All of it gets to the middle at
  // about the same time as the handfuls from the other corners.
  fromCorner(part, size, turn) {
    const { goal, largest } = this;
    const handful = this.parts.filter(other => other.from === part.from);
    const { row, aside } = placeInRows(handful.indexOf(part), rowFor(handful.length), handful.length);
    const [isRight, isBottom] = WINDOW_CORNERS[part.from];
    const x = isRight ? stage.width + largest * 1.6 : -largest * 1.6;
    const y = isBottom ? -stage.height - largest * 1.6 : largest * 1.6;
    const dx = goal.x - x;
    const dy = goal.y - y;
    const distance = Math.hypot(dx, dy) || 1;
    const ux = dx / distance;
    const uy = dy / distance;
    const side = aside * 2.35 * largest + wobble(0.3 * largest);
    const back = row * 2.5 * largest + Math.random() * 0.6 * largest;
    const way = distance + back;
    // Aimed past the middle, a little apart, with speed to spare for the crash.
    const aim = side * 0.35 + wobble(1.6 * largest);
    const speed = (way / 0.62) * (0.95 + Math.random() * 0.1);
    const toX = ux * way - uy * (aim - side);
    const toY = uy * way + ux * (aim - side);
    const toLength = Math.hypot(toX, toY);
    const place = [x - ux * back - uy * side, y - uy * back + ux * side, size * (1.15 + Math.random() * 0.5)];
    const body = dieBody(part.kind, size, place, turn);
    body.velocity = [(toX / toLength) * speed, (toY / toLength) * speed, size * 2];
    body.isFar = true;
    body.spin = add([-body.velocity[1] / size, body.velocity[0] / size, 0], tumble(8));
    return body;
  }

  // From a hand beside the goal, in rows, so fast that the dice roll out about there.
  fromHand({ kind }, i, size, turn) {
    const { parts, plan, goal, largest } = this;
    const x = plan.hand.x;
    const y = -plan.hand.y;
    const dx = goal.x - x;
    const dy = goal.y - y;
    const distance = Math.hypot(dx, dy) || 1;
    const ux = dx / distance;
    const uy = dy / distance;
    const pace = distance / (sumBy(parts, other => traitsOf(other.kind).glide) / parts.length);
    const { row, aside } = placeInRows(i, this.rowWidth, parts.length);
    const back = row * 2.12 * largest + Math.random() * 0.1 * largest;
    const place = [
      x - ux * back - uy * aside * 2.12 * largest,
      y - uy * back + ux * aside * 2.12 * largest,
      largest * (2.7 + 0.5 * Math.random())
    ];
    const body = dieBody(kind, size, place, turn);
    const speed = pace * (0.93 + Math.random() * 0.14) + back * 0.9;
    body.velocity = [
      ux * speed + wobble(size * 1.5),
      uy * speed + wobble(size * 1.5),
      largest * (1 + Math.random() * 3)
    ];
    body.spin = add([((-uy * speed) / size) * 0.7, ((ux * speed) / size) * 0.7, 0], tumble(12));
    return body;
  }
}

// When a die that rests has gone from the table.
const goneAt = die => die.rest + die.hold + (die.slot ? 0 : FADE * 0.6);

// The bodies of the dice that are on the table already.
function bodiesOnTable() {
  const { clock } = table;
  return table.dice
    .filter(die => !die.isOver && !die.isFlying && clock < goneAt(die))
    .map(die => {
      const now = pathAt(die.path, clock);
      const body = dieBody(die.kind, die.radius * bulkOf(die.kind), now.place, now.turn);
      body.die = die;
      body.until = goneAt(die);
      body.isInsideX = true;
      body.isInsideY = true;
      if (clock < die.path.end) body.path = die.path;
      else {
        body.setDown();
        if (die.base || die.isFixed) body.pin();
      }
      return body;
    });
}

/**
 * Throws dice and works out where they go. When one does not come to rest in the window, the throw is tried
 * again, and the best one counts.
 * @param {object[]} parts the dice, a d100 as two
 * @param {number} radius of a die as drawn
 * @param {object} plan
 * @param {boolean} hasVase
 * @returns {{bodies: object[], old: object[], run: object, vase: (object|null)}} the new bodies, those of
 *   dice that were there already, and what simulate() gave
 */
export function throwDice(parts, radius, plan, hasVase) {
  const tray = { left: 4, right: stage.width - 4, bottom: 4 - stage.height, top: -4 };
  const largest = Math.max(...parts.map(({ kind }) => radius * bulkOf(kind)));
  const goal = { x: plan.goal.x, y: -plan.goal.y };
  const vase = hasVase ? makeVase(goal, plan.side, largest, parts.length) : null;
  const starter = new Starter(parts, radius, plan, vase);
  const limit = (vase ? VASE_EMPTY - 500 : 0) + LONGEST + (plan.isAuto ? 0 : PATIENCE);
  const start = Date.now();
  let best = null;
  for (let i = 0; i < MAX_TRIES; i++) {
    const bodies = starter.bodies();
    const old = bodiesOnTable();
    const run = simulate(bodies, old, tray, hasVase, limit);
    if (!best || run.failures < best.run.failures) best = { bodies, old, run, vase };
    if (!best.run.failures || Date.now() - start > (hasVase ? 200 : 60)) break;
  }
  return best;
}

// Which face of a solid lies lowest, and which way it looks.
function lowestFace(kind, turn) {
  let lowest = null;
  for (const face of solidOf(kind).faces) {
    const normal = rotate(turn, face.normal);
    if (!lowest || normal[2] < lowest.normal[2]) lowest = { face, normal };
  }
  return lowest;
}

// When a die has come out of the vase, on the clock of the table.
function pouredAt({ leftVaseAt, vase }) {
  if (leftVaseAt) return table.clock + leftVaseAt;
  return vase ? Infinity : 0;
}

// Turns the solid of a finished path so that the drawn number comes up. This changes the turns in the path.
// Returns the solid, how it lies, and how far that is from lying flat on its table.
function turnToNumber(part, radius, path) {
  const { value } = part;
  const { steps } = path;
  const end = lastStep(path) * STEP_SIZE;
  const turnAt = at => Array.from(steps.subarray(at + 3, at + STEP_SIZE));
  const turn = turnAt(end);
  const { face, normal } = lowestFace(part.kind, turn);
  const base = groundUnder(steps[end], steps[end + 1], steps[end + 2]);
  const sits = face.distance * (radius * bulkOf(part.kind));
  // On the pentagon a die of seven sides stands on its end, and the number is on the other one.
  const kind = isPrism(part.kind) ? prismFor(value, face.ring.length === 5) : part.kind;
  const flat = joinTurns(turnOnto(normal, [0, 0, -1]), turn);
  const renumbering = relabel(kind, value, flat) || NO_TURN;
  for (let at = 0; at < steps.length; at += STEP_SIZE) {
    steps.set(joinTurns(turnAt(at), renumbering), at + 3);
  }
  return { kind, base, sits, rise: base + sits - steps[end + 2], normal, pose: turnAt(end) };
}

/**
 * Makes a large die from its finished path, with the solid turned so that the drawn number comes up.
 * @param {object} part
 * @param {number} radius
 * @param {object} plan
 * @param {object} body
 * @param {object} path
 * @returns {object}
 */
export function makeDie(part, radius, plan, body, path) {
  const { value } = part;
  const { kind, base, sits, rise, normal, pose } = turnToNumber(part, radius, path);
  const up = scale(normal, -1);
  const levels = meshOf(kind, 'fine').faces.flatMap(({ labels }) =>
    labels.map(({ center }) => dot(rotate(pose, center), up))
  );
  const size = radius * bulkOf(part.kind);
  const count = lastStep(path);
  return {
    kind,
    value,
    radius,
    tint: part.tint || tintOf(part.look),
    isDropped: part.isDropped,
    index: part.index,
    slot: part.slot || null, // the small die in the text it flies to
    owner: plan.owner,
    batch: plan.batch,
    isAuto: plan.isAuto,
    onLand: part.onLand,
    onRemoved: part.onRemoved,
    // Its way and its times, on the clock of the table.
    path,
    start: table.clock,
    rest: table.clock + (Math.min(count, body.rest) * 1000) / STEPS,
    hold: plan.hold, // how long it lies
    pouredAt: pouredAt(body),
    // How it lies: whether it leans on another die or lies on one, on which, and how high it and its table
    // are.
    isPropped: normal[2] > -FLAT || Math.abs(rise) > 0.05 * size,
    restsOn: [],
    isFixed: false, // no other die may push it away
    base,
    sits,
    pose,
    up,
    flatPose: restingPose(kind, value),
    topLevel: Math.max(...levels),
    // Where it is now.
    x: 0,
    y: 0,
    height: 0,
    below: 0, // the height of what is under it
    turn: pose,
    ground: 1, // how clearly its shadow shows
    isStill: false,
    isFlying: false,
    takeoff: null, // where it was when it began to fly to its slot
    isSudden: false, // it comes and goes without a fade
    hasLanded: false, // its number has been told
    isOver: false
  };
}
