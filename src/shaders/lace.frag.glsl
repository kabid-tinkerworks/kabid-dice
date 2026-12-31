// Filigree in the corners of a face. The red of the picture is the drawing. Seen a little to one side it
// gives light and shade.
uniform sampler2D uPictures;
uniform vec3 uInk;
varying vec2 vPicture;

void paint() {
  float m = texture2D(uPictures, vPicture).r;
  if (m < 0.02) discard;
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vToEye);
  float relief = m - texture2D(uPictures, vPicture + vec2(0.012, 0.016)).r;
  vec3 c = metal(uInk, normalize(N * (uBack > 0.5 ? -1.0 : 1.0) + vec3(-0.45, 0.6, 0.0) * relief), V, vec3(vPicture * 3.0, 0.0)) * (1.0 + 0.75 * relief);
  float a = m * uAlpha * (uBack > 0.5 ? 0.5 : 1.0);
  gl_FragColor = vec4(clamp(c, 0.0, 1.0) * (uBack > 0.5 ? 0.5 : 1.0) * a, a);
}
