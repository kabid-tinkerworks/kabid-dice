// What the kit accepts and how much of it.

// The dice of the short notation. All of them have a solid of their own, a d100 being two.
export const SIDES = [4, 6, 8, 10, 12, 20, 100];

// Stands for the sides of a fate die, which shows −1, 0 or 1.
export const FATE = 'F';

export const MAX_DICE = 1000; // in one roll
export const MAX_SIDES = 1000;
export const MAX_TERMS = 40;
export const MAX_NUMBER = 1e6;
export const MAX_LENGTH = 2000; // characters, room for any roll of 40 terms, however it is written
export const MAX_ROLLS = 12; // thrown at once by rollAll()
export const MAX_EXTRA = 100; // dice that one exploding or rerolled die can add
export const MAX_ANIMATED = 50; // large dice on screen, a d100 being two
export const MAX_SINGLE = 20; // a larger pool in text shares one small die, and is told by its sum
export const MAX_IN_TEXT = 100; // a larger pool in text is left as text
