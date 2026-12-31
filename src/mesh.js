// The rounded solids for drawing: each solid is made smaller by a radius, then grown back as flat faces,
// round edges and round corners.

import { solidOf, traitsOf } from './solids.js';
import { add, arc, cross, dot, length, scale, unit } from './vectors.js';

// How many steps an edge has, and how many rings a corner.
const DETAILS = { fine: [5, 3], coarse: [2, 1], icon: [1, 1] };

const meshes = {};

// Collects the points and polygons of a mesh. `core` holds the corners of the smaller solid.
class MeshBuilder {
  constructor(core, radius) {
    this.core = core;
    this.radius = radius;
    this.points = [];
    this.normals = [];
    this.polygons = [];
  }

  // Adds a point over a corner and returns its number.
  point(corner, normal) {
    this.points.push(add(this.core[corner], scale(normal, this.radius)));
    this.normals.push(normal);
    return this.points.length - 1;
  }

  // Adds a polygon and turns it so that it faces outward. One without a surface is left out.
  polygon(ids, isFlat) {
    const sum = ids.map(id => this.normals[id]).reduce(add, [0, 0, 0]);
    let surface = [0, 0, 0];
    ids.forEach((id, i) => {
      surface = add(surface, cross(this.points[id], this.points[ids[(i + 1) % ids.length]]));
    });
    if (length(surface) < 1e-12) return;
    const outward = dot(surface, sum) < 0 ? ids.slice().reverse() : ids;
    this.polygons.push({ ids: outward, normal: unit(sum), flat: !!isFlat });
  }
}

// The faces themselves, a little smaller than before.
function addFaces(builder, solid) {
  for (const face of solid.faces) {
    builder.polygon(
      face.ring.map(corner => builder.point(corner, face.normal)),
      true
    );
  }
}

// Which face has the edge from one corner to another, in this direction.
function edgeOwners(solid) {
  const owners = {};
  solid.faces.forEach((face, i) => {
    face.ring.forEach((corner, k) => {
      owners[corner + '>' + face.ring[(k + 1) % face.ring.length]] = i;
    });
  });
  return owners;
}

// A strip around every edge.
function addEdges(builder, solid, owners, steps) {
  for (const { ring, normal } of solid.faces) {
    ring.forEach((from, k) => {
      const to = ring[(k + 1) % ring.length];
      if (from > to) return; // each edge once
      const other = solid.faces[owners[to + '>' + from]].normal;
      let before = null;
      for (let i = 0; i <= steps; i++) {
        const way = arc(normal, other, i / steps);
        const row = [builder.point(from, way), builder.point(to, way)];
        if (before) builder.polygon([before[0], before[1], row[1], row[0]]);
        before = row;
      }
    });
  }
}

// The normals of the faces that meet at a corner, in order around it.
function normalsAround(solid, owners, corner) {
  const first = solid.faces.findIndex(face => face.ring.includes(corner));
  const around = [];
  let at = first;
  do {
    const { ring, normal } = solid.faces[at];
    around.push(normal);
    at = owners[corner + '>' + ring[(ring.indexOf(corner) - 1 + ring.length) % ring.length]];
  } while (at !== first);
  return around;
}

// A cap of rings over every corner.
function addCorners(builder, solid, owners, steps, rings) {
  solid.corners.forEach((_, corner) => {
    const around = normalsAround(solid, owners, corner);
    const rim = [];
    around.forEach((normal, i) => {
      for (let k = 0; k < steps; k++) rim.push(arc(normal, around[(i + 1) % around.length], k / steps));
    });
    const mean = unit(rim.reduce(add, [0, 0, 0]));
    const tip = builder.point(corner, mean);
    let inner = null;
    for (let r = 1; r <= rings; r++) {
      const ring = rim.map(way => builder.point(corner, arc(mean, way, r / rings)));
      ring.forEach((id, i) => {
        const next = (i + 1) % ring.length;
        builder.polygon(inner ? [inner[i], id, ring[next], inner[next]] : [tip, id, ring[next]]);
      });
      inner = ring;
    }
  });
}

/**
 * The rounded solid of a kind. Made once.
 * @param {string|number} kind
 * @param {string} detail fine, coarse or icon
 * @returns {{points: number[][], normals: number[][], polygons: object[], faces: object[]}}
 */
export function meshOf(kind, detail) {
  const key = kind + detail;
  if (meshes[key]) return meshes[key];
  const solid = solidOf(kind);
  const [steps, rings] = DETAILS[detail];
  const radius = traitsOf(kind).rounding * solid.innerRadius;
  const shrink = 1 - radius / solid.innerRadius;
  const builder = new MeshBuilder(
    solid.corners.map(corner => scale(corner, shrink)),
    radius
  );
  const owners = edgeOwners(solid);
  addFaces(builder, solid);
  addEdges(builder, solid, owners, steps);
  addCorners(builder, solid, owners, steps, rings);
  const faces = solid.faces.map(({ normal, labels }) => ({
    normal,
    labels: labels.map(label =>
      Object.assign({}, label, {
        center: add(scale(label.center, shrink), scale(normal, radius)),
        size: label.size * shrink
      })
    )
  }));
  meshes[key] = { points: builder.points, normals: builder.normals, polygons: builder.polygons, faces };
  return meshes[key];
}
