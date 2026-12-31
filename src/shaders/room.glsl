// A bright room to be seen in glass and metal.
vec3 studio(vec3 r) {
  vec3 c = mix(vec3(0.03, 0.03, 0.05), vec3(0.42, 0.45, 0.52), smoothstep(-0.35, 0.9, r.y));
  float box = pow(max(dot(r, KEY), 0.0), 28.0);
  float rim = pow(max(dot(r, normalize(vec3(0.75, -0.15, 0.64))), 0.0), 9.0);
  return c + vec3(1.0, 0.97, 0.9) * box * 2.4 + vec3(0.55, 0.72, 1.0) * rim * 0.45;
}

// Metal that has seen some use.
vec3 metal(vec3 c, vec3 N, vec3 V, vec3 at) {
  float worn = grain(at * 46.0);
  float light = max(dot(N, KEY), 0.0);
  float shine = pow(max(dot(N, normalize(KEY + V)), 0.0), 30.0);
  return c * (0.17 + 0.58 * light) * (0.94 + 0.1 * worn) + c * studio(reflect(-V, N)) * 1.25 + mix(c, vec3(1.0), 0.55) * shine * 0.8;
}
