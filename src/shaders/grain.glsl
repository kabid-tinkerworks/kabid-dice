// A number from 0 to 1 for each little cube of space.
float grain(vec3 p) {
  return fract(sin(dot(floor(p), vec3(12.9898, 78.233, 37.719))) * 437.585);
}
