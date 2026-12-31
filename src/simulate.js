// Works out a whole throw before its first frame: gravity, bounces, friction, dice against dice.
//
// Only at the end is it known which face lies on top, and throw.js puts the drawn number there. So nothing
// steers a die, and nothing moves it once it lies. A die that comes to rest against another, or on top of
// one, stays as it is.

import { groundUnder } from './obstacles.js';
import { pathAt } from './paths.js';
import { STEPS, settle, touchEachOther, touchTable } from './physics.js';
import { table } from './table.js';
import { clamp } from './util.js';
import {
  NO_TURN,
  add,
  cleanTurn,
  joinTurns,
  length,
  scale,
  subtract,
  turnAbout,
  turnBetween,
  turnOnto
} from './vectors.js';
import { VASE_EMPTY, touchVase } from './vase.js';

const STEP = 1 / STEPS; // in seconds
const DOWN = [0, 0, -1];
const STILL_SPEED = 0.05; // in die sizes a second
const STILL_SPIN = 0.3;
const TIRED_AFTER = 750; // then the table brakes more and more, in milliseconds
const PROPPED = 42; // a die that is held is at rest after so many calm steps

/** The lowest `down` of a face that counts as flat on the table. */
export const FLAT = 0.9985;

/**
 * A random number around 0.
 * @param {number} width the distance between the least and the greatest
 * @returns {number}
 */
export const wobble = width => (Math.random() - 0.5) * width;

// Does a die lie flat, and on what?
function lyingOf(body) {
  const { down, normal, distance } = body.lowestFace();
  const [x, y, z] = body.place;
  const ground = groundUnder(x, y, z);
  const isFlat = down > FLAT && z < ground + distance * body.radius * 1.04;
  return { isFlat, normal, height: ground + distance * body.radius };
}

// Pulls a die that was thrown from outside the window into it.
function drawIn(body, tray) {
  const { place, velocity, radius } = body;
  if (!body.isInsideX) {
    velocity[0] += (clamp(place[0], tray.left + radius, tray.right - radius) - place[0]) * 40 * STEP;
  }
  if (!body.isInsideY) {
    velocity[1] += (clamp(place[1], tray.bottom + radius, tray.top - radius) - place[1]) * 40 * STEP;
  }
}

// How fast a body moves, in radii a second.
const speedOf = ({ velocity, radius }) => Math.hypot(velocity[0], velocity[1], velocity[2]) / radius;

/** One throw while it is worked out. */
class Simulation {
  // `fresh` bodies are new. `old` ones are dice of earlier throws, on their way or at rest.
  constructor(fresh, old, tray, hasVase) {
    this.fresh = fresh;
    this.old = old;
    this.all = old.concat(fresh);
    this.obstacles = (table.obstacles || []).map(({ body }) => body);
    this.tray = tray;
    this.paths = this.all.map(() => []);
    this.sounds = [];
    this.count = 0; // of steps
    this.delay = 0; // until the dice are on the table, in milliseconds
    if (hasVase) this.delay = VASE_EMPTY - 400;
    else if (fresh.some(({ isFar }) => isFar)) this.delay = 450;
  }

  // Runs until the last die is still, with a little to spare for the odd one that takes long.
  run(limit) {
    const longest = Math.max(limit, ...this.old.map(({ path }) => (path ? path.end - table.clock : 0)));
    const last = Math.ceil((longest * STEPS) / 1000);
    const spare = last + 1.2 * STEPS;
    let quiet = 0;
    this.record();
    while (quiet < 10) {
      const isInTime = this.count < last || (this.count < spare && this.fresh.some(({ isDone }) => !isDone));
      if (!isInTime) break;
      quiet = this.step() ? 0 : quiet + 1;
      this.record();
      this.count += 1;
    }
  }

  // Writes down where every body is.
  record() {
    this.all.forEach(({ place, turn }, i) => this.paths[i].push(...place, ...turn));
  }

  // One step. Says whether anything moved.
  step() {
    const time = (this.count * 1000) / STEPS;
    const tired = Math.max(0, (time - this.delay - TIRED_AFTER) / 1000);
    const present = this.obstacles.concat(this.all.filter(({ until }) => table.clock + time < until));
    this.moveOld(table.clock + time);
    for (const body of this.fresh) this.pull(body, time, tired);
    const contacts = this.findContacts(present, time, tired);
    settle(contacts);
    for (const body of present) body.isHeld = false;
    for (const { a, b, normalPush } of contacts) {
      if (!b || normalPush <= 0) continue;
      a.isHeld = true;
      b.isHeld = true;
    }
    this.noteSound(contacts, time);
    let hasMoved = false;
    for (const body of present) {
      if (body.isPinned) {
        if (body.path) hasMoved = true;
        continue;
      }
      if (body.isSet ? this.calmSet(body) : this.calmFresh(body, tired)) hasMoved = true;
      this.move(body);
    }
    return hasMoved;
  }

  // Moves the dice that are still on their way from an earlier throw. They keep to their paths.
  moveOld(now) {
    for (const body of this.old) {
      if (!body.path) continue;
      if (now <= body.path.end) {
        if (!body.isPinned) body.pin();
        const next = pathAt(body.path, now);
        body.velocity = scale(subtract(next.place, body.place), STEPS);
        body.place = next.place;
        body.turn = next.turn;
        body.turnPoints();
        continue;
      }
      body.path = null;
      body.unpin();
      if (body.die.base || body.die.isFixed) body.pin();
    }
  }

  // Gravity, the friction of rolling, and the pull into the window.
  pull(body, time, tired) {
    const { place, radius, velocity, spin } = body;
    velocity[2] -= body.gravity * STEP;
    // The brake at the end of a long throw is off for a die that leans, nearly still: it would hide that it
    // is falling.
    const brake = body.calm && !lyingOf(body).isFlat ? 0 : tired;
    const isLow = place[2] < radius * 1.05;
    const slowed = Math.exp(-(isLow ? 0.5 + 5 * brake : 0.1) * STEP);
    const spinSlowed = Math.exp(-(isLow ? 0.9 + 9 * brake : 0.2) * STEP);
    velocity[0] *= slowed;
    velocity[1] *= slowed;
    spin[0] *= spinSlowed;
    spin[1] *= spinSlowed;
    spin[2] *= spinSlowed;
    const isLate = time > (body.isFar ? 700 : 250);
    const hasJustLeftVase = body.leftVaseAt > time - 250;
    if (isLate && !body.vase && !hasJustLeftVase) drawIn(body, this.tray);
  }

  // Everything that touches at this step.
  findContacts(present, time, tired) {
    const { tray } = this;
    const contacts = [];
    for (const body of present) {
      const { place, radius } = body;
      if (place[0] - radius >= tray.left && place[0] + radius <= tray.right) body.isInsideX = true;
      if (place[1] - radius >= tray.bottom && place[1] + radius <= tray.top) body.isInsideY = true;
      if (body.isSet && !body.isPinned) this.slowSet(body, tired);
      if (body.vase) {
        touchVase(contacts, body, time);
        if (!body.vase) place[2] = Math.max(place[2], radius * 0.5);
      }
      if (!body.isPinned) touchTable(contacts, body, tray);
    }
    for (let i = 0; i < present.length; i++) {
      for (let k = i + 1; k < present.length; k++) {
        if (this.canMeet(present[i], present[k])) touchEachOther(contacts, present[i], present[k]);
      }
    }
    return contacts;
  }

  // Can these two touch? Dice in a vase and dice on the table can only when both are of this throw.
  canMeet(a, b) {
    if (a.isPinned && b.isPinned) return false;
    if (a.isUndisturbed() && b.isUndisturbed()) return false;
    if (!!a.vase === !!b.vase) return true;
    const outside = a.vase ? b : a;
    return !outside.isSet && !outside.isPinned;
  }

  // Slows a die that slides flat over the table.
  slowSet(body, tired) {
    const { velocity, spin } = body;
    const speed = Math.hypot(velocity[0], velocity[1]);
    const kept = speed ? Math.max(0, 1 - ((tired ? 0.3 : 0.8) * body.gravity * STEP) / speed) : 0;
    velocity[0] *= kept;
    velocity[1] *= kept;
    spin[2] *= Math.exp(-14 * STEP);
  }

  // The hardest knock of a step can be heard.
  noteSound(contacts, time) {
    let hardest = 0;
    let body = null;
    for (const { a, hit, normalPush } of contacts) {
      if (hit > hardest && normalPush > 0) {
        hardest = hit;
        body = a;
      }
    }
    if (hardest > 3) this.sounds.push({ time, strength: Math.min(1, hardest / 16), size: body.radius });
  }

  // Lets a die that slides flat come to rest. Says whether it still moves.
  calmSet(body) {
    const { velocity, spin } = body;
    const speed = speedOf(body);
    const spinning = length(spin);
    if (speed < 0.02) {
      velocity[0] = 0;
      velocity[1] = 0;
    }
    if (spinning < 0.05) spin[2] = 0;
    return speed > 0.05 || spinning > 0.1;
  }

  // Lets a die of this throw come to rest. Says whether it still moves.
  calmFresh(body, tired) {
    const speed = speedOf(body);
    const spinning = length(body.spin);
    const { isFlat, normal, height } = lyingOf(body);
    const isSlow = speed < STILL_SPEED * 4 && spinning < STILL_SPIN * 2;
    // A die that only passes its point of balance gains speed. One that is held does not.
    const isCalm = isFlat ? isSlow : body.isHeld && speed < 0.12 && spinning < 0.16;
    body.calm = !body.vase && isCalm ? body.calm + 1 : 0;
    if (isSlow && isFlat) {
      body.stop();
      const straightened = turnBetween(NO_TURN, turnOnto(normal, DOWN), 0.3);
      body.turn = cleanTurn(joinTurns(straightened, body.turn));
      body.place[2] += (height - body.place[2]) * 0.3;
    } else if (body.calm > PROPPED) body.stop();
    else if (isSlow && !isFlat && !body.vase && !body.isHeld && tired > 0 && this.count % 8 === 0) {
      this.pushFromEdge(body, tired);
    }
    body.isDone = body.calm > PROPPED || (isFlat && speed <= STILL_SPEED && spinning <= STILL_SPIN);
    if (body.isDone) return false;
    if (!body.calm) body.rest = this.count + 1;
    return true;
  }

  // Pushes a die away that leans on nothing but the edge of the window, which nobody can see.
  pushFromEdge(body, tired) {
    const { place, velocity, radius } = body;
    const { left, right, bottom, top } = this.tray;
    const reach = radius * 1.3;
    const wayFrom = (at, low, high) => {
      if (at < low + reach) return 1;
      return at > high - reach ? -1 : 0;
    };
    const x = wayFrom(place[0], left, right);
    const y = wayFrom(place[1], bottom, top);
    const push = radius * (2 + 3 * Math.min(1, tired));
    velocity[0] += x * push;
    velocity[1] += y * push;
    body.spin = add(body.spin, [-y * 3 + wobble(1), x * 3 + wobble(1), 0]);
  }

  // Moves and turns a body for one step.
  move(body) {
    const { place, velocity, spin } = body;
    place[0] += velocity[0] * STEP;
    place[1] += velocity[1] * STEP;
    place[2] += velocity[2] * STEP;
    const speed = length(spin);
    if (speed > 1e-9) body.turn = cleanTurn(joinTurns(turnAbout(spin, speed * STEP), body.turn));
    body.turnPoints();
  }
}

/**
 * Works out a throw.
 * @param {object[]} fresh the bodies of the new dice
 * @param {object[]} old the bodies of dice that are there already
 * @param {{left: number, right: number, bottom: number, top: number}} tray where the edges of the window are
 * @param {boolean} hasVase
 * @param {number} limit the longest it should take, in milliseconds
 * @returns {{paths: object[], sounds: object[], failures: number}} one path for each body, the old ones
 *   first, and how many dice did not come to rest in the window
 */
export function simulate(fresh, old, tray, hasVase, limit) {
  const simulation = new Simulation(fresh, old, tray, hasVase);
  simulation.run(limit);
  const from = table.clock;
  const end = from + (simulation.count * 1000) / STEPS;
  return {
    paths: simulation.paths.map(steps => ({ from, end, steps: Float32Array.from(steps) })),
    sounds: simulation.sounds,
    failures: fresh.filter(body => !body.isDone || !body.isInsideX || !body.isInsideY).length
  };
}

/**
 * Which other bodies touch one of them.
 * @param {number} at its place in the list
 * @param {object[]} bodies
 * @param {number} now bodies that are gone by then do not count
 * @returns {number[]} their places in the list
 */
export function neighborsOf(at, bodies, now) {
  const isNeighbor = (body, i) => {
    if (i === at || body.until <= now) return false;
    const contacts = [];
    touchEachOther(contacts, body, bodies[at]);
    return contacts.length > 0;
  };
  return bodies.map((_, i) => i).filter(i => isNeighbor(bodies[i], i));
}
