// The glass vase: a round wall that is shaken, tipped and emptied by a plan. Dice inside feel its wall and
// dice outside do not.

import { VASE_FOOT, VASE_HEIGHT, VASE_PROFILE, VASE_TIMES, VASE_WALL } from './data/table-items.js';
import { SMOOTH, STEPS, touch } from './physics.js';
import { stage } from './stage.js';
import { table } from './table.js';
import { TAU, clamp, smooth } from './util.js';
import { add, rotate, scale, subtract, turnAbout, turnBack } from './vectors.js';
import { LEAN } from './view.js';

const { shake: SHAKE, tip: TIP, pour: POUR, away: AWAY } = VASE_TIMES;
const FADE_IN = 140;

/** When a vase is empty and goes, in milliseconds after it appeared. */
export const VASE_EMPTY = SHAKE + TIP + POUR;

/** When nothing is left of it. */
export const VASE_GONE = VASE_EMPTY + AWAY;

// Where the neck begins, and how wide it opens.
const NECK = 1.35;
const OPEN_NECK = 0.95;

// The radius and the slope of the wall at a height, for a vase of size 1. Dice that jam in the neck still
// come out: it gives way, little by little, once the vase is tipped. `give` goes from 0 to 1.
function wallAt(z, give) {
  let i = 0;
  while (i < VASE_WALL.length - 2 && z > VASE_WALL[i + 1][0]) i++;
  const [low, radiusBelow] = VASE_WALL[i];
  const [high, radiusAbove] = VASE_WALL[i + 1];
  const slope = (radiusAbove - radiusBelow) / (high - low);
  const radius = radiusBelow + slope * (clamp(z, 0, VASE_HEIGHT) - low);
  if (z <= NECK || radius >= OPEN_NECK) return [radius, slope];
  return [radius + (OPEN_NECK - radius) * give, slope * (1 - give)];
}

/**
 * Places a vase beside the spot the dice are meant for, large enough for all of them.
 * @param {{x: number, y: number}} goal
 * @param {number} side 1 or −1, the way it pours
 * @param {number} dieRadius
 * @param {number} count of dice
 * @returns {object}
 */
export function makeVase(goal, side, dieRadius, count) {
  const radius = dieRadius * Math.max(2.45, 1.08 * Math.cbrt(2 * count));
  return {
    x: clamp(goal.x - side * (radius * 2.75 + dieRadius * 2), radius * 0.6, stage.width - radius * 0.6),
    y: goal.y,
    side,
    radius,
    height: radius * VASE_HEIGHT,
    phase: Math.random() * 6
  };
}

/**
 * Where the middle of its foot is and how the vase is turned.
 * @param {object} vase
 * @param {number} time in milliseconds after it appeared
 * @returns {{place: number[], turn: number[]}}
 */
export function vasePose({ x, y, side, radius, phase }, time) {
  const rattle = Math.sin(Math.PI * clamp(time / SHAKE, 0, 1));
  const tipped = smooth(clamp((time - SHAKE) / TIP, 0, 1));
  const beat = (time / 1000) * TAU * 3.4;
  const emptied = clamp((time - SHAKE - TIP) / POUR, 0, 1);
  const jog = Math.sin(emptied * TAU * 2) * (emptied < 1 ? 0.1 : 0);
  return {
    place: [
      x + side * (Math.sin(beat) * rattle * 0.2 + tipped * 0.3) * radius,
      y + Math.cos(beat * 0.93 + phase) * rattle * 0.1 * radius,
      radius * (0.4 + Math.abs(Math.sin(beat * 0.5)) * rattle * 0.25 + tipped * 2.05)
    ],
    turn: turnAbout([0, 1, 0], side * (0.42 + tipped * 1.62 + Math.sin(beat + 0.6) * rattle * 0.13 + jog))
  };
}

/**
 * Keeps a die inside a moving vase until it is out of the neck.
 * @param {object[]} contacts the list to add to
 * @param {object} body
 * @param {number} time in milliseconds after the vase appeared
 */
export function touchVase(contacts, body, time) {
  const { vase } = body;
  const now = vasePose(vase, time);
  const before = vasePose(vase, time - 1000 / STEPS);
  const home = turnBack(now.turn);
  const near = 0.06 * body.radius;
  const give = clamp((time - SHAKE - TIP * 0.6) / 900, 0, 1);
  if (rotate(home, subtract(body.place, now.place))[2] > vase.height + 0.1 * body.radius) {
    body.vase = null;
    body.leftVaseAt = time;
    return;
  }
  const { points } = body;
  for (let i = 0; i < points.length; i += 3) {
    const point = [points[i] + body.place[0], points[i + 1] + body.place[1], points[i + 2] + body.place[2]];
    const inside = rotate(home, subtract(point, now.place)); // the same point as the vase sees it
    const away = Math.hypot(inside[0], inside[1]);
    const [radius, slope] = wallAt(inside[2] / vase.radius, give);
    const steepness = Math.hypot(1, slope);
    const depth = (away - radius * vase.radius) / steepness;
    const isAtWall = inside[2] < vase.height && away > 1e-6 && depth > -near;
    const isAtFoot = inside[2] < near;
    if (!isAtWall && !isAtFoot) continue;
    const speed = scale(subtract(point, add(before.place, rotate(before.turn, inside))), STEPS);
    if (isAtWall) {
      const normal = [-inside[0] / away / steepness, -inside[1] / away / steepness, slope / steepness];
      touch(contacts, body, null, ...point, ...rotate(now.turn, normal), depth, SMOOTH * 0.6, 0.2, ...speed);
    }
    if (isAtFoot) {
      touch(
        contacts,
        body,
        null,
        ...point,
        ...rotate(now.turn, [0, 0, 1]),
        -inside[2],
        SMOOTH,
        0.2,
        ...speed
      );
    }
  }
}

/**
 * Where a vase is at this moment and how clearly it shows.
 * @param {object} vase
 * @returns {{place: number[], turn: number[], radius: number, x: number, y: number, alpha: number}}
 */
export function vaseNow(vase) {
  const time = table.clock - vase.start;
  const { place, turn } = vasePose(vase, time);
  const fading = 1 - clamp((time - VASE_EMPTY) / AWAY, 0, 1);
  return {
    place,
    turn,
    radius: vase.radius,
    x: place[0],
    y: -place[1] - place[2] * LEAN,
    alpha: time < 0 ? 0 : Math.min(1, time / FADE_IN) * fading
  };
}

// The outside of the vase as [radius, height], with a smooth line through its wall.
function profile() {
  const rows = 19;
  const [[bottom]] = VASE_PROFILE;
  const radiusAt = k => VASE_PROFILE[Math.max(0, Math.min(VASE_PROFILE.length - 1, k))][1];
  const wall = Array.from({ length: rows }, (_, i) => {
    const z = bottom + (i * (VASE_HEIGHT - bottom)) / (rows - 1);
    let k = 0;
    while (k < VASE_PROFILE.length - 2 && z > VASE_PROFILE[k + 1][0]) k++;
    const t = (z - VASE_PROFILE[k][0]) / (VASE_PROFILE[k + 1][0] - VASE_PROFILE[k][0]);
    const [a, b, c, d] = [radiusAt(k - 1), radiusAt(k), radiusAt(k + 1), radiusAt(k + 2)];
    const radius =
      0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    return [radius, z];
  });
  return VASE_FOOT.concat(wall);
}

const SEGMENTS = 48;
let mesh = null;

/**
 * The vase as a mesh, turned like on a lathe. Made once.
 * @returns {{points: {place: number[], normal: number[]}[], quads: number[][]}}
 */
export function vaseMesh() {
  if (mesh) return mesh;
  const rows = profile();
  const points = [];
  const quads = [];
  rows.forEach(([radius, z], i) => {
    const below = rows[Math.max(0, i - 1)];
    const above = rows[Math.min(rows.length - 1, i + 1)];
    const size = Math.hypot(above[0] - below[0], above[1] - below[1]);
    const outward = (above[1] - below[1]) / size;
    const upward = -(above[0] - below[0]) / size;
    for (let k = 0; k <= SEGMENTS; k++) {
      const angle = (k / SEGMENTS) * TAU;
      const x = Math.cos(angle);
      const y = Math.sin(angle);
      points.push({ place: [x * radius, y * radius, z], normal: [x * outward, y * outward, upward] });
    }
  });
  for (let i = 0; i < rows.length - 1; i++) {
    for (let k = 0; k < SEGMENTS; k++) {
      const first = i * (SEGMENTS + 1) + k;
      quads.push([first, first + 1, first + SEGMENTS + 2, first + SEGMENTS + 1]);
    }
  }
  mesh = { points, quads };
  return mesh;
}
