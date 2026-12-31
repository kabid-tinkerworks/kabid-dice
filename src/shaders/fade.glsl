// The color goes out of a die that does not count. This step comes after every shader that paints a part of a
// die.
uniform float uGray;

void main() {
  paint();
  float l = dot(gl_FragColor.rgb, vec3(0.32, 0.54, 0.14));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.84, 0.88, 0.93) * l * 0.95, uGray);
}
