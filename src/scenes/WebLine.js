// A single glowing web line that shoots up to a rooftop, swings in a pendulum arc
// across the skyline, then releases and fades. Only the line is drawn — no figure.
// Lives in camera space; the arc is computed in the vertex shader from two endpoints.
import * as THREE from 'three';

const SEG = 48;

export function createWebLine() {
  const n = SEG + 1;
  const u = new Float32Array(n * 2);
  const side = new Float32Array(n * 2);
  const pos = new Float32Array(n * 2 * 3);
  const idx = [];
  for (let i = 0; i < n; i++) {
    u[i * 2] = u[i * 2 + 1] = i / SEG;
    side[i * 2] = -1; side[i * 2 + 1] = 1;
    if (i < SEG) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aU', new THREE.BufferAttribute(u, 1));
  geo.setAttribute('aSide', new THREE.BufferAttribute(side, 1));
  geo.setIndex(idx);

  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide, // the strip's winding flips with swing direction
    uniforms: {
      uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() },
      uSag: { value: 0 }, uGrow: { value: 0 }, uOpacity: { value: 0 }, uWidth: { value: 0.13 },
      uColor: { value: new THREE.Color('#ff3b3b') }, uCore: { value: new THREE.Color('#ffe2dc') },
    },
    vertexShader: /* glsl */`
      attribute float aU; attribute float aSide;
      uniform vec3 uA, uB; uniform float uSag, uWidth, uGrow;
      varying float vSide; varying float vU;
      vec3 at(float t) { vec3 p = mix(uA, uB, t); p.y -= sin(t * 3.14159) * uSag; return p; }
      void main() {
        float t = aU * uGrow;                       // the line grows out from the anchor
        vec3 p = at(t);
        vec3 d = at(min(t + 0.01, 1.0)) - at(max(t - 0.01, 0.0));
        vec2 nrm = normalize(vec2(-d.y, d.x) + 1e-5);
        p.xy += nrm * aSide * uWidth;
        vSide = aSide; vU = aU;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor, uCore; uniform float uOpacity;
      varying float vSide; varying float vU;
      void main() {
        float d = abs(vSide);
        float glow = exp(-d * d * 3.0), core = exp(-d * d * 30.0);
        float a = (glow * 0.55 + core) * uOpacity * smoothstep(0.0, 0.06, vU);
        gl_FragColor = vec4(uColor * glow + uCore * core, a);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;

  const A = mat.uniforms.uA.value, B = mat.uniforms.uB.value;
  let cycle = -1, ax = 0, dirSign = 1;
  const PERIOD = 6.5;
  const ease = (x) => 1 - Math.pow(1 - x, 3);

  return {
    mesh,
    /** t: seconds, strength: 0..1 visibility from the mood, aspect: camera aspect */
    update(t, strength, aspect) {
      mesh.visible = strength > 0.01;
      if (!mesh.visible) return;
      const c = Math.floor(t / PERIOD);
      if (c !== cycle) {
        cycle = c;
        // alternate swing direction, anchor somewhere along the upper skyline
        dirSign = c % 2 ? -1 : 1;
        // each world only shows the middle of its camera view, so keep the swing near centre
        ax = (((Math.sin(c * 12.9898) * 43758.5453) % 1 + 1) % 1 - 0.5) * 4;
      }
      const ph = (t % PERIOD) / PERIOD;
      const z = -22;
      const L = 12;
      A.set(ax, 7.6, z);
      let theta, grow = 1, sag = 0, op = 1;
      if (ph < 0.1) {            // shoot: the line flies up to the anchor from low on one side
        const k = ease(ph / 0.1);
        theta = -0.75 * dirSign;
        grow = k; sag = (1 - k) * 2.5;
      } else if (ph < 0.72) {    // swing: a taut pendulum arc
        const k = (ph - 0.1) / 0.62;
        theta = -0.75 * dirSign * Math.cos(k * Math.PI);
        sag = 0.05;
      } else {                   // release: slack and fade
        const k = (ph - 0.72) / 0.28;
        theta = 0.75 * dirSign + k * 0.2 * dirSign;
        sag = k * 3.5; op = 1 - ease(k);
      }
      B.set(A.x + Math.sin(theta) * L, A.y - Math.cos(theta) * L, z + 2);
      // the line is drawn from the swing end toward the anchor while shooting
      if (ph < 0.1) { const tmp = A.clone(); A.copy(B); B.copy(tmp); }
      mat.uniforms.uGrow.value = grow;
      mat.uniforms.uSag.value = sag;
      mat.uniforms.uOpacity.value = op * strength;
    },
  };
}
