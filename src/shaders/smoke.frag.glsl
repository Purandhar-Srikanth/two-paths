// Smoke peeling sideways off the central subject. fbm simplex noise with domain warp.
// (noise.glsl is prepended at build time)
uniform float uTime;
uniform float uOpacity;
uniform float uDir;      // +1 smoke drifts right, -1 left
uniform float uAspect;
uniform float uLight;    // 1 on the white stage (dark ash smoke)
uniform vec3 uColor;     // smoke body
uniform vec3 uGlow;      // rim / subject glow tint
varying vec2 vUv;

void main() {
  vec2 q = vUv - 0.5;
  q.x *= uAspect;
  float side = q.x * uDir;                 // > 0 on the smoke side
  float along = max(side, 0.0);

  // cheap mask first: a widening plume + soft core around the subject
  float width = 0.10 + along * 0.42;
  float lift = along * along * 0.35;      // plume curls upward as it drifts
  float plume = smoothstep(width, 0.0, abs(q.y - lift)) * smoothstep(-0.12, 0.10, side) * (1.0 - smoothstep(0.55, 1.15, along));
  float core = exp(-dot(q, q) * 9.0);
  float mask = max(plume, core * 0.75);
  if (mask * uOpacity < 0.004) discard;

  float t = uTime * 0.05;
  vec3 p = vec3(q * 2.4, t);
  p.x -= uDir * uTime * 0.09;              // advect along the drift direction
  float n = fbm(p);
  float n2 = fbm(vec3(q * 4.8 + n * 1.4, t * 1.7) - vec3(uDir * uTime * 0.16, 0.0, 0.0));
  float dens = smoothstep(-0.15, 0.75, n * 0.65 + n2 * 0.55) * mask;
  dens *= 0.85 + 0.15 * sin(uTime * 0.7 + q.x * 3.0);

  vec3 col = mix(uColor, uGlow, core * 0.9 + smoothstep(0.4, 0.9, n2) * 0.25 * (1.0 - uLight));
  gl_FragColor = vec4(col, clamp(dens * uOpacity, 0.0, 1.0));
}
