// How large each solid is drawn and how it behaves in a throw.
//
// scale     how large it is drawn, so that all kinds look alike in size
// rounding  how far its edges are rounded, as a share of the distance from the middle to a face
// fit       its size in a throw against its size as drawn. The eye is near, so a die looks larger than it
//           is, and neighbors would seem to overlap if their solids were no larger than drawn.
// inertia   how hard it is to turn, for a solid of even weight and circumradius 1
// glide     how long it keeps its pace when it rolls

export const DIE_TRAITS = {
  4: { scale: 1.5, rounding: 0.22, fit: 0.95, inertia: 0.133, glide: 0.5 },
  6: { scale: 0.94, rounding: 0.17, fit: 1.21, inertia: 0.222, glide: 0.58 },
  8: { scale: 1.04, rounding: 0.21, fit: 1.16, inertia: 0.2, glide: 0.53 },
  10: { scale: 1, rounding: 0.17, fit: 1.19, inertia: 0.25, glide: 0.63 },
  12: { scale: 1, rounding: 0.15, fit: 1.1, inertia: 0.31, glide: 0.7 },
  20: { scale: 1, rounding: 0.15, fit: 1.11, inertia: 0.32, glide: 0.73 },
  prism: { scale: 1.04, rounding: 0.15, fit: 1.17, inertia: 0.24, glide: 0.55 }
};
