// The stroke through a die that does not count, from the lower left to the upper right. It is drawn as if by
// hand while uGrow goes from 0 to 1.
precision mediump float;
uniform float uGrow;
uniform float uAlpha;
uniform float uPixel;
varying vec2 vCorner;

void main() {
  vec2 from = vec2(-0.7);
  vec2 way = mix(from, vec2(0.7), uGrow) - from;
  float d = length(vCorner - from - way * clamp(dot(vCorner - from, way) / max(dot(way, way), 0.0001), 0.0, 1.0));
  float line = 1.0 - smoothstep(0.036 - uPixel, 0.036 + uPixel, d);
  float edge = 1.0 - smoothstep(0.066 - uPixel, 0.066 + uPixel, d);
  gl_FragColor = vec4(mix(vec3(0.05, 0.06, 0.08), vec3(1.0, 0.98, 0.94), line), 1.0) * edge * uAlpha;
}
