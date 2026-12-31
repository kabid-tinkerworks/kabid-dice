// The number on a face. Red is the ink, green the halo behind it.
uniform sampler2D uPictures;
uniform vec3 uInk;
uniform vec3 uHalo;
uniform float uTopLevel;
uniform float uRest;
varying vec2 vPicture;
varying float vTop;

void paint() {
  vec4 t = texture2D(uPictures, vPicture);
  float ink = t.r;
  float halo = t.g * (1.0 - t.r);
  if (uBack > 0.5) {
    float a = ink * FAR_INK * uAlpha;
    gl_FragColor = blended(mix(uBody, uInk, 0.55) * a, a);
    return;
  }
  float light = LIT + LIGHT_SHARE * max(dot(normalize(vNormal), KEY), 0.0);
  // At rest every number but the one on top steps back.
  float share = mix(1.0, OTHER_INK, uRest * step(vTop, uTopLevel - 0.04));
  float inkAlpha = ink * share;
  float haloAlpha = halo * HALO * share;
  gl_FragColor = blended((uInk * light * inkAlpha + uHalo * haloAlpha) * uAlpha, (inkAlpha + haloAlpha) * uAlpha);
}
