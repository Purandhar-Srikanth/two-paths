// Smooth 3D value noise + fbm.
// Chosen over classic simplex noise because it compiles ~10x faster on ANGLE/Direct3D
// (Windows) and is cheaper per pixel, with a near-identical look for smoke and clouds.
float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

float snoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  float a = hash13(i);
  float b = hash13(i + vec3(1.0, 0.0, 0.0));
  float c = hash13(i + vec3(0.0, 1.0, 0.0));
  float d = hash13(i + vec3(1.0, 1.0, 0.0));
  float e = hash13(i + vec3(0.0, 0.0, 1.0));
  float g = hash13(i + vec3(1.0, 0.0, 1.0));
  float h = hash13(i + vec3(0.0, 1.0, 1.0));
  float k = hash13(i + vec3(1.0, 1.0, 1.0));
  float v = mix(mix(mix(a, b, u.x), mix(c, d, u.x), u.y), mix(mix(e, g, u.x), mix(h, k, u.x), u.y), u.z);
  return v * 2.0 - 1.0;
}

float fbm(vec3 p) {
  float s = 0.0;
  s += 0.5 * snoise(p);    p = p * 2.03 + vec3(1.7, 9.2, 3.1);
  s += 0.25 * snoise(p);   p = p * 2.03 + vec3(1.7, 9.2, 3.1);
  s += 0.125 * snoise(p);  p = p * 2.03 + vec3(1.7, 9.2, 3.1);
  s += 0.0625 * snoise(p);
  return s * 1.2;
}
