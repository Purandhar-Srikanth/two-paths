// A dark ribbon of smoke that periodically sweeps across the sky through the searchlight beam.
// Purely abstract: a noisy, widening trail behind a moving head point. Lives in camera space.
import * as THREE from 'three';
import noise from '../shaders/noise.glsl?raw';

export function createSmokeSweep() {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false,
    uniforms: {
      uTime: { value: 0 }, uPhase: { value: 0 }, uOpacity: { value: 0 }, uAspect: { value: 1 },
      uDark: { value: new THREE.Color('#05070b') }, uRim: { value: new THREE.Color('#c9b682') },
    },
    vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: noise + /* glsl */`
      uniform float uTime, uPhase, uOpacity, uAspect; uniform vec3 uDark, uRim;
      varying vec2 vUv;
      void main() {
        vec2 q = vUv - 0.5; q.x *= uAspect;
        float span = uAspect * 0.5 + 0.6;
        float head = mix(-span, span, uPhase);              // head travels left to right
        float behind = head - q.x;                          // distance behind the head
        if (behind < -0.05 || behind > 1.4 || uOpacity < 0.01) discard;
        float path = 0.18 + 0.1 * sin(q.x * 2.6 + uTime * 0.4) - behind * 0.06;
        float width = 0.02 + behind * 0.13;
        float dy = abs(q.y - path);
        if (dy > width * 2.2) discard;
        float n = fbm(vec3(q * 7.0 - vec2(uTime * 0.6, 0.0), uTime * 0.3));
        float body = smoothstep(width * (1.6 + n), 0.0, dy);
        float fade = smoothstep(-0.05, 0.08, behind) * exp(-behind * 1.8);
        float a = body * fade * (0.7 + 0.5 * n) * uOpacity;
        // the upper edge catches the searchlight
        float rim = smoothstep(0.0, width, q.y - path) * body * 0.6;
        gl_FragColor = vec4(mix(uDark, uRim, rim), clamp(a, 0.0, 0.92));
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4; // after the beam, before the subject
  const PERIOD = 9;
  return {
    mesh,
    update(t, strength) {
      const ph = (t % PERIOD) / PERIOD;
      // sweeps during the first ~45% of each cycle, then the sky is quiet
      const active = ph < 0.45;
      mesh.visible = strength > 0.01 && active;
      mat.uniforms.uTime.value = t;
      mat.uniforms.uPhase.value = ph / 0.45;
      mat.uniforms.uOpacity.value = strength;
    },
    setAspect(a) { mat.uniforms.uAspect.value = a; },
  };
}
