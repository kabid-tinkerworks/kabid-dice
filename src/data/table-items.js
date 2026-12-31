// The things on the table that are not dice: the glass vase, the book and the rock. All sizes are shares of a
// unit that grows with the dice.

// The wall of the vase as the dice inside feel it: [height, radius] from the foot to the lip.
export const VASE_WALL = [
  [0, 0.5],
  [0.06, 0.6],
  [0.4, 0.79],
  [0.95, 0.95],
  [1.35, 0.92],
  [1.85, 0.72],
  [2.15, 0.6],
  [2.35, 0.58],
  [2.7, 0.7]
];

// The vase as it is drawn, a little outside that wall: the foot as [radius, height], then points of the wall
// as [height, radius], with a smooth line through them.
export const VASE_FOOT = [
  [0, 0],
  [0.5, 0],
  [0.58, 0.05],
  [0.64, 0.1]
];
export const VASE_PROFILE = [
  [0.1, 0.64],
  [0.55, 0.92],
  [0.98, 1.02],
  [1.4, 0.95],
  [1.85, 0.76],
  [2.2, 0.655],
  [2.4, 0.655],
  [2.7, 0.79]
];
export const VASE_HEIGHT = 2.7;

// How long the vase is shaken, tipped and poured out, and how long it takes to go, in milliseconds.
export const VASE_TIMES = { shake: 820, tip: 640, pour: 640, away: 300 };

// The book: half its length, width and height.
export const BOOK_SIZE = [2.25, 1.6, 0.31];

// How deep the rock lies in the table.
export const ROCK_SUNK = 0.3;

// Colors as red, green and blue from 0 to 1.
export const VASE_GLASS = [0.1, 0.42, 0.52];
export const GILT = [0.8, 0.58, 0.24];
export const BOOK_COVER = [0.42, 0.1, 0.11];
export const BOOK_PAGES = [0.9, 0.83, 0.66];
