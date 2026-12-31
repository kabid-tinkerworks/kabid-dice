// Where the numbers stand on the faces of a solid, and how large they are.

import { CELL } from './digits.js';
import { edgeValue } from './prism.js';
import { add, cross, dot, length, meanAlong, middle, scale, subtract, unit } from './vectors.js';

// How many places are tried when a number slides along its reading direction.
const TRIES = 80;

// How tall a number may be, as a share of twice the distance from the middle to the sides.
const heightShare = shape => (shape === 4 ? 0.62 : shape === 6 ? 0.5 : 0.56);

// The places a number is tried at, from one end of its slide to the other.
const slideAt = (slide, i) => slide * (i / (TRIES / 2) - 1);

// The sides of an outline in the plane, each as its inward normal and a point on it.
function sidesOf(outline) {
  const x = meanAlong(outline, 0);
  const y = meanAlong(outline, 1);
  return outline.map((from, i) => {
    const to = outline[(i + 1) % outline.length];
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const size = Math.hypot(dx, dy);
    const inward = -dy * (x - from[0]) + dx * (y - from[1]) < 0 ? -1 : 1;
    return { x: (-dy / size) * inward, y: (dx / size) * inward, from };
  });
}

// Makes a function that gives the largest cell for a number at a place on its slide: one that keeps the room
// it needs inside the outline. Without any room it gives −1.
function cellSizes(outline, room, margin) {
  const [left, right, bottom, top] = room;
  const corners = [
    [left, bottom],
    [right, bottom],
    [right, top],
    [left, top]
  ];
  const sides = sidesOf(outline);
  return t => {
    let size = Infinity;
    for (const side of sides) {
      const free = -side.x * side.from[0] + side.y * (t - side.from[1]) - margin;
      for (const corner of corners) {
        const reach = side.x * corner[0] + side.y * corner[1];
        if (reach < 0) size = Math.min(size, free / -reach);
        else if (free < 0) size = -1;
      }
    }
    return size;
  };
}

// The place on the slide where the cell can be largest.
function bestPlace(sizeAt, slide) {
  let best = { size: -1, t: 0 };
  for (let i = 0; i <= TRIES; i++) {
    const t = slideAt(slide, i);
    const size = sizeAt(t);
    if (size > best.size + 1e-12) best = { size, t };
  }
  return best;
}

// A number that does not need all the room stands in the middle of the places where it fits.
function calmPlace(sizeAt, slide, size, fallback) {
  const free = [];
  for (let i = 0; i <= TRIES; i++) {
    const t = slideAt(slide, i);
    if (sizeAt(t) >= size) free.push(t);
  }
  if (!free.length) return fallback;
  const first = free[0];
  const last = free[free.length - 1];
  return first <= 0 && last >= 0 ? 0 : (first + last) / 2;
}

// The distance from the middle of a face to its nearest side.
function distanceToSides(points, center) {
  const distances = points.map((point, i) => {
    const side = unit(subtract(points[(i + 1) % points.length], point));
    const away = subtract(center, point);
    return length(subtract(away, scale(side, dot(away, side))));
  });
  return Math.min(...distances);
}

/**
 * The numbers of one face. A d4 has three to a face, and the long side of a prism has two.
 * @param {object} solid
 * @param {object} face
 * @param {number[]} room what the widest number of the solid needs, from roomFor()
 * @returns {{text: string, center: number[], up: number[], right: number[], size: number}[]}
 */
export function labelsOf(solid, face, room) {
  const { kind, shape, corners } = solid;
  const { ring, center, normal } = face;
  const points = ring.map(i => corners[i]);
  const inner = distanceToSides(points, center);
  const largest = (heightShare(shape) * 2 * inner) / CELL.height;

  // Puts a text inside an outline, near a place, with its head toward a direction.
  const place = (text, outline, near, toward, slide) => {
    const up = unit(subtract(toward, scale(normal, dot(toward, normal))));
    const right = cross(up, normal);
    const flat = outline.map(point => {
      const way = subtract(point, near);
      return [dot(way, right), dot(way, up)];
    });
    const sizeAt = cellSizes(flat, room, 0.035 * inner);
    const best = bestPlace(sizeAt, slide);
    const size = Math.min(best.size, largest);
    const t = size < best.size ? calmPlace(sizeAt, slide, size, best.t) : best.t;
    return { text, center: add(near, scale(up, t)), up, right, size };
  };

  if (shape === 4) {
    return ring.map((corner, k) => {
      const own = corners[corner];
      const way = subtract(own, center);
      const before = corners[ring[(k + 2) % 3]];
      const after = corners[ring[(k + 1) % 3]];
      const outline = [center, middle(before, own), own, middle(own, after)];
      return place(String(corner + 1), outline, add(center, scale(way, 0.5)), way, length(way) * 0.3);
    });
  }
  if (shape === 'prism' && ring.length === 4) {
    // One number at each long edge, on its feet when that edge is on top. Corner i + 5 is at the far end of
    // corner i.
    const edges = [...new Set(ring.map(i => i % 5))];
    return edges.map((edge, k) => {
      const other = edges[1 - k];
      const near = corners[edge];
      const far = corners[edge + 5];
      const middleOfEdge = middle(near, far);
      const way = subtract(middleOfEdge, center);
      const outline = [near, far, middle(far, corners[other + 5]), middle(near, corners[other])];
      return place(
        String(edgeValue(kind, edge)),
        outline,
        middle(center, middleOfEdge),
        way,
        length(way) * 0.2
      );
    });
  }
  // The number of a d6 has a side above it, that of a d10 the pole, and any other a corner.
  let head = points[0];
  if (shape === 6) head = middle(points[0], points[1]);
  if (shape === 10) head = points.find(point => Math.abs(point[2]) > 0.9);
  return [place(face.text, points, center, subtract(head, center), inner * 0.6)];
}
