// The digits and signs of the dice, drawn as strokes 13 units tall. No font is needed, and no two browsers
// can differ.

export const DIGIT_HEIGHT = 13;

// The width of the pen, and how tall a digit is with the ink around its strokes.
export const PEN = 2.7;
export const INKED_HEIGHT = DIGIT_HEIGHT + PEN;

// Shown on a small die that stands for many.
export const CHECK_MARK = '\u2713';

// Each is [width, path].
export const STROKES = {
  '0': [8, 'M4 0C1.4 0 0 2.6 0 6.5S1.4 13 4 13 8 10.4 8 6.5 6.6 0 4 0Z'],
  '1': [4.4, 'M0 2.7 4.4 0V13'],
  '2': [8, 'M.3 3.3C.5 1.3 2 0 4.1 0 6.3 0 7.7 1.3 7.7 3.3 7.7 6.2 3.8 8.4.2 13H8'],
  '3': [
    8,
    'M.5 1.5C1.4.5 2.6 0 4 0 6.2 0 7.6 1.2 7.6 3 7.6 4.9 6.1 6 3.2 6 6.3 6 8 7.4 8 9.5 8 11.6 6.4 13 4 13 2.3 13 .9 12.4 0 11.3'
  ],
  '4': [8.6, 'M6.2 13V0L0 9.2H8.6'],
  '5': [
    8,
    'M7.3 0H1.5L.9 6C1.8 5.2 2.9 4.9 4 4.9 6.4 4.9 8 6.5 8 8.9 8 11.4 6.3 13 3.9 13 2.3 13 1 12.4 0 11.4'
  ],
  '6': [
    8,
    'M7 1.1C6.3.4 5.4 0 4.4 0 1.5 0 0 2.8 0 7.3 0 11 1.5 13 4 13 6.4 13 8 11.3 8 8.9 8 6.5 6.4 4.9 4.2 4.9 2 4.9.4 6.3 0 8.3'
  ],
  '7': [8, 'M0 0H8L2.9 13'],
  '8': [
    8,
    'M4 6C1.8 6 .5 4.8.5 3 .5 1.2 1.8 0 4 0S7.5 1.2 7.5 3 6.2 6 4 6 0 7.4 0 9.5 1.5 13 4 13 8 11.6 8 9.5 6.5 6 4 6Z'
  ],
  '9': [
    8,
    'M1 11.9C1.7 12.6 2.6 13 3.6 13 6.5 13 8 10.2 8 5.7 8 2 6.5 0 4 0 1.6 0 0 1.7 0 4.1 0 6.5 1.6 8.1 3.8 8.1 6 8.1 7.6 6.7 8 4.7'
  ],
  '+': [8.6, 'M0 6.5H8.6M4.3 2.2V10.8'],
  '−': [8.6, 'M0 6.5H8.6'],
  [CHECK_MARK]: [10, 'M0 7.4 3.6 11.6 10 1.8']
};
