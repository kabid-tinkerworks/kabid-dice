// A die of the color-blind set: one plain color, with the number and the mark upright in the middle. With
// uIsLine it paints the edges between the faces, which leave room for both.
precision highp float;
uniform vec3 uBase;
uniform vec3 uInk;
uniform float uIsLine;
uniform vec4 uPlace;
uniform vec2 uCells;
uniform sampler2D uPictures;

// The red and green of a cell of the picture.
vec2 stamp(float cell, vec2 p) {
  vec2 at = vec2(mod(cell, 8.0), floor(cell / 8.0)) + 0.5 + clamp(p, -0.49, 0.49);
  return texture2D(uPictures, at / 8.0).rg;
}

void main() {
  bool hasMark = uCells.y > 0.0;
  float numberAt = hasMark ? 0.22 : 0.0;
  vec2 p = (gl_FragCoord.xy - uPlace.xy) * vec2(1.0, -1.0) / uPlace.z;
  vec2 number = stamp(uCells.x, (p - vec2(0.0, numberAt)) / 1.32);
  if (uIsLine > 0.5) {
    // Cells 10 to 28 hold numbers of two digits.
    float pad = uCells.x >= 10.0 && uCells.x < 29.0 ? 0.44 : 0.22;
    bool isBehindNumber = abs(p.x) < pad && abs(p.y - numberAt) < 0.39;
    bool isBehindMark = hasMark && abs(p.x) < 0.5 && abs(p.y + 0.49) < 0.28;
    if (isBehindNumber || number.g > 0.05 || isBehindMark) discard;
    gl_FragColor = vec4(uBase, 1.0) * uPlace.w;
    return;
  }
  float ink = number.r;
  if (hasMark) ink = max(ink, stamp(uCells.y, (p + vec2(0.0, 0.49)) / 0.88).r);
  gl_FragColor = vec4(mix(uBase, uInk, ink), 1.0) * uPlace.w;
}
