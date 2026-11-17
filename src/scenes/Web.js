// Procedural spider web: radial threads + logarithmic spiral (chords between spokes).
// Built as soft ribbons so each thread glows without a post-processing pass.
// Draws progressively via uDraw (0..1) and trembles toward the mouse.
import * as THREE from 'three';

export function createWeb({ radius = 10, spokes = 18, seed = 7 } = {}) {
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

  const segs = []; // [ax, ay, bx, by, order]
  const angles = [];
  for (let i = 0; i < spokes; i++) angles.push((i / spokes) * Math.PI * 2 + (rnd() - 0.5) * 0.12);
  const spokeLen = angles.map(() => radius * (0.82 + rnd() * 0.22));

  // radial threads, subdivided so they can tremble
  angles.forEach((a, i) => {
    const n = 10;
    for (let k = 0; k < n; k++) {
      const r0 = (k / n) * spokeLen[i], r1 = ((k + 1) / n) * spokeLen[i];
      segs.push([Math.cos(a) * r0, Math.sin(a) * r0, Math.cos(a) * r1, Math.sin(a) * r1, 0.02 + (k / n) * 0.3 + (i / spokes) * 0.04]);
    }
  });
  // frame threads between spoke tips
  angles.forEach((a, i) => {
    const j = (i + 1) % spokes;
    const b = angles[j];
    segs.push([Math.cos(a) * spokeLen[i], Math.sin(a) * spokeLen[i], Math.cos(b) * spokeLen[j], Math.sin(b) * spokeLen[j], 0.34 + (i / spokes) * 0.04]);
  });
  // logarithmic spiral r = a * e^(b * theta), sampled at spoke crossings (chords)
  const a0 = 0.55, b = 0.075;
  const thetaMax = Math.log((radius * 0.9) / a0) / b;
  const step = (Math.PI * 2) / spokes;
  let prev = null;
  for (let th = 0, k = 0; th <= thetaMax; th += step, k++) {
    const idx = k % spokes;
    const ang = angles[idx] + Math.floor(k / spokes) * Math.PI * 2;
    const r = Math.min(a0 * Math.exp(b * th), spokeLen[idx] * 0.97);
    const p = [Math.cos(ang) * r, Math.sin(ang) * r];
    if (prev) segs.push([prev[0], prev[1], p[0], p[1], 0.4 + (th / thetaMax) * 0.6]);
    prev = p;
  }

  const n = segs.length;
  const pos = new Float32Array(n * 4 * 3);
  const other = new Float32Array(n * 4 * 3);
  const side = new Float32Array(n * 4);
  const order = new Float32Array(n * 4);
  const idx = new Uint32Array(n * 6);
  segs.forEach(([ax, ay, bx, by, o], i) => {
    const v = i * 4;
    const pts = [[ax, ay, bx, by, -1], [ax, ay, bx, by, 1], [bx, by, ax, ay, 1], [bx, by, ax, ay, -1]];
    pts.forEach(([px, py, ox, oy, sd], k) => {
      pos.set([px, py, 0], (v + k) * 3);
      other.set([ox, oy, 0], (v + k) * 3);
      side[v + k] = sd;
      order[v + k] = o;
    });
    idx.set([v, v + 1, v + 2, v, v + 2, v + 3], i * 6);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aOther', new THREE.BufferAttribute(other, 3));
  geo.setAttribute('aSide', new THREE.BufferAttribute(side, 1));
  geo.setAttribute('aOrder', new THREE.BufferAttribute(order, 1));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 }, uDraw: { value: 0 }, uOpacity: { value: 1 },
      uMouse: { value: new THREE.Vector2(99, 99) }, uWidth: { value: 0.09 },
      uColor: { value: new THREE.Color('#E23636') }, uCore: { value: new THREE.Color('#FFD1C9') },
      uLight: { value: 0 },
    },
    vertexShader: /* glsl */`
      attribute vec3 aOther; attribute float aSide; attribute float aOrder;
      uniform float uTime, uDraw, uWidth; uniform vec2 uMouse;
      varying float vSide; varying float vVis; varying float vOrder;
      vec3 wobble(vec3 p) {
        float r = length(p.xy);
        float d = distance(p.xy, uMouse);
        float push = exp(-d * d * 0.12) * 0.55;
        p.z += sin(uTime * 2.3 + r * 1.7) * 0.05 * r * 0.1 + push * sin(uTime * 9.0 + r * 3.0);
        p.xy += normalize(p.xy + 1e-4) * push * 0.15 * sin(uTime * 7.0 + r);
        return p;
      }
      void main() {
        vec3 a = wobble(position); vec3 b = wobble(aOther);
        vec2 dir = normalize(b.xy - a.xy + 1e-5);
        vec2 n = vec2(-dir.y, dir.x);
        float r = length(position.xy);
        vec3 p = a + vec3(n * aSide * uWidth * (0.75 + 0.25 * smoothstep(0.0, 10.0, r)), 0.0);
        vSide = aSide;
        vOrder = aOrder;
        vVis = smoothstep(aOrder, aOrder + 0.015, uDraw);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor, uCore; uniform float uOpacity, uLight, uDraw;
      varying float vSide; varying float vVis; varying float vOrder;
      void main() {
        float d = abs(vSide);
        float glow = exp(-d * d * 3.5);
        float core = exp(-d * d * 40.0);
        // the freshest threads burn hotter
        float fresh = smoothstep(0.12, 0.0, uDraw - vOrder) * step(vOrder, uDraw);
        vec3 col = uColor * glow + uCore * core * (0.8 + fresh * 0.8);
        float a = (glow * 0.6 + core) * vVis * uOpacity;
        if (uLight > 0.5) { col = mix(vec3(0.12, 0.05, 0.05), uColor * 0.6, core); a = (glow * 0.35 + core * 0.9) * vVis * uOpacity; }
        gl_FragColor = vec4(col, a);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
}
