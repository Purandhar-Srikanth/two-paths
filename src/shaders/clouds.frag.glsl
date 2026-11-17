// Low cloud deck over Gotham, lit by a single circular searchlight spot.
// (noise.glsl is prepended at build time)
uniform float uTime;
uniform float uOpacity;
uniform vec2 uSpot;       // spot position in world xz
uniform float uSpotOn;
uniform vec3 uDark;
uniform vec3 uLit;
varying vec3 vWorld;

void main() {
  vec2 p = vWorld.xz * 0.012;
  float n = fbm(vec3(p + vec2(uTime * 0.01, 0.0), uTime * 0.02));
  float cloud = smoothstep(-0.35, 0.65, n);
  float d = length(vWorld.xz - uSpot);
  float spot = exp(-d * d * 0.0011) * uSpotOn;            // soft round pool of light
  float ring = smoothstep(26.0, 22.0, d) * smoothstep(14.0, 21.0, d) * 0.25 * uSpotOn;
  vec3 col = mix(uDark, uLit, clamp(spot * (0.55 + cloud * 0.7) + ring * cloud, 0.0, 1.2));
  // fade out toward the horizon
  float far = smoothstep(520.0, 160.0, length(vWorld.xz - cameraPosition.xz));
  float a = (0.35 + cloud * 0.65) * far * uOpacity;
  gl_FragColor = vec4(col, a);
}
