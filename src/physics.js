// The bodies of a throw and how they touch: gravity, bounces, friction and dice against dice.
//
// The table is x to the right, y away from the viewer and z up, in pixels and seconds. What touches is
// settled by impulses, a number of rounds for each step. The functions that run for every contact work on
// plain numbers and make as few objects as they can.

import { clamp } from './util.js';
import { solidOf, traitsOf } from './solids.js';
import { matrixOf } from './vectors.js';

/** How many steps a second has. */
export const STEPS = 120;

/** How little a window edge or the wall of a vase holds a die. */
export const SMOOTH = 0.25;

const GRAVITY = 62; // in die sizes a second squared
const BOUNCE = 0.34;
const EDGE_BOUNCE = 0.45;
const GRIP = 0.42; // friction on the table, and of dice at rest on each other
const SLIP = 0.12; // friction of dice that slide past each other
const ROUNDS = 10;

/**
 * One body of the table: a die, the book or the rock.
 *   place, turn      where its middle is, and its rotation
 *   velocity, spin   its speed and its rotation speed
 *   points, normals  the corners and the normals of its faces, turned but not moved: three numbers each
 *   pushFlat, pushUp, spinOver, spinFlat  how easily it moves along the table and up, tips over and turns flat
 *   isSet            a die that already shows its number. It slides and turns flat, and never tips over.
 *   isPinned         nothing moves it
 *   isObstacle       the book or the rock
 *   isHeld           something else touches it
 *   isDone           it lies
 *   calm             for how many steps it has been nearly still
 *   rest             the step at which it came to rest
 *   isInsideX, isInsideY  it has come into the window, whose edges hold it from then on
 *   isFar            thrown in from a corner of the window
 *   vase, leftVaseAt the vase it is in, and when it came out, in milliseconds
 * A die of an earlier throw also has
 *   die, until       the large die it stands for, and when that goes
 *   path             the way it still has to go, if it is not at its end
 */
export class Body {
  /**
   * @param {{corners: number[][], faces: object[]}} hull
   * @param {number} inertia how hard it is to turn, for a size of 1
   * @param {number} radius
   * @param {number[]} place
   * @param {number[]} turn
   */
  constructor(hull, inertia, radius, place, turn) {
    const push = 1 / (radius * radius * radius);
    this.hull = hull;
    this.inertia = inertia;
    this.radius = radius;
    this.place = place;
    this.turn = turn;
    this.velocity = [0, 0, 0];
    this.spin = [0, 0, 0];
    this.push = push;
    this.pushFlat = push;
    this.pushUp = push;
    this.spinOver = push / (inertia * radius * radius);
    this.spinFlat = this.spinOver;
    this.points = new Float64Array(hull.corners.length * 3);
    this.normals = new Float64Array(hull.faces.length * 3);
    this.gravity = GRAVITY * radius;
    this.isSet = false;
    this.isPinned = false;
    this.isObstacle = false;
    this.isHeld = false;
    this.isDone = false;
    this.calm = 0;
    this.rest = 0;
    this.isInsideX = false;
    this.isInsideY = false;
    this.isFar = false;
    this.vase = null;
    this.leftVaseAt = 0;
    this.die = null;
    this.until = Infinity;
    this.path = null;
    this.turnPoints();
  }

  /** Works out the corners and the normals after the rotation has changed. */
  turnPoints() {
    const { points, normals, radius } = this;
    const { corners, faces } = this.hull;
    const m = matrixOf(this.turn);
    for (let i = 0; i < corners.length; i++) {
      const p = corners[i];
      points[i * 3] = (m[0] * p[0] + m[3] * p[1] + m[6] * p[2]) * radius;
      points[i * 3 + 1] = (m[1] * p[0] + m[4] * p[1] + m[7] * p[2]) * radius;
      points[i * 3 + 2] = (m[2] * p[0] + m[5] * p[1] + m[8] * p[2]) * radius;
    }
    for (let i = 0; i < faces.length; i++) {
      const p = faces[i].normal;
      normals[i * 3] = m[0] * p[0] + m[3] * p[1] + m[6] * p[2];
      normals[i * 3 + 1] = m[1] * p[0] + m[4] * p[1] + m[7] * p[2];
      normals[i * 3 + 2] = m[2] * p[0] + m[5] * p[1] + m[8] * p[2];
    }
  }

  /** From now on it slides and turns flat, and does not tip over any more. */
  setDown() {
    this.isSet = true;
    this.pushFlat = this.push * 0.55;
    this.spinFlat *= 0.55;
    this.pushUp = 0;
    this.spinOver = 0;
    this.velocity[2] = 0;
    this.spin[0] = 0;
    this.spin[1] = 0;
  }

  /** From now on nothing moves it. */
  pin() {
    this.isPinned = true;
    this.pushFlat = 0;
    this.pushUp = 0;
    this.spinOver = 0;
    this.spinFlat = 0;
  }

  /** Takes the pin out of a die that has come to the end of its path. It stays set down. */
  unpin() {
    this.isPinned = false;
    this.spinFlat = this.push / (this.inertia * this.radius * this.radius);
    this.setDown();
    this.stop();
  }

  /** Stops it where it is. */
  stop() {
    this.velocity = [0, 0, 0];
    this.spin = [0, 0, 0];
  }

  /**
   * Is it set down and left alone?
   * @returns {boolean}
   */
  isUndisturbed() {
    return this.isSet && !this.velocity[0] && !this.velocity[1] && !this.spin[2];
  }

  /**
   * Which way its lowest face looks, and how steeply down.
   * @returns {{down: number, normal: number[], distance: number}} down is 1 for a face that lies flat
   */
  lowestFace() {
    const { normals, hull } = this;
    let low = 0;
    let at = 0;
    for (let i = 0; i < normals.length; i += 3) {
      if (normals[i + 2] < low) {
        low = normals[i + 2];
        at = i;
      }
    }
    return {
      down: -low,
      normal: [normals[at], normals[at + 1], normals[at + 2]],
      distance: hull.faces[at / 3].distance
    };
  }
}

/**
 * Makes the body of a die.
 * @param {string|number} kind
 * @param {number} radius
 * @param {number[]} place
 * @param {number[]} turn
 * @returns {Body}
 */
export const dieBody = (kind, radius, place, turn) =>
  new Body(solidOf(kind), traitsOf(kind).inertia, radius, place, turn);

// How easily a push at this place, in this direction, moves the body.
function easeOf(body, x, y, z, nx, ny, nz) {
  const cx = y * nz - z * ny;
  const cy = z * nx - x * nz;
  const cz = x * ny - y * nx;
  return (
    body.pushFlat * (nx * nx + ny * ny) +
    body.pushUp * nz * nz +
    body.spinOver * (cx * cx + cy * cy) +
    body.spinFlat * cz * cz
  );
}

// The weight that a push along a direction has to move at a contact.
function massAlong(contact, x, y, z) {
  const { a, b, ax, ay, az, bx, by, bz } = contact;
  const ease = easeOf(a, ax, ay, az, x, y, z) + (b ? easeOf(b, bx, by, bz, x, y, z) : 0);
  return 1 / (ease || 1);
}

// The speed of a over b at a contact, along a direction.
function speedAlong(contact, x, y, z) {
  const { a, b } = contact;
  let vx = a.velocity[0] + a.spin[1] * contact.az - a.spin[2] * contact.ay - contact.vx;
  let vy = a.velocity[1] + a.spin[2] * contact.ax - a.spin[0] * contact.az - contact.vy;
  let vz = a.velocity[2] + a.spin[0] * contact.ay - a.spin[1] * contact.ax - contact.vz;
  if (b) {
    vx -= b.velocity[0] + b.spin[1] * contact.bz - b.spin[2] * contact.by;
    vy -= b.velocity[1] + b.spin[2] * contact.bx - b.spin[0] * contact.bz;
    vz -= b.velocity[2] + b.spin[0] * contact.by - b.spin[1] * contact.bx;
  }
  return vx * x + vy * y + vz * z;
}

/**
 * Adds a point where a body touches something.
 * @param {object[]} contacts the list to add to
 * @param {Body} a
 * @param {Body|null} b null for the table, an edge of the window or the vase
 * @param {number} x where they touch
 * @param {number} y
 * @param {number} z
 * @param {number} nx the way from b to a
 * @param {number} ny
 * @param {number} nz
 * @param {number} depth how deep a is in b. Less than 0 is a gap.
 * @param {number} friction
 * @param {number} bounce
 * @param {number} [vx] the speed of what is touched when b is null
 * @param {number} [vy]
 * @param {number} [vz]
 */
export function touch(contacts, a, b, x, y, z, nx, ny, nz, depth, friction, bounce, vx = 0, vy = 0, vz = 0) {
  const contact = {
    a,
    b,
    nx,
    ny,
    nz,
    ax: x - a.place[0],
    ay: y - a.place[1],
    az: z - a.place[2],
    bx: b ? x - b.place[0] : 0,
    by: b ? y - b.place[1] : 0,
    bz: b ? z - b.place[2] : 0,
    vx,
    vy,
    vz,
    // Two directions along the surface.
    tx: 0,
    ty: 0,
    tz: 0,
    ux: 0,
    uy: 0,
    uz: 0,
    friction,
    // The weight and the push so far, for each of the three directions.
    normalMass: 0,
    tangentMass: 0,
    sideMass: 0,
    normalPush: 0,
    tangentPush: 0,
    sidePush: 0,
    goal: 0, // the speed at which they should part
    hit: 0 // how hard they met
  };
  if (Math.abs(nz) > 0.7) {
    const size = Math.hypot(nx, nz);
    contact.tx = nz / size;
    contact.tz = -nx / size;
  } else {
    const size = Math.hypot(nx, ny);
    contact.tx = -ny / size;
    contact.ty = nx / size;
  }
  contact.ux = ny * contact.tz - nz * contact.ty;
  contact.uy = nz * contact.tx - nx * contact.tz;
  contact.uz = nx * contact.ty - ny * contact.tx;
  contact.normalMass = massAlong(contact, nx, ny, nz);
  contact.tangentMass = massAlong(contact, contact.tx, contact.ty, contact.tz);
  contact.sideMass = massAlong(contact, contact.ux, contact.uy, contact.uz);
  const radius = b ? Math.min(a.radius, b.radius) : a.radius;
  const speed = speedAlong(contact, nx, ny, nz);
  const allowed = 0.012 * radius;
  if (depth < 0) contact.goal = depth * STEPS;
  else if (depth > allowed) contact.goal = Math.min(0.16 * (depth - allowed) * STEPS, 5 * radius);
  if (speed < -1.6 * radius && depth - speed / STEPS > 0) {
    contact.goal = Math.max(contact.goal, -bounce * speed);
    contact.hit = -speed / radius;
  }
  contacts.push(contact);
}

// Gives a body a push (jx, jy, jz) at one of its points.
function pushBody(body, x, y, z, jx, jy, jz) {
  const { velocity, spin } = body;
  velocity[0] += jx * body.pushFlat;
  velocity[1] += jy * body.pushFlat;
  velocity[2] += jz * body.pushUp;
  spin[0] += (y * jz - z * jy) * body.spinOver;
  spin[1] += (z * jx - x * jz) * body.spinOver;
  spin[2] += (x * jy - y * jx) * body.spinFlat;
}

// Pushes two touching bodies apart along a direction, or one body away from the table.
function pushApart(contact, x, y, z, j) {
  const { b } = contact;
  pushBody(contact.a, contact.ax, contact.ay, contact.az, x * j, y * j, z * j);
  if (b) pushBody(b, contact.bx, contact.by, contact.bz, -x * j, -y * j, -z * j);
}

/**
 * Settles all contacts of one step: what touches may not go deeper, and friction holds it.
 * @param {object[]} contacts
 */
export function settle(contacts) {
  for (let round = 0; round < ROUNDS; round++) {
    for (const contact of contacts) {
      const { nx, ny, nz, tx, ty, tz, ux, uy, uz } = contact;
      const before = contact.normalPush;
      const needed = (contact.goal - speedAlong(contact, nx, ny, nz)) * contact.normalMass;
      contact.normalPush = Math.max(0, before + needed);
      pushApart(contact, nx, ny, nz, contact.normalPush - before);
      const most = contact.friction * contact.normalPush;
      const along = contact.tangentPush;
      const aside = contact.sidePush;
      contact.tangentPush = clamp(along - speedAlong(contact, tx, ty, tz) * contact.tangentMass, -most, most);
      pushApart(contact, tx, ty, tz, contact.tangentPush - along);
      contact.sidePush = clamp(aside - speedAlong(contact, ux, uy, uz) * contact.sideMass, -most, most);
      pushApart(contact, ux, uy, uz, contact.sidePush - aside);
    }
  }
}

// The face of a that b is farthest in front of, or null when a gap between them is wider than the margin.
function frontFace(a, b, dx, dy, dz, margin) {
  const { normals, hull } = a;
  const { points } = b;
  let widest = -Infinity;
  let at = -1;
  for (let i = 0; i < hull.faces.length; i++) {
    const x = normals[i * 3];
    const y = normals[i * 3 + 1];
    const z = normals[i * 3 + 2];
    const away = dx * x + dy * y + dz * z;
    if (away <= 0) continue;
    let low = Infinity;
    for (let k = 0; k < points.length; k += 3) {
      const s = points[k] * x + points[k + 1] * y + points[k + 2] * z;
      if (s < low) low = s;
    }
    const gap = away + low - hull.faces[i].distance * a.radius;
    if (gap > margin) return null;
    if (gap > widest) {
      widest = gap;
      at = i;
    }
  }
  return { gap: widest, at };
}

// The place in a list of points or normals that lies lowest along a direction.
function lowestAlong(list, nx, ny, nz) {
  let low = Infinity;
  let at = 0;
  for (let i = 0; i < list.length; i += 3) {
    const s = list[i] * nx + list[i + 1] * ny + list[i + 2] * nz;
    if (s < low) {
      low = s;
      at = i;
    }
  }
  return at;
}

// Cuts an outline to the shape of a face: what stands out over its sides goes. All places are seen from the
// middle of the body that has the face.
function cutToFace(outline, { points }, ring, nx, ny, nz) {
  let left = outline;
  for (let k = 0; k < ring.length && left.length; k++) {
    const from = ring[k] * 3;
    const to = ring[(k + 1) % ring.length] * 3;
    const x = points[from];
    const y = points[from + 1];
    const z = points[from + 2];
    const ex = points[to] - x;
    const ey = points[to + 1] - y;
    const ez = points[to + 2] - z;
    // The way out over this side.
    const cx = ey * nz - ez * ny;
    const cy = ez * nx - ex * nz;
    const cz = ex * ny - ey * nx;
    const outside = p => (p[0] - x) * cx + (p[1] - y) * cy + (p[2] - z) * cz;
    const kept = [];
    for (let i = 0; i < left.length; i++) {
      const p = left[i];
      const q = left[(i + 1) % left.length];
      const u = outside(p);
      const v = outside(q);
      if (u <= 0) kept.push(p);
      if ((u < 0 && v > 0) || (u > 0 && v < 0)) {
        const t = u / (u - v);
        kept.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]);
      }
    }
    left = kept;
  }
  return left;
}

// Dice at rest hold on to each other better than dice that slide.
const frictionOf = (a, b) => (a.isObstacle || b.isObstacle || (a.calm && b.calm) ? GRIP : SLIP);

/**
 * Finds where two solids touch: the face that meets the other squarely is cut to the shape of the first.
 * @param {object[]} contacts the list to add to
 * @param {Body} a
 * @param {Body} b
 */
export function touchEachOther(contacts, a, b) {
  const dx = b.place[0] - a.place[0];
  const dy = b.place[1] - a.place[1];
  const dz = b.place[2] - a.place[2];
  const reach = a.radius + b.radius;
  const margin = 0.06 * Math.min(a.radius, b.radius);
  if (dx * dx + dy * dy + dz * dz > reach * reach) return;
  const frontOfA = frontFace(a, b, dx, dy, dz, margin);
  if (!frontOfA) return;
  const frontOfB = frontFace(b, a, -dx, -dy, -dz, margin);
  if (!frontOfB) return;
  const isFaceOfA = frontOfA.gap >= frontOfB.gap - 0.01 * a.radius;
  const owner = isFaceOfA ? a : b;
  const other = isFaceOfA ? b : a;
  const at = isFaceOfA ? frontOfA.at : frontOfB.at;
  const face = owner.hull.faces[at];
  const nx = owner.normals[at * 3];
  const ny = owner.normals[at * 3 + 1];
  const nz = owner.normals[at * 3 + 2];
  const ox = other.place[0] - owner.place[0];
  const oy = other.place[1] - owner.place[1];
  const oz = other.place[2] - owner.place[2];
  const { points } = other;
  const cornerAt = i => [points[i] + ox, points[i + 1] + oy, points[i + 2] + oz];
  const top = face.distance * owner.radius;
  const way = isFaceOfA ? -1 : 1;
  const friction = frictionOf(a, b);
  let hasTouched = false;
  const touchAt = p => {
    const gap = p[0] * nx + p[1] * ny + p[2] * nz - top;
    if (gap > margin) return;
    hasTouched = true;
    const [x, y, z] = owner.place;
    touch(contacts, a, b, p[0] + x, p[1] + y, p[2] + z, way * nx, way * ny, way * nz, -gap, friction, BOUNCE);
  };
  const facing = other.hull.faces[lowestAlong(other.normals, nx, ny, nz) / 3];
  const outline = facing.ring.map(i => cornerAt(i * 3));
  cutToFace(outline, owner, face.ring, nx, ny, nz).forEach(touchAt);
  // Edge across edge: the lowest corner will do.
  if (!hasTouched) touchAt(cornerAt(lowestAlong(points, nx, ny, nz)));
}

/**
 * Finds where a body touches the table and the edges of the window, each corner by itself.
 * @param {object[]} contacts the list to add to
 * @param {Body} body
 * @param {{left: number, right: number, bottom: number, top: number}} tray
 */
export function touchTable(contacts, body, { left, right, bottom, top }) {
  const { points, place, radius } = body;
  const near = 0.06 * radius;
  const isHigh = place[2] - radius > near;
  const touchEdge = (x, y, z, nx, ny, depth) =>
    touch(contacts, body, null, x, y, z, nx, ny, 0, depth, SMOOTH, EDGE_BOUNCE);
  for (let i = 0; i < points.length; i += 3) {
    const x = points[i] + place[0];
    const y = points[i + 1] + place[1];
    const z = points[i + 2] + place[2];
    if (!body.isSet && !isHigh && z < near) touch(contacts, body, null, x, y, z, 0, 0, 1, -z, GRIP, BOUNCE);
    if (body.isInsideX && x < left + near) touchEdge(x, y, z, 1, 0, left - x);
    if (body.isInsideX && x > right - near) touchEdge(x, y, z, -1, 0, x - right);
    if (body.isInsideY && y < bottom + near) touchEdge(x, y, z, 0, 1, bottom - y);
    if (body.isInsideY && y > top - near) touchEdge(x, y, z, 0, -1, y - top);
  }
}
