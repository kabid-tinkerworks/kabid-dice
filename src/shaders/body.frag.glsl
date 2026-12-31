// The glass of a die, with its wrap, its cut and the metal on its edges.
uniform vec3 uGlow;
uniform float uFrost;
uniform sampler2D uWrap;
uniform float uWrapScale;
uniform vec4 uTrim;
uniform float uPixel;
uniform float uFacets;
varying vec3 vPosition;
varying vec3 vOwnNormal;
varying float vRim;

// Light broken by planes inside the stone: flat patches with sharp sides that change as the die turns.
float shards(vec3 q) {
  float s = 0.0;
  s += sign(dot(q, vec3(0.62, 0.41, 0.67)) - 0.12);
  s -= sign(dot(q, vec3(-0.35, 0.86, 0.37)) - 0.2) * 0.9;
  s += sign(dot(q, vec3(0.81, -0.52, 0.27)) + 0.16) * 0.8;
  s -= sign(dot(q, vec3(0.12, -0.31, 0.94)) - 0.05) * 0.8;
  s += sign(dot(q, vec3(-0.71, -0.63, 0.31)) - 0.28) * 0.7;
  s -= sign(dot(q, vec3(0.45, 0.18, -0.87)) - 0.33) * 0.7;
  s += sign(dot(q, vec3(-0.9, 0.3, -0.31)) + 0.05) * 0.6;
  return clamp(0.5 + s / 6.0, 0.0, 1.0);
}

// The wrap, laid on from three sides and blended where they meet.
vec4 wrapColor() {
  vec3 b = pow(abs(normalize(vOwnNormal)), vec3(6.0));
  b /= b.x + b.y + b.z;
  return texture2D(uWrap, vPosition.zy * 0.5 * uWrapScale + 0.5) * b.x + texture2D(uWrap, vPosition.xz * 0.5 * uWrapScale + 0.5) * b.y + texture2D(uWrap, vPosition.xy * 0.5 * uWrapScale + 0.5) * b.z;
}

// The far side of the die, seen from inside.
vec4 farSide(vec3 N, vec3 V, float trim) {
  float through = 0.6 + 0.4 * clamp(0.4 - dot(N, KEY), 0.0, 1.0);
  vec3 deep = uBody * uBody * 1.5 + uBody * 0.28 + uGlow * 0.9;
  float a = (0.36 + 0.2 * uFrost) * uAlpha;
  if (uFacets > 0.0) {
    float s = shards(vPosition * 1.25 + 0.2);
    deep *= mix(1.0, 0.3 + 1.7 * s * s, uFacets);
    a = mix(a, 0.72 * uAlpha, uFacets);
  }
  vec4 glass = blended(deep * through * a, a);
  if (trim > 0.0) glass = mix(glass, vec4(metal(uTrim.rgb, -N, V, vPosition) * 0.5, 1.0) * 0.85 * uAlpha, trim);
  return glass;
}

// The side toward the eye.
vec4 nearSide(vec3 N, vec3 V, vec4 wrap, float trim) {
  float c = max(dot(N, V), 0.0);
  float mirror = 0.06 + 0.94 * pow(1.0 - c, 3.0);
  vec3 room = studio(reflect(-V, N));
  vec3 T = refract(-V, N, 0.66);
  float k = sin(T.x * 9.0 + T.y * 4.0 + 0.7) * sin(T.y * 7.0 - T.z * 5.0 + 1.3) * sin(T.z * 6.0 + T.x * 3.0 + 2.1);
  float caustic = k * k * (1.0 - 0.7 * uFrost);
  float light = max(dot(N, KEY), 0.0);
  vec3 body = uBody * (0.34 + 0.36 * light + 0.75 * caustic) + vec3(0.35 * caustic * caustic) + uGlow * (0.6 + 0.4 * c);
  float shine = pow(max(dot(N, normalize(KEY + V)), 0.0), 140.0) * 1.8 + pow(max(dot(N, normalize(normalize(vec3(0.7, -0.35, 0.6)) + V)), 0.0), 48.0) * 0.3;
  if (uFacets > 0.0) {
    float s = shards(vPosition + T * 0.55);
    float glint = s * shards(vPosition.zxy * 1.4 - T * 0.8);
    vec3 stone = uBody * (0.16 + 0.75 * s * s + 0.35 * light) + mix(uBody, vec3(1.0), 0.35) * pow(glint, 2.5) * 1.5;
    body = mix(body, stone + uGlow * 0.4, uFacets);
  }
  float solid = mix(0.22 + 0.2 * (1.0 - c) + 0.3 * uFrost + 0.36 * uFacets, 0.98, wrap.a);
  body = mix(body, wrap.rgb * (0.46 + 0.7 * light) + uGlow * 0.15, wrap.a);
  shine *= 1.0 - 0.6 * wrap.a;
  float a = clamp(solid * (1.0 - mirror) + mirror + shine * 0.6, 0.0, 1.0) * uAlpha;
  vec3 rgb = (body * solid * (1.0 - mirror) + uGlow * c * (1.0 - mirror) * 0.5 + room * mirror + vec3(shine)) * uAlpha;
  vec4 face = blended(rgb, a);
  if (trim > 0.0) {
    // The inner side of the band falls away into the stone.
    float fall = smoothstep(uTrim.a * 0.55, uTrim.a, vRim);
    float top = 1.0 - smoothstep(0.0, uTrim.a * 0.35, abs(vRim - uTrim.a * 0.4));
    vec3 gold = metal(uTrim.rgb, normalize(N + vec3(0.0, -0.35 * fall, 0.0)), V, vPosition) * (1.0 - 0.45 * fall) + uTrim.rgb * top * 0.12;
    face = mix(face, vec4(clamp(gold, 0.0, 1.0), 1.0) * uAlpha, trim);
  }
  return face;
}

void paint() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vToEye);
  vec4 wrap = uWrapScale > 0.0 ? wrapColor() : vec4(0.0);
  float trim = uTrim.a > 0.0 ? 1.0 - smoothstep(uTrim.a - uPixel, uTrim.a + uPixel, vRim) : 0.0;
  gl_FragColor = uBack > 0.5 ? farSide(N, V, trim) : nearSide(N, V, wrap, trim);
}
