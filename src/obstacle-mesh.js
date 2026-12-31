// The book and the rock as triangles, in units that grow with the dice, from the table up.

import { BOOK_COVER, BOOK_PAGES, BOOK_SIZE, GILT } from './data/table-items.js';
import { obstacleHull } from './obstacles.js';
import { TAU } from './util.js';
import { UP, cross, scale, subtract, unit } from './vectors.js';
import { speckle } from './wraps.js';

/** What a surface is made of. The shader obstacle.frag.glsl counts on these numbers. */
export const MATERIALS = { leather: 0, gold: 1, pages: 2, stone: 3 };

const [HALF_LENGTH, HALF_WIDTH, HALF_HEIGHT] = BOOK_SIZE;
const HEIGHT = 2 * HALF_HEIGHT;
const COVER = 0.09; // how thick it is
const GILT_LEVEL = HEIGHT + 0.012; // the gold lies on top of the cover

// Collects triangles, each as its corners, its normal, its color and its material.
class MeshBuilder {
  constructor() {
    this.triangles = [];
  }

  // Adds a flat outline.
  add(points, color, material, normal) {
    const [a, b, c] = points;
    const own = normal || unit(cross(subtract(b, a), subtract(c, a)));
    for (let i = 1; i < points.length - 1; i++) {
      this.triangles.push({ points: [a, points[i], points[i + 1]], normal: own, color, material });
    }
  }

  // Adds a box without its bottom.
  addBox([x0, x1], [y0, y1], [z0, z1], color, material) {
    const corners = [];
    for (const z of [z0, z1]) for (const y of [y0, y1]) for (const x of [x0, x1]) corners.push([x, y, z]);
    for (const side of [
      [4, 5, 7, 6],
      [0, 1, 5, 4],
      [3, 2, 6, 7],
      [2, 0, 4, 6],
      [1, 3, 7, 5]
    ]) {
      this.add(
        side.map(i => corners[i]),
        color,
        material
      );
    }
  }

  // Adds gold on the cover, from places as [x, y].
  addGilt(places, normal) {
    this.add(
      places.map(([x, y]) => [x, y, GILT_LEVEL]),
      GILT,
      MATERIALS.gold,
      normal
    );
  }
}

// The rock: its solid, with moss on some of the faces that look up.
function buildRock(mesh) {
  const { corners, faces, size } = obstacleHull('rock');
  faces.forEach(({ ring, normal }, i) => {
    const hasMoss = normal[2] > 0.45 && speckle(i, 3, 9) > 0.42;
    const shade = 0.9 + 0.25 * speckle(i, 5, 9);
    const color = hasMoss
      ? [0.3 * shade, 0.4 * shade, 0.2 * shade]
      : [0.5 * shade, 0.49 * shade, 0.47 * shade];
    mesh.add(
      ring.map(corner => scale(corners[corner], size)),
      color,
      MATERIALS.stone,
      normal
    );
  });
}

// The round spine of the book.
function addSpine(mesh) {
  const steps = 6;
  const pointAt = step => {
    const angle = Math.PI * (step / steps - 0.5);
    return [-HALF_LENGTH + 0.1 - Math.cos(angle) * 0.1, HALF_HEIGHT + Math.sin(angle) * HALF_HEIGHT];
  };
  for (let i = 0; i < steps; i++) {
    const [x0, z0] = pointAt(i);
    const [x1, z1] = pointAt(i + 1);
    mesh.add(
      [
        [x0, HALF_WIDTH, z0],
        [x0, -HALF_WIDTH, z0],
        [x1, -HALF_WIDTH, z1],
        [x1, HALF_WIDTH, z1]
      ],
      BOOK_COVER,
      MATERIALS.leather
    );
  }
}

// The gold frame on the cover and the gold corners.
function addFrame(mesh) {
  const x = HALF_LENGTH - 0.24;
  const y = HALF_WIDTH - 0.24;
  const width = 0.045;
  const left = -x + 0.12;
  const addBar = (x0, x1, y0, y1) =>
    mesh.addGilt([
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1]
    ]);
  addBar(left, x, -y, -y + width);
  addBar(left, x, y - width, y);
  addBar(left, left + width, -y, y);
  addBar(x - width, x, -y, y);
  for (const side of [1, -1]) {
    const tip = [HALF_LENGTH, side * HALF_WIDTH];
    const inward = [HALF_LENGTH - 0.5, side * HALF_WIDTH];
    const along = [HALF_LENGTH, side * (HALF_WIDTH - 0.5)];
    mesh.addGilt(side > 0 ? [tip, inward, along] : [tip, along, inward], UP);
  }
}

// A die of twenty sides in gold lines, in the middle of the cover.
function addEmblem(mesh) {
  const middle = 0.06;
  const addRing = (count, outer, inner, offset) => {
    const pointAt = (step, radius) => {
      const angle = (step / count + offset) * TAU;
      return [Math.cos(angle) * radius + middle, Math.sin(angle) * radius];
    };
    for (let i = 0; i < count; i++) {
      mesh.addGilt([pointAt(i, inner), pointAt(i, outer), pointAt(i + 1, outer), pointAt(i + 1, inner)], UP);
    }
  };
  addRing(6, 0.82, 0.76, 1 / 12);
  addRing(3, 0.5, 0.42, 0.25);
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3 + 0.25) * TAU;
    const pointAt = (x, y) => [
      Math.cos(angle) * y - Math.sin(angle) * x + middle,
      Math.sin(angle) * y + Math.cos(angle) * x
    ];
    mesh.addGilt([pointAt(-0.03, 0.46), pointAt(-0.03, 0.8), pointAt(0.03, 0.8), pointAt(0.03, 0.46)], UP);
  }
}

// The book: two covers with the pages between them, the spine and the gold.
function buildBook(mesh) {
  const { leather, pages } = MATERIALS;
  const whole = [-HALF_WIDTH, HALF_WIDTH];
  mesh.addBox([-HALF_LENGTH, HALF_LENGTH], whole, [0, COVER], BOOK_COVER, leather);
  mesh.addBox(
    [-HALF_LENGTH + 0.06, HALF_LENGTH - 0.12],
    [-HALF_WIDTH + 0.1, HALF_WIDTH - 0.1],
    [COVER, HEIGHT - COVER],
    BOOK_PAGES,
    pages
  );
  mesh.addBox([-HALF_LENGTH + 0.1, HALF_LENGTH], whole, [HEIGHT - COVER, HEIGHT], BOOK_COVER, leather);
  addSpine(mesh);
  addFrame(mesh);
  addEmblem(mesh);
}

const meshes = {};

/**
 * The triangles of the book or the rock. Made once.
 * @param {string} kind book or rock
 * @returns {{points: number[][], normal: number[], color: number[], material: number}[]}
 */
export function obstacleMesh(kind) {
  if (meshes[kind]) return meshes[kind];
  const mesh = new MeshBuilder();
  if (kind === 'rock') buildRock(mesh);
  else buildBook(mesh);
  meshes[kind] = mesh.triangles;
  return meshes[kind];
}
