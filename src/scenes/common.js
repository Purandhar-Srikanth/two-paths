// Shared procedural pieces: gradient sky dome + instanced low-poly city.
import * as THREE from 'three';

/** Gradient sky dome with a soft sun/glow band near the horizon. */
export function createSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTop: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uGlow: { value: new THREE.Color() },
      uGround: { value: new THREE.Color() },
      uGlowAmt: { value: 0 },
      uGlowDir: { value: new THREE.Vector3(0, 0.05, -1).normalize() },
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uTop, uHorizon, uGlow, uGround; uniform float uGlowAmt; uniform vec3 uGlowDir;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y * 2.6, 0.0, 1.0);
        vec3 col = mix(uHorizon, uTop, pow(h, 0.55));
        float g = pow(max(dot(normalize(vDir), uGlowDir), 0.0), 18.0);
        float band = exp(-abs(vDir.y - 0.01) * 22.0);
        col += uGlow * (g * 0.8 + band * 0.3) * uGlowAmt;
        col = mix(col, uGround, 1.0 - smoothstep(-0.06, 0.0, vDir.y));   // hazy street level below the horizon
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

/**
 * Instanced box skyline with procedural emissive windows and exponential fog.
 * opts: { count, seed, spreadX, nearZ, farZ, avenue, maxH }
 */
export function createCity(opts) {
  const { count = 900, spreadX = 170, nearZ = 60, farZ = -420, avenue = 14, maxH = 90, seed = 1 } = opts;
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uBase: { value: new THREE.Color() },
      uWin: { value: new THREE.Color() },
      uWinAmt: { value: 1 },
      uWinRatio: { value: 0.36 },
      uFog: { value: new THREE.Color() },
      uFogDensity: { value: 0.006 },
      uRim: { value: new THREE.Color() },
      uRimAmt: { value: 0.4 },
    },
    vertexShader: /* glsl */`
      attribute float aSeed;
      varying vec3 vW; varying vec3 vN; varying float vSeed; varying float vDepth; varying float vH;
      void main() {
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(instanceMatrix) * normal);
        vSeed = aSeed;
        vH = position.y;
        vec4 mv = viewMatrix * wp;
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uBase, uWin, uFog, uRim; uniform float uWinAmt, uWinRatio, uFogDensity, uRimAmt;
      varying vec3 vW; varying vec3 vN; varying float vSeed; varying float vDepth; varying float vH;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        float lightDot = max(dot(vN, normalize(vec3(-0.45, 0.5, 0.75))), 0.0);
        vec3 col = uBase * (0.45 + 0.55 * lightDot);
        col *= 0.65 + 0.35 * vH;                       // darker at street level
        if (abs(vN.y) < 0.5) {
          vec2 g = vec2(abs(vN.x) > 0.5 ? vW.z : vW.x, vW.y) * vec2(1.5, 1.05);
          vec2 cell = floor(g); vec2 f = fract(g);
          float win = step(0.22, f.x) * step(f.x, 0.78) * step(0.28, f.y) * step(f.y, 0.78);
          float lit = step(1.0 - uWinRatio, hash(cell + vSeed * 17.31));
          float warm = hash(cell * 1.91 + vSeed);
          col += uWin * win * lit * uWinAmt * (0.45 + 0.55 * warm);
        }
        // rim light along the left edges toward the sky glow
        col += uRim * uRimAmt * pow(1.0 - lightDot, 3.0) * vH;
        float fog = 1.0 - exp(-uFogDensity * uFogDensity * vDepth * vDepth);
        col = mix(col, uFog, clamp(fog, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const seeds = new Float32Array(count);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const block = 13;
  let i = 0;
  let guard = 0;
  // hand-placed landmark boxes first: [x, z, w, h, d]
  for (const [x, z, w, hgt, d] of opts.extra || []) {
    m.compose(pos.set(x, 0, z), q.identity(), scl.set(w, hgt, d));
    mesh.setMatrixAt(i, m);
    seeds[i] = rnd() * 100;
    i++;
  }
  while (i < count && guard++ < count * 6) {
    const z = nearZ + rnd() * (farZ - nearZ);
    const x = (rnd() * 2 - 1) * spreadX;
    if (Math.abs(x) < avenue + 2 && z > (opts.avenueEnd ?? -Infinity)) continue; // keep the avenue clear for the camera
    const gx = Math.round(x / block) * block + (rnd() - 0.5) * 3;
    const gz = Math.round(z / block) * block + (rnd() - 0.5) * 3;
    const distFactor = Math.min(1, Math.abs(x) / spreadX);
    let hgt;
    if (opts.profile === 'skyline') {
      // low blocks near the camera path, a tall skyline building up toward the horizon
      const far = Math.min(1, Math.max(0, (-gz - 60) / 320));
      hgt = 6 + Math.pow(rnd(), 2) * 34 + Math.pow(rnd(), 1.5) * maxH * far * far + (rnd() < 0.04 ? maxH * 0.6 * far : 0);
    } else {
      hgt = 8 + Math.pow(rnd(), 2.2) * maxH * (0.6 + 0.6 * (1 - distFactor)) + (rnd() < 0.05 ? maxH * 0.8 : 0);
    }
    const w = 5 + rnd() * 6, d = 5 + rnd() * 6;
    pos.set(gx, 0, gz);
    scl.set(w, hgt, d);
    q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, rnd() < 0.1 ? (rnd() - 0.5) * 0.3 : 0);
    m.compose(pos, q, scl);
    mesh.setMatrixAt(i, m);
    seeds[i] = rnd() * 100;
    i++;
  }
  mesh.count = i;
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.frustumCulled = false;
  return mesh;
}

/** Fullscreen-ish quad attached to the camera at distance d, sized to fill the view. */
export function fitToCamera(mesh, camera, d, scale = 1) {
  const hgt = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * d;
  mesh.scale.set(hgt * camera.aspect * scale, hgt * scale, 1);
  mesh.position.set(0, 0, -d);
}

/** Lerp helpers for mood environments */
export function lerpEnv(cur, target, k) {
  for (const key in target) {
    const t = target[key];
    if (t instanceof THREE.Color) cur[key].lerp(t, k);
    else if (t instanceof THREE.Vector3) cur[key].lerp(t, k);
    else if (typeof t === 'number') cur[key] += (t - cur[key]) * k;
  }
}
export function cloneEnv(env) {
  const out = {};
  for (const k in env) out[k] = env[k] && env[k].clone ? env[k].clone() : env[k];
  return out;
}
export function makeEnv(spec) {
  const out = {};
  for (const k in spec) {
    const v = spec[k];
    if (typeof v === 'string') out[k] = new THREE.Color(v);
    else if (Array.isArray(v)) out[k] = new THREE.Vector3(...v);
    else out[k] = v;
  }
  return out;
}
