// SPIDER-MAN WORLD — sunset skyline, glowing web, web-knot subject, smoke, embers.
import * as THREE from 'three';
import { createSky, createCity, fitToCamera, makeEnv, cloneEnv, lerpEnv } from './common.js';
import { createWeb } from './Web.js';
import { createEmbers } from './Embers.js';
import { createSmoke } from './Smoke.js';
import { createWebLine } from './WebLine.js';

const ENV = {
  hero: { top: '#0d1130', horizon: '#9a3238', glow: '#ff6a3d', glowAmt: 0.85, fog: '#5a2232', fogD: 0.0058, base: '#150d14', win: '#ff9e6e', winAmt: 0.85, rim: '#3B82F6', rimAmt: 0.6,
    swing: 1, web: 1, knot: 0, smoke: 0.22, embers: 1, ash: 0, webPos: [-6.2, 3.4, -17], webScale: 0.95 },
  A: { top: '#050505', horizon: '#060405', glow: '#E23636', glowAmt: 0, fog: '#050505', fogD: 0.04, base: '#050505', win: '#ffb27a', winAmt: 0, rim: '#3B82F6', rimAmt: 0,
    swing: 0, web: 0.28, knot: 1, smoke: 1, embers: 1, ash: 0, webPos: [0, 0, -30], webScale: 1.9 },
  B: { top: '#0b1030', horizon: '#6e2738', glow: '#E23636', glowAmt: 0.55, fog: '#4a1d30', fogD: 0.0078, base: '#140d16', win: '#ff9a6a', winAmt: 0.9, rim: '#3B82F6', rimAmt: 0.8,
    swing: 1, web: 0, knot: 0, smoke: 0.3, embers: 0.7, ash: 0, webPos: [-7, 4, -17], webScale: 0.9 },
  C: { top: '#f3f1ec', horizon: '#e6e2db', glow: '#ffffff', glowAmt: 0, fog: '#ebe8e2', fogD: 0.0105, base: '#b9b3aa', win: '#ffffff', winAmt: 0, rim: '#ffffff', rimAmt: 0,
    swing: 0, web: 0.85, knot: 0, smoke: 0.55, embers: 1, ash: 1, webPos: [2.5, 1.2, -18], webScale: 1.05 },
  off: { top: '#050505', horizon: '#050505', glow: '#000000', glowAmt: 0, fog: '#050505', fogD: 0.04, base: '#050505', win: '#000000', winAmt: 0, rim: '#000000', rimAmt: 0,
    swing: 0, web: 0, knot: 0, smoke: 0, embers: 0, ash: 0, webPos: [0, 0, -30], webScale: 1 },
};

function knotMaterial(color, rim) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uOpacity: { value: 1 }, uColor: { value: new THREE.Color(color) }, uRim: { value: new THREE.Color(rim) }, uTime: { value: 0 } },
    vertexShader: /* glsl */`
      varying vec3 vN; varying vec3 vV; varying float vU;
      void main() { vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; vU = uv.x; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`
      uniform float uOpacity, uTime; uniform vec3 uColor, uRim;
      varying vec3 vN; varying vec3 vV; varying float vU;
      void main() {
        float fres = pow(1.0 - abs(dot(vN, normalize(vV))), 1.6);
        float rimSide = clamp(dot(vN, normalize(vec3(-0.9, 0.5, 0.3))), 0.0, 1.0);
        float pulse = 0.75 + 0.25 * sin(vU * 60.0 - uTime * 2.0);
        vec3 col = uColor * (0.5 + fres * 1.3) * pulse + uRim * rimSide * (0.4 + fres) * 0.9;
        float a = (0.35 + fres * 0.9) * uOpacity;
        gl_FragColor = vec4(col, a);
      }`,
  });
}

export class SpiderWorld {
  constructor(q = 1) {
    this.q = q;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, 1, 0.5, 2400);
    this.camera.position.set(0, 26, 40);
    this.scene.add(this.camera);
    this.env = makeEnv(ENV.hero);
    this.targets = Object.fromEntries(Object.entries(ENV).map(([k, v]) => [k, makeEnv(v)]));
    this.look = new THREE.Vector3(0, 22, -40);
    this.lookTarget = this.look.clone();
    this.camTarget = this.camera.position.clone();
    this.roll = 0;
  }

  build() {
    const q = this.q;
    this.sky = createSky();
    this.city = createCity({ count: Math.round(1500 * q), seed: 5, maxH: 150, spreadX: 240, avenue: 22, farZ: -520, profile: 'skyline', avenueEnd: -260 });
    this.city.material.uniforms.uWinRatio.value = 0.24;
    this.scene.add(this.sky, this.city);

    this.web = createWeb({ radius: 10, spokes: 18 });
    this.camera.add(this.web);

    this.knot = new THREE.Group();
    const specs = [[2.2, 0.05, 3, 7, '#E23636'], [2.0, 0.032, 2, 5, '#ff6a4a'], [2.45, 0.028, 5, 8, '#c21f2a']];
    this.knotMats = specs.map(([r, t, p, qq, c]) => {
      const mat = knotMaterial(c, '#3B82F6');
      const m = new THREE.Mesh(new THREE.TorusKnotGeometry(r, t, Math.round(520 * Math.max(0.6, q)), 8, p, qq), mat);
      m.frustumCulled = false; m.renderOrder = 7;
      this.knot.add(m);
      return mat;
    });
    this.halo = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uOpacity: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform float uOpacity; varying vec2 vUv; void main(){ float r = length(vUv-0.5)*2.0; float a = exp(-r*r*5.0)*0.32*uOpacity; gl_FragColor = vec4(vec3(0.89,0.21,0.21), a); }',
    }));
    this.halo.position.z = -1;
    this.halo.renderOrder = 6;
    this.knot.add(this.halo);
    this.knot.position.set(0, 0, -12);
    this.camera.add(this.knot);

    this.smoke = createSmoke({ dir: -1, color: '#1d191c', glow: '#E23636' });
    this.camera.add(this.smoke);

    this.embers = createEmbers({ count: Math.round(700 * q), color: '#ff5a3c', seed: 3 });
    this.camera.add(this.embers);

    this.webLine = createWebLine();
    this.camera.add(this.webLine.mesh);

    this.objects = [this.sky, this.city, this.web, this.knot, this.smoke, this.embers];
  }

  setAspect(a, px) {
    this.camera.aspect = a;
    this.camera.updateProjectionMatrix();
    fitToCamera(this.smoke, this.camera, 11, 1.02);
    this.smoke.material.uniforms.uAspect.value = a;
    this.embers.material.uniforms.uPx.value = px;
  }

  /** s: { t, dt, mood, progress, mouse (ndc), intro } */
  update(s) {
    const mood = ENV[s.mood] ? s.mood : 'off';
    const k = 1 - Math.pow(0.001, s.dt * 0.9); // ~frame-rate independent lerp
    const tgt = this.targets[mood];
    lerpEnv(this.env, tgt, s.snap ? 1 : k);
    const e = this.env;
    const light = mood === 'C';

    // sky + city
    const su = this.sky.material.uniforms;
    su.uTop.value.copy(e.top); su.uHorizon.value.copy(e.horizon); su.uGlow.value.copy(e.glow); su.uGlowAmt.value = e.glowAmt;
    su.uGround.value.copy(e.fog).multiplyScalar(light ? 1 : 0.55);
    const cu = this.city.material.uniforms;
    cu.uBase.value.copy(e.base); cu.uWin.value.copy(e.win); cu.uWinAmt.value = e.winAmt; cu.uFog.value.copy(e.fog);
    cu.uFogDensity.value = e.fogD; cu.uRim.value.copy(e.rim); cu.uRimAmt.value = e.rimAmt;

    // camera: swinging arcs between buildings, driven by scroll
    const p = s.progress;
    const t = s.t;
    if (mood === 'C') {
      this.camTarget.set(Math.sin(p * 2) * 10, 70 - p * 10, 90 - p * 60);
      this.lookTarget.set(0, 34, -200);
      this.rollTarget = 0;
    } else {
      // pendulum swings: high over the rooftops, dipping into the avenue at the bottom of each arc
      const sw = p * Math.PI * 1.6;
      const dip = Math.abs(Math.cos(sw * 1.5));
      this.camTarget.set(Math.sin(sw) * 14 + Math.sin(t * 0.21) * 0.8, 58 - (1 - dip) * 26 + Math.sin(t * 0.33) * 0.5, 70 - p * 170);
      this.lookTarget.set(this.camTarget.x - Math.sin(sw) * 16, this.camTarget.y - 6, this.camTarget.z - 160);
      this.rollTarget = Math.cos(sw) * 0.13;
    }
    this.camera.position.lerp(this.camTarget, s.snap ? 1 : k * 0.6);
    this.look.lerp(this.lookTarget, s.snap ? 1 : k * 0.6);
    this.roll += ((this.rollTarget || 0) - this.roll) * k * 0.6;
    this.camera.lookAt(this.look);
    this.camera.rotateZ(this.roll);
    this.sky.position.copy(this.camera.position);

    // web
    const wu = this.web.material.uniforms;
    wu.uTime.value = t;
    const draw = mood === 'hero' ? s.intro * (0.62 + p * 0.38) : mood === 'A' ? 0.2 + p * 0.8 : mood === 'C' ? Math.min(1, 0.15 + p * 1.1) : 1;
    wu.uDraw.value += (draw - wu.uDraw.value) * (s.snap ? 1 : k);
    wu.uOpacity.value = e.web;
    wu.uLight.value = light ? 1 : 0;
    this.web.material.blending = light ? THREE.NormalBlending : THREE.AdditiveBlending;
    this.web.position.copy(e.webPos);
    this.web.scale.setScalar(e.webScale);
    this.web.rotation.z = 0.25 + Math.sin(t * 0.1) * 0.03;
    this.web.visible = e.web > 0.01;
    // mouse in web-local coordinates
    if (s.mouse) {
      const d = -e.webPos.z;
      const hh = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * d;
      wu.uMouse.value.set((s.mouse.x * hh * this.camera.aspect - e.webPos.x) / e.webScale, (s.mouse.y * hh - e.webPos.y) / e.webScale);
    }

    // subject
    this.knot.visible = e.knot > 0.01;
    if (this.knot.visible) {
      this.knotMats.forEach((m) => { m.uniforms.uOpacity.value = e.knot; m.uniforms.uTime.value = t; });
      this.halo.material.uniforms.uOpacity.value = e.knot;
      this.knot.children[0].rotation.set(t * 0.11, t * 0.17, 0);
      this.knot.children[1].rotation.set(-t * 0.09, t * 0.13, t * 0.05);
      this.knot.children[2].rotation.set(t * 0.07, -t * 0.1, -t * 0.04);
      this.knot.rotation.y = (s.mouse ? s.mouse.x : 0) * 0.3;
      this.knot.rotation.x = -(s.mouse ? s.mouse.y : 0) * 0.2;
      const sc = (1 + p * 0.12) * (s.stacked ? 0.6 : 1);
      this.knot.scale.setScalar(sc);
    }

    // smoke
    const mu = this.smoke.material.uniforms;
    mu.uTime.value = t; mu.uOpacity.value = s.noSmoke ? 0 : e.smoke; mu.uLight.value = light ? 1 : 0;
    mu.uColor.value.set(light ? '#8e8a84' : '#1d191c');
    mu.uGlow.value.set(light ? '#6d6862' : '#E23636');
    this.smoke.visible = mu.uOpacity.value > 0.01;

    // swinging web line over the skyline
    this.webLine.update(t, s.noSmoke ? 0 : e.swing, this.camera.aspect);

    // embers / ash
    const eu = this.embers.material.uniforms;
    eu.uTime.value = t; eu.uOpacity.value = e.embers; eu.uAsh.value = e.ash;
    this.embers.material.blending = e.ash > 0.5 ? THREE.NormalBlending : THREE.AdditiveBlending;
    this.embers.visible = e.embers > 0.01;
  }
}
