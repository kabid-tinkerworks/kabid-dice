// The shadow under a die, with the light that comes through the glass.
precision mediump float;
uniform vec3 uBody;
uniform float uAlpha;
uniform float uLift;
varying vec2 vCorner;

void main() {
  float d = length(vCorner);
  if (d > 1.0) discard;
  float shade = (1.0 - d * d) * 0.34 * uAlpha;
  float light = smoothstep(0.62, 0.0, length(vCorner - vec2(-0.12, -0.18))) * (1.0 - uLift) * 0.30 * uAlpha;
  vec3 rgb = clamp(uBody * light * 1.6, 0.0, 1.0);
  gl_FragColor = vec4(rgb, max(shade, max(rgb.r, max(rgb.g, rgb.b))));
}
