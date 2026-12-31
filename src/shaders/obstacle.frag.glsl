// The surface of the book and the rock. Materials are 0 leather, 1 gold, 2 pages and 3 stone.
uniform float uAlpha;
uniform float uShadow;
uniform float uFloor;
varying vec3 vNormal;
varying vec3 vPosition;
varying vec3 vColor;
varying float vMaterial;

// The same grain without its edges.
float softGrain(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(grain(i), grain(i + vec3(1, 0, 0)), f.x), mix(grain(i + vec3(0, 1, 0)), grain(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(grain(i + vec3(0, 0, 1)), grain(i + vec3(1, 0, 1)), f.x), mix(grain(i + vec3(0, 1, 1)), grain(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}

void main() {
  if (vPosition.z < uFloor) discard;
  if (uShadow > 0.5) {
    gl_FragColor = vec4(0.0, 0.0, 0.0, uAlpha);
    return;
  }
  vec3 N = normalize(vNormal);
  vec3 c = vColor;
  float light = max(dot(N, KEY), 0.0);
  float glint = pow(max(dot(N, normalize(KEY + vec3(0.0, 0.0, 1.0))), 0.0), 34.0);
  float shine = 0.12;
  if (vMaterial < 0.5) c *= 0.82 + 0.3 * softGrain(vPosition * 26.0);
  else if (vMaterial < 1.5) {
    c *= 0.85 + 0.3 * softGrain(vPosition * 9.0);
    shine = 0.8;
  } else if (vMaterial < 2.5) {
    c *= 0.78 + 0.22 * step(0.5, fract(vPosition.z * 34.0)) + 0.06 * softGrain(vPosition * vec3(4.0, 4.0, 60.0));
    shine = 0.0;
  } else {
    c *= 0.66 + 0.4 * softGrain(vPosition * 5.0) + 0.24 * softGrain(vPosition * 19.0);
    shine = 0.05;
  }
  gl_FragColor = vec4((c * (0.4 + 0.78 * light) + vec3(1.0, 0.92, 0.75) * glint * shine) * uAlpha, uAlpha);
}
