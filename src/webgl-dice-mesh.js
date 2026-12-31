// The dice as triangles for the graphics card: the body, the numbers on it and the ornaments in the corners
// of its faces.

import { meshOf } from './mesh.js';
import { solidOf } from './solids.js';
import { add, centerOf, cross, dot, length, scale, subtract, unit } from './vectors.js';
import { CELLS, cellOfText } from './webgl-pictures.js';
import { createMesh } from './webgl-program.js';

// The two triangles of a square whose first corner has this number.
const squareIds = first => [first, first + 1, first + 2, first, first + 2, first + 3];

// The middle of a face, as far from every side as can be, with its distance to each side and to the nearest.
function heartOf(ring, normal) {
  const sides = ring.map((corner, i) => ({
    corner,
    inward: cross(normal, unit(subtract(ring[(i + 1) % ring.length], corner)))
  }));
  const distancesFrom = point => sides.map(({ corner, inward }) => dot(subtract(point, corner), inward));
  let center = centerOf(ring);
  let step = 0.1;
  for (let i = 0; i < 300; i++) {
    const distances = distancesFrom(center);
    const nearest = Math.min(...distances);
    const next = add(center, scale(sides[distances.indexOf(nearest)].inward, step));
    if (Math.min(...distancesFrom(next)) > nearest) center = next;
    else step *= 0.85;
  }
  const distances = distancesFrom(center);
  return { center, distances, inner: Math.min(...distances) };
}

// Collects the body. Each point has its place, its normal and its distance from the rim of its face, which
// only flat faces have: 0 at the rim and 1 in the middle.
class BodyBuilder {
  constructor({ points, normals }) {
    this.points = [];
    this.ids = [];
    points.forEach((point, i) => this.points.push(...point, ...normals[i], 0));
  }

  // Adds a part of an edge or a corner.
  addRound(ids) {
    for (let i = 1; i < ids.length - 1; i++) this.ids.push(ids[0], ids[i], ids[i + 1]);
  }

  // Adds a flat face as triangles around its middle.
  addFace(ring, normal, { center, distances, inner }) {
    ring.forEach((corner, i) => {
      const first = this.points.length / 7;
      const next = ring[(i + 1) % ring.length];
      this.points.push(...corner, ...normal, 0, ...next, ...normal, 0);
      this.points.push(...center, ...normal, distances[i] / inner);
      this.ids.push(first, first + 1, first + 2);
    });
  }
}

// Lays an ornament into every corner of a face.
function addLace({ points, ids }, ring, normal, { center, inner }) {
  ring.forEach((corner, i) => {
    const toward = other => unit(subtract(other, corner));
    const along = toward(ring[(i + 1) % ring.length]);
    const axis = unit(add(along, toward(ring[(i + ring.length - 1) % ring.length])));
    const side = cross(normal, axis);
    const cosine = dot(along, axis);
    const slope = Math.sqrt(1 - cosine ** 2) / cosine;
    const far = length(subtract(center, corner));
    const reach = Math.max(0.42 * far, far - 0.66 * inner);
    const halfWidth = reach * Math.min(slope, 1.05);
    const raised = add(corner, scale(normal, 0.0008));
    ids.push(...squareIds(points.length / 8));
    for (const [x, y] of [
      [0, -1],
      [1, -1],
      [1, 1],
      [0, 1]
    ]) {
      const place = add(add(raised, scale(axis, x * reach)), scale(side, y * halfWidth));
      points.push(...place, ...normal, x, (y + 1) / 2);
    }
  });
}

// Lays the numbers on a face, a hair above it.
function addLabels({ points, ids }, { normal, labels }) {
  const size = 1 / CELLS;
  const inset = size * 0.01;
  for (const label of labels) {
    if (!label.text) continue;
    const cell = cellOfText(label.text);
    const left = (cell % CELLS) * size;
    const top = Math.floor(cell / CELLS) * size;
    const half = label.size / 2;
    const raised = add(label.center, scale(normal, 0.0015));
    ids.push(...squareIds(points.length / 11));
    for (const [x, y] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1]
    ]) {
      const place = add(raised, add(scale(label.right, x * half), scale(label.up, y * half)));
      points.push(...place, ...normal);
      points.push(
        left + (x < 0 ? inset : size - inset),
        top + (y > 0 ? inset : size - inset),
        ...label.center
      );
    }
  }
}

// Builds everything of one kind of die.
function buildMeshes(gl, kind) {
  const mesh = meshOf(kind, 'fine');
  const { shape } = solidOf(kind);
  const body = new BodyBuilder(mesh);
  const lace = { points: [], ids: [] };
  const decal = { points: [], ids: [] };
  let inner = 1;
  for (const { ids, normal, flat } of mesh.polygons) {
    if (!flat) {
      body.addRound(ids);
      continue;
    }
    const ring = ids.map(id => mesh.points[id]);
    const heart = heartOf(ring, normal);
    ({ inner } = heart);
    body.addFace(ring, normal, heart);
    // Where the numbers stand in the corners there is no room for ornaments.
    const hasNumbersInCorners = shape === 4 || (shape === 'prism' && ring.length === 4);
    if (!hasNumbersInCorners) addLace(lace, ring, normal, heart);
  }
  for (const face of mesh.faces) addLabels(decal, face);
  const surface = [
    ['aPosition', 3],
    ['aNormal', 3]
  ];
  const picture = [...surface, ['aPicture', 2]];
  return {
    inner,
    body: createMesh(gl, [...surface, ['aRim', 1]], body.points, body.ids),
    lace: createMesh(gl, picture, lace.points, lace.ids),
    decal: createMesh(gl, [...picture, ['aLabel', 3]], decal.points, decal.ids)
  };
}

/**
 * The buffers of a kind of die, made once.
 * @param {object} renderer
 * @param {string|number} kind
 * @returns {{inner: number, body: object, lace: object, decal: object}} inner is the distance from the middle
 *   of a face to its nearest side
 */
export function diceMeshOf({ gl, dice }, kind) {
  if (!dice[kind]) dice[kind] = buildMeshes(gl, kind);
  return dice[kind];
}
