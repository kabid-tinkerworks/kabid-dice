// Tinted glass with painted bands and leaves.
varying vec3 vPosition;
varying vec3 vOwnNormal;

void main() {
  vec3 N = normalize(vNormal) * (uBack > 0.5 ? -1.0 : 1.0);
  vec3 V = normalize(vToEye);
  float turn = atan(vPosition.y, vPosition.x);
  float z = vPosition.z;
  float c = clamp(dot(N, V), 0.0, 1.0);
  float gold = max(max(step(2.6, z), step(abs(z - 2.16), 0.045)), max(step(abs(z - 1.42), 0.022), step(abs(z - 0.6), 0.022)));
  gold = max(gold, step(z, 0.1));
  float leaf = step(abs(z - 1.01 - 0.2 * sin(turn * 7.0)), 0.035) + step(length(vec2(fract(turn * 7.0 / 6.2832 + 0.25) - 0.5, (z - 1.01) * 1.1)), 0.075) + step(length(vec2(fract(turn * 7.0 / 6.2832 + 0.75) - 0.5, (z - 1.01) * 1.1)), 0.075);
  leaf = clamp(leaf, 0.0, 1.0) * step(0.64, z) * step(z, 1.38);
  float light = max(dot(N, KEY), 0.0);
  float shine = pow(max(dot(N, normalize(KEY + V)), 0.0), 60.0);
  float rim = pow(1.0 - c, 2.2);
  vec3 color = uBody * (0.45 + 0.75 * light) + vec3(0.5, 0.75, 0.8) * rim * 0.35;
  float a = mix(0.2 + 0.55 * rim, 0.34, uBack);
  vec3 paint = mix(vec3(0.95, 0.9, 0.78), vec3(0.86, 0.62, 0.24), gold) * (0.4 + 0.75 * light) * (uBack > 0.5 ? 0.6 : 1.0) + vec3(1.0, 0.85, 0.55) * gold * shine * 0.6;
  float on = max(gold, leaf * 0.85);
  color = mix(color, paint, on);
  a = mix(a, uBack > 0.5 ? 0.75 : 0.94, on);
  color += vec3(shine * (1.0 - uBack) * 0.9);
  a = clamp(a + shine * 0.7 * (1.0 - uBack), 0.0, 1.0);
  gl_FragColor = blended(color * a * uAlpha, a * uAlpha);
}
