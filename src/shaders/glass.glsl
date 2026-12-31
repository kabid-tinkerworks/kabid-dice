// What all parts of a die share. KEY is the direction of the light.
precision mediump float;
uniform vec3 uBody;
uniform float uAlpha;
uniform float uBack;
varying vec3 vNormal;
varying vec3 vToEye;

// A color with its alpha worked in. The alpha is never less than the light, or the light would be lost on a
// white page.
vec4 blended(vec3 rgb, float a) {
  rgb = clamp(rgb, 0.0, 1.0);
  return vec4(rgb, clamp(max(a, max(rgb.r, max(rgb.g, rgb.b))), 0.0, 1.0));
}
