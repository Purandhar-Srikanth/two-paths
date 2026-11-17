// Floating particles: rising embers (dark stage) that turn into sideways-drifting ash (white stage).
// Positions live in camera space so the layer always frames the subject.
import * as THREE from 'three';

export function createEmbers({ count = 600, color = '#ff5a3c', box = [26, 18, 22], seed = 3 } = {}) {
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const pos = new Float32Array(count * 3);
  const rand = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    pos.set([(rnd() - 0.5) * box[0], (rnd() - 0.5) * box[1], -4 - rnd() * box[2]], i * 3);
    rand.set([rnd(), rnd(), rnd(), rnd()], i * 4);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aRand', new THREE.BufferAttribute(rand, 4));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 }, uOpacity: { value: 1 }, uAsh: { value: 0 },
      uColor: { value: new THREE.Color(color) }, uAshColor: { value: new THREE.Color('#2a2a2a') },
      uBoxH: { value: box[1] }, uBoxW: { value: box[0] }, uPx: { value: 1 }, uSize: { value: 1 },
    },
    vertexShader: /* glsl */`
      attribute vec4 aRand;
      uniform float uTime, uAsh, uBoxH, uBoxW, uPx, uSize;
      varying float vA; varying float vR;
      void main() {
        vec3 p = position;
        float speed = 0.35 + aRand.x * 0.9;
        // embers rise; ash slides sideways and sinks a little
        float rise = mix(uTime * speed * 1.2, uTime * speed * 0.12, uAsh);
        float side = mix(sin(uTime * (0.4 + aRand.y) + aRand.z * 6.28) * 0.6, uTime * speed * 1.6, uAsh);
        p.y = mod(p.y + rise + uBoxH * 0.5, uBoxH) - uBoxH * 0.5;
        p.x = mod(p.x + side + uBoxW * 0.5, uBoxW) - uBoxW * 0.5;
        p.x += sin(uTime * 1.3 + aRand.w * 20.0) * 0.15;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float flick = 0.55 + 0.45 * sin(uTime * (2.0 + aRand.z * 4.0) + aRand.w * 30.0);
        vA = mix(flick, 0.8, uAsh) * smoothstep(uBoxH * 0.5, uBoxH * 0.3, abs(p.y));
        vR = aRand.y;
        gl_PointSize = (mix(1.6, 2.6, aRand.w) + uAsh * 1.2) * uSize * uPx * (14.0 / -mv.z);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor, uAshColor; uniform float uOpacity, uAsh;
      varying float vA; varying float vR;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        float soft = smoothstep(0.5, 0.0, d);
        float hard = smoothstep(0.5, 0.35, d);
        vec3 col = mix(uColor * (0.6 + vR * 0.8), uAshColor, uAsh);
        float a = mix(soft * soft, hard * 0.75, uAsh) * vA * uOpacity;
        gl_FragColor = vec4(col, a);
      }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 8;
  return pts;
}
