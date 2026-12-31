// The book and the rock. Every corner brings its color and its material.
attribute vec3 aPosition;
attribute vec3 aNormal;
attribute vec3 aColor;
attribute float aMaterial;
uniform mat3 uTurn;
uniform vec2 uCenter;
uniform float uRadius;
uniform vec2 uView;
uniform vec2 uDepth;
varying vec3 vNormal;
varying vec3 vPosition;
varying vec3 vColor;
varying float vMaterial;

void main() {
  vec3 w = uTurn * aPosition;
  vec2 s = uCenter + vec2(w.x, -w.y) * uRadius;
  gl_Position = vec4(s.x / uView.x * 2.0 - 1.0, 1.0 - s.y / uView.y * 2.0, -(uDepth.x + w.z * uRadius) * uDepth.y, 1.0);
  vNormal = uTurn * aNormal;
  vPosition = aPosition;
  vColor = aColor;
  vMaterial = aMaterial;
}
