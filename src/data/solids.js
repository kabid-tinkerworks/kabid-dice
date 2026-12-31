// The regular solids: their corners, in any size, and the corners of every face in order. solids.js scales
// them and turns the faces outward. The d10 and the prism of the d7 are worked out there.

const GOLDEN = (1 + Math.sqrt(5)) / 2;
const INVERSE = 1 / GOLDEN;

export const REGULAR_SOLIDS = {
  4: {
    corners: [
      [1, 1, 1],
      [-1, -1, 1],
      [-1, 1, -1],
      [1, -1, -1]
    ],
    faces: [
      [1, 0, 2],
      [0, 1, 3],
      [0, 3, 2],
      [1, 2, 3]
    ]
  },
  6: {
    corners: [
      [-1, -1, -1],
      [1, -1, -1],
      [-1, 1, -1],
      [1, 1, -1],
      [-1, -1, 1],
      [1, -1, 1],
      [-1, 1, 1],
      [1, 1, 1]
    ],
    faces: [
      [0, 2, 3, 1],
      [4, 5, 7, 6],
      [0, 1, 5, 4],
      [2, 6, 7, 3],
      [0, 4, 6, 2],
      [1, 3, 7, 5]
    ]
  },
  8: {
    corners: [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
      [0, 0, 1],
      [0, 0, -1]
    ],
    faces: [
      [0, 2, 4],
      [0, 4, 3],
      [0, 3, 5],
      [0, 5, 2],
      [1, 3, 4],
      [1, 4, 2],
      [1, 2, 5],
      [1, 5, 3]
    ]
  },
  12: {
    corners: [
      [0, INVERSE, GOLDEN],
      [0, INVERSE, -GOLDEN],
      [0, -INVERSE, GOLDEN],
      [0, -INVERSE, -GOLDEN],
      [GOLDEN, 0, INVERSE],
      [GOLDEN, 0, -INVERSE],
      [-GOLDEN, 0, INVERSE],
      [-GOLDEN, 0, -INVERSE],
      [INVERSE, GOLDEN, 0],
      [INVERSE, -GOLDEN, 0],
      [-INVERSE, GOLDEN, 0],
      [-INVERSE, -GOLDEN, 0],
      [1, 1, 1],
      [1, 1, -1],
      [1, -1, 1],
      [1, -1, -1],
      [-1, 1, 1],
      [-1, 1, -1],
      [-1, -1, 1],
      [-1, -1, -1]
    ],
    faces: [
      [2, 14, 4, 12, 0],
      [15, 9, 11, 19, 3],
      [16, 10, 17, 7, 6],
      [6, 7, 19, 11, 18],
      [6, 18, 2, 0, 16],
      [18, 11, 9, 14, 2],
      [1, 17, 10, 8, 13],
      [1, 13, 5, 15, 3],
      [13, 8, 12, 4, 5],
      [5, 4, 14, 9, 15],
      [0, 12, 8, 10, 16],
      [3, 19, 7, 17, 1]
    ]
  },
  20: {
    corners: [
      [-1, GOLDEN, 0],
      [1, GOLDEN, 0],
      [-1, -GOLDEN, 0],
      [1, -GOLDEN, 0],
      [0, -1, GOLDEN],
      [0, 1, GOLDEN],
      [0, -1, -GOLDEN],
      [0, 1, -GOLDEN],
      [GOLDEN, 0, -1],
      [GOLDEN, 0, 1],
      [-GOLDEN, 0, -1],
      [-GOLDEN, 0, 1]
    ],
    faces: [
      [0, 11, 5],
      [0, 5, 1],
      [0, 1, 7],
      [0, 7, 10],
      [0, 10, 11],
      [1, 5, 9],
      [5, 11, 4],
      [11, 10, 2],
      [10, 7, 6],
      [7, 1, 8],
      [3, 9, 4],
      [3, 4, 2],
      [3, 2, 6],
      [3, 6, 8],
      [3, 8, 9],
      [4, 9, 5],
      [2, 4, 11],
      [6, 2, 10],
      [8, 6, 7],
      [9, 8, 1]
    ]
  }
};
