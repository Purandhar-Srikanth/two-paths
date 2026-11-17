// Smoke plane: fbm simplex noise peeling sideways off the central subject.
import * as THREE from 'three';
import noise from '../shaders/noise.glsl?raw';
import frag from '../shaders/smoke.frag.glsl?raw';

export function createSmoke({ dir = 1, color = '#2a2d33', glow = '#E23636' } = {}) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false,
    uniforms: {
      uTime: { value: 0 }, uOpacity: { value: 0 }, uDir: { value: dir }, uAspect: { value: 1 },
      uLight: { value: 0 }, uColor: { value: new THREE.Color(color) }, uGlow: { value: new THREE.Color(glow) },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: noise + '\n' + frag,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  return mesh;
}
