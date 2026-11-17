// Volumetric searchlight cone. Plain circular beam — no emblem.
// (noise.glsl is prepended at build time)
uniform float uTime;
uniform float uOpacity;
uniform vec3 uColor;
varying vec2 vUv;
varying vec3 vNormalV;
varying vec3 vViewDir;
varying vec3 vWorld;

void main() {
  // edge softness: brightest where the cone faces the camera, fading at the silhouette
  float facing = abs(dot(normalize(vNormalV), normalize(vViewDir)));
  float edge = pow(facing, 1.6);
  // falls off along the beam (vUv.y: 0 at lamp, 1 at clouds)
  float along = (1.0 - vUv.y * 0.72) * smoothstep(0.0, 0.06, vUv.y);
  // drifting dust in the beam
  float dust = 0.75 + 0.25 * snoise(vec3(vWorld.xz * 0.04, vWorld.y * 0.03 - uTime * 0.25));
  float a = edge * along * dust * uOpacity * 0.55;
  gl_FragColor = vec4(uColor, a);
}
