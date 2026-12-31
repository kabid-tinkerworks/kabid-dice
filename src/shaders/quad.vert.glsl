// A flat square around a point of the screen, for shadows and for the stroke through a die.
attribute vec2 aCorner;
uniform vec2 uCenter;
uniform vec2 uSize;
uniform vec2 uView;
uniform float uLevel;
varying vec2 vCorner;

void main() {
  vec2 s = uCenter + aCorner * uSize;
  vCorner = aCorner;
  gl_Position = vec4(s.x / uView.x * 2.0 - 1.0, 1.0 - s.y / uView.y * 2.0, uLevel, 1.0);
}
