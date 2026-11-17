// GPU rain: streaks in three depth layers + ground splashes. Lives in camera space.
import * as THREE from 'three';

export function createRain({ count = 2200, seed = 11 } = {}) {
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const W = 34, H = 22;
  const pos = new Float32Array(count * 2 * 3);
  const end = new Float32Array(count * 2);
  const rand = new Float32Array(count * 2 * 2);
  for (let i = 0; i < count; i++) {
    const layer = i % 3; // 0 near, 1 mid, 2 far
    const z = -[5, 11, 20][layer] - rnd() * 4;
    const x = (rnd() - 0.5) * W * (1 + layer * 0.5), y = (rnd() - 0.5) * H * (1 + layer * 0.4);
    const r1 = rnd(), r2 = layer / 2;
    for (let k = 0; k < 2; k++) {
      pos.set([x, y, z], (i * 2 + k) * 3);
      end[i * 2 + k] = k;
      rand.set([r1, r2], (i * 2 + k) * 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
  geo.setAttribute('aRand', new THREE.BufferAttribute(rand, 2));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 1 }, uH: { value: H }, uColor: { value: new THREE.Color('#9fb3c8') }, uWind: { value: 0.18 } },
    vertexShader: /* glsl */`
      attribute float aEnd; attribute vec2 aRand;
      uniform float uTime, uH, uWind;
      varying float vA; varying float vEnd;
      void main() {
        vec3 p = position;
        float layer = aRand.y;                         // 0 near .. 1 far
        float speed = mix(26.0, 14.0, layer) * (0.8 + aRand.x * 0.4);
        float h = uH * (1.0 + layer * 0.4);
        p.y = mod(p.y - uTime * speed + h * 0.5, h) - h * 0.5;
        float len = mix(0.9, 0.45, layer);
        p.y += aEnd * len;
        p.x += uWind * (p.y) * 0.25 + aEnd * uWind * len;
        vA = mix(0.55, 0.18, layer);
        vEnd = aEnd;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform float uOpacity;
      varying float vA; varying float vEnd;
      void main() { float a = vA * uOpacity * (0.35 + vEnd * 0.65); gl_FragColor = vec4(uColor, a); }`,
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  lines.renderOrder = 9;

  // splashes: small flattened rings near the bottom of frame
  const sc = Math.round(count * 0.06);
  const sp = new Float32Array(sc * 3);
  const sr = new Float32Array(sc);
  for (let i = 0; i < sc; i++) {
    sp.set([(rnd() - 0.5) * 30, -6.2 - rnd() * 1.8, -9 - rnd() * 4], i * 3);
    sr[i] = rnd();
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  sg.setAttribute('aRand', new THREE.BufferAttribute(sr, 1));
  const smat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 1 }, uPx: { value: 1 }, uColor: { value: new THREE.Color('#b9c8d8') } },
    vertexShader: /* glsl */`
      attribute float aRand; uniform float uTime, uPx; varying float vPhase;
      void main() {
        float cyc = 0.55 + aRand * 0.5;
        vPhase = fract(uTime / cyc + aRand * 7.0);
        vec3 p = position;
        p.x += floor(uTime / cyc + aRand * 7.0) * 3.7 * aRand;
        p.x = mod(p.x + 15.0, 30.0) - 15.0;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (4.0 + vPhase * 22.0) * uPx * (10.0 / -mv.z);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform float uOpacity; varying float vPhase;
      void main() {
        vec2 c = gl_PointCoord - 0.5; c.y *= 3.2;           // flattened ellipse
        float d = length(c);
        float ring = smoothstep(0.5, 0.42, d) * smoothstep(0.3, 0.44, d);
        float a = ring * (1.0 - vPhase) * 0.55 * uOpacity;
        gl_FragColor = vec4(uColor, a);
      }`,
  });
  const splash = new THREE.Points(sg, smat);
  splash.frustumCulled = false;
  splash.renderOrder = 9;
  return { lines, splash };
}
