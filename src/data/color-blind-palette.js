// The color-blind set: solid faces, a mark for every damage type, and numbers in black or white. The colors
// are adapted from the Okabe–Ito palette for color-blind readers. Whoever changes one checks all three colors
// with simulated vision.

// Each is [face, mark, facet line]. A mark is a path in a box 10 wide and 5 high, drawn above the number in
// all three places: the small dice, the WebGL atlas and the plain canvas.
export const COLOR_BLIND_PALETTE = {
  plain: ['#00134b', '', '#5c688c'],
  acid: ['#2dcc8a', 'M5 0 10 2.5 5 5 0 2.5Z', '#176947'],
  bludgeoning: ['#f28868', 'M2 0H8V5H2Z', '#784333'],
  cold: ['#a0dfff', 'M4 0H6V1.5H9V3.5H6V5H4V3.5H1V1.5H4Z', '#57798b'],
  fire: ['#fab942', 'M0 5 5 0 10 5Z', '#856223'],
  force: ['#59556e', 'M0 0H2V5H0ZM4 0H6V5H4ZM8 0H10V5H8Z', '#aeacb9'],
  lightning: ['#f0ee9e', 'M0 3 6 0V2L10 2 4 5V3Z', '#858458'],
  necrotic: ['#000000', 'M.5 0H3.5L5 1.4 6.5 0H9.5L6.7 2.5 9.5 5H6.5L5 3.6 3.5 5H.5L3.3 2.5Z', '#5d5d5d'],
  piercing: ['#002ab8', 'M0 1.5H5V0L10 2.5 5 5V3.5H0Z', '#529af6'],
  poison: ['#063b29', 'M0 2.5a2 2 0 1 0 4 0 2 2 0 1 0-4 0M6 2.5a2 2 0 1 0 4 0 2 2 0 1 0-4 0', '#67877c'],
  psychic: ['#8e1b5a', 'M0 0H2.5V3H7.5V0H10V5H0Z', '#f275a0'],
  radiant: ['#ffffff', 'M2.5 2.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0', '#909090'],
  slashing: ['#97969c', 'M0 5 3 0H5.5L2.5 5ZM4.5 5 7.5 0H10L7 5Z', '#464649'],
  thunder: ['#371e2f', 'M0 0H10V1.7H0ZM0 3.3H10V5H0Z', '#7f6f7a']
};

// The outlines of the small dice of this set, in a box 24 by 24. They differ even at 24 pixels.
export const COLOR_BLIND_OUTLINES = {
  4: '11,1.6 13,1.6 22.4,22.4 1.6,22.4',
  6: '1.6,1.6 22.4,1.6 22.4,22.4 1.6,22.4',
  8: '6.5,1.6 17.5,1.6 22.4,12 17.5,22.4 6.5,22.4 1.6,12',
  10: '5.5,1.6 18.5,1.6 22.4,13 12,22.4 1.6,13',
  12: '12,1.6 18.6,3.6 22.4,9 22.4,15 18.6,20.4 12,22.4 5.4,20.4 1.6,15 1.6,9 5.4,3.6',
  20: '12,1.6 21.6,5.9 21.6,18.1 12,22.4 2.4,18.1 2.4,5.9',
  100: '6,3 18,3 22.4,7.4 22.4,16.6 18,21 6,21 1.6,16.6 1.6,7.4'
};

// Where the mark and the number stand on each outline. mark is [distance from the top, height]. The number is
// [middle, height, greatest width], first together with a mark, then alone.
export const COLOR_BLIND_LAYOUTS = {
  4: { mark: [16.6, 0.82], marked: [11.25, 7.8, 5.2], alone: [14.6, 10, 7] },
  6: { mark: [3.4, 1], marked: [14.65, 10, 16], alone: [12, 12, 16] },
  8: { mark: [3.4, 1], marked: [14.65, 10, 12], alone: [12, 12, 12] },
  10: { mark: [3.4, 0.82], marked: [12.9, 8.4, 8], alone: [10.8, 12, 8] },
  20: { mark: [5.2, 0.82], marked: [14.6, 8.4, 10.4], alone: [12, 12, 10.4] },
  other: { mark: [5, 0.82], marked: [14.6, 8.4, 12], alone: [12, 12, 12] }
};
