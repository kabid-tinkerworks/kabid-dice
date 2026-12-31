// Places a point of a solid on the screen. With DECAL it is a point of a number or an ornament on a face.
attribute vec3 aPosition;
attribute vec3 aNormal;
uniform mat3 uTurn;
uniform vec2 uCenter;
uniform float uRadius;
uniform vec2 uView;
uniform float uPerspective;
uniform vec2 uDepth;
varying vec3 vNormal;
varying vec3 vToEye;
#ifdef DECAL
attribute vec2 aPicture;
attribute vec3 aLabel;
uniform vec3 uUp;
varying vec2 vPicture;
varying float vTop;
#else
attribute float aRim;
varying vec3 vPosition;
varying vec3 vOwnNormal;
varying float vRim;
#endif

void main() {
  vec3 w = uTurn * aPosition;
  float k = uPerspective / (uPerspective - w.z);
  vec2 s = uCenter + vec2(w.x, -w.y) * uRadius * k;
  gl_Position = vec4(s.x / uView.x * 2.0 - 1.0, 1.0 - s.y / uView.y * 2.0, -(uDepth.x + w.z * uRadius) * uDepth.y, 1.0);
  vNormal = uTurn * aNormal;
  vToEye = vec3(0.0, 0.0, uPerspective) - w;
#ifdef DECAL
  vPicture = aPicture;
  vTop = dot(uTurn * aLabel, uUp);
#else
  vPosition = aPosition;
  vOwnNormal = aNormal;
  vRim = aRim;
#endif
}
