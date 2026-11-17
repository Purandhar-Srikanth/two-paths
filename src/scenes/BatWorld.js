// BATMAN WORLD — fogged skyline, rain, searchlight into low clouds, lens subject, smoke.
import * as THREE from 'three';
import { createSky, createCity, fitToCamera, makeEnv, lerpEnv } from './common.js';
import { createRain } from './Rain.js';
import { createSearchlight, createLens } from './Searchlight.js';
import { createEmbers } from './Embers.js';
import { createSmoke } from './Smoke.js';
import { createSmokeSweep } from './SmokeSweep.js';

const ENV = {
  hero: { top: '#0a0f18', horizon: '#34414f', glow: '#8aa0b8', glowAmt: 0.3, fog: '#2a3442', fogD: 0.0066, base: '#0a0f16', win: '#F5C518', winAmt: 0.7, rim: '#6f8db0', rimAmt: 0.4,
    light: 1, clouds: 1, rain: 1, lens: 0, smoke: 0.18, dust: 0.25, ash: 0 },
  A: { top: '#050505', horizon: '#050607', glow: '#000000', glowAmt: 0, fog: '#050505', fogD: 0.04, base: '#050505', win: '#F5C518', winAmt: 0, rim: '#6f8db0', rimAmt: 0,
    light: 0, clouds: 0, rain: 0.35, lens: 1, smoke: 1, dust: 0.6, ash: 0 },
  B: { top: '#0a0e15', horizon: '#2a3441', glow: '#8aa0b8', glowAmt: 0.3, fog: '#212a35', fogD: 0.011, base: '#0e141c', win: '#F5C518', winAmt: 0.5, rim: '#6f8db0', rimAmt: 0.5,
    light: 1, clouds: 1, rain: 1, lens: 0, smoke: 0.3, dust: 0.3, ash: 0 },
  C: { top: '#f0f1f3', horizon: '#e3e6ea', glow: '#ffffff', glowAmt: 0, fog: '#e8eaed', fogD: 0.0105, base: '#b4bac2', win: '#ffffff', winAmt: 0, rim: '#ffffff', rimAmt: 0,
    light: 0, clouds: 0, rain: 0, lens: 0, smoke: 0.55, dust: 1, ash: 1 },
  off: { top: '#050505', horizon: '#050505', glow: '#000000', glowAmt: 0, fog: '#050505', fogD: 0.04, base: '#050505', win: '#000000', winAmt: 0, rim: '#000000', rimAmt: 0,
    light: 0, clouds: 0, rain: 0, lens: 0, smoke: 0, dust: 0, ash: 0 },
};

export class BatWorld {
  constructor(q = 1) {
    this.q = q;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(46, 1, 0.5, 2400);
    this.camera.position.set(-30, 16, 70);
    this.scene.add(this.camera);
    this.env = makeEnv(ENV.hero);
    this.targets = Object.fromEntries(Object.entries(ENV).map(([k, v]) => [k, makeEnv(v)]));
    this.look = new THREE.Vector3(10, 60, -160);
    this.lookTarget = this.look.clone();
    this.camTarget = this.camera.position.clone();
  }

  build() {
    const q = this.q;
    this.sky = createSky();
    this.sky.material.uniforms.uGlowDir.value.set(0.3, 0.1, -1).normalize();
    this.city = createCity({
      count: Math.round(1500 * q), seed: 19, maxH: 170, spreadX: 240, avenue: 20, farZ: -560, profile: 'skyline', avenueEnd: -230,
      extra: [[18, -150, 16, 58, 16]], // the tower that carries the searchlight
    });
    this.city.material.uniforms.uWinRatio.value = 0.16;
    this.search = createSearchlight();
    this.scene.add(this.sky, this.city, this.search.group);

    this.lens = createLens();
    this.lens.group.position.set(0, 0, -12);
    this.camera.add(this.lens.group);

    this.smoke = createSmoke({ dir: 1, color: '#1b2029', glow: '#F5C518' });
    this.camera.add(this.smoke);

    const rain = createRain({ count: Math.round(2400 * q) });
    this.rain = rain.lines; this.splash = rain.splash;
    this.camera.add(this.rain, this.splash);

    this.dust = createEmbers({ count: Math.round(420 * q), color: '#9db4cc', seed: 9 });
    this.camera.add(this.dust);

    this.sweep = createSmokeSweep();
    this.camera.add(this.sweep.mesh);
  }

  setAspect(a, px) {
    this.camera.aspect = a;
    this.camera.updateProjectionMatrix();
    fitToCamera(this.smoke, this.camera, 11, 1.02);
    this.smoke.material.uniforms.uAspect.value = a;
    fitToCamera(this.sweep.mesh, this.camera, 16, 1.02);
    this.sweep.setAspect(a);
    this.splash.material.uniforms.uPx.value = px;
    this.dust.material.uniforms.uPx.value = px;
  }

  update(s) {
    const mood = ENV[s.mood] ? s.mood : 'off';
    const k = 1 - Math.pow(0.001, s.dt * 0.9);
    lerpEnv(this.env, this.targets[mood], s.snap ? 1 : k);
    const e = this.env;
    const t = s.t, p = s.progress;
    const light = mood === 'C';

    const su = this.sky.material.uniforms;
    su.uTop.value.copy(e.top); su.uHorizon.value.copy(e.horizon); su.uGlow.value.copy(e.glow); su.uGlowAmt.value = e.glowAmt;
    su.uGround.value.copy(e.fog).multiplyScalar(light ? 1 : 0.6);
    const cu = this.city.material.uniforms;
    cu.uBase.value.copy(e.base); cu.uWin.value.copy(e.win); cu.uWinAmt.value = e.winAmt; cu.uFog.value.copy(e.fog);
    cu.uFogDensity.value = e.fogD; cu.uRim.value.copy(e.rim); cu.uRimAmt.value = e.rimAmt;

    // camera: slow, heavy dolly looking up toward the beam
    if (light) {
      this.camTarget.set(-Math.sin(p * 2) * 10, 70 - p * 10, 90 - p * 60);
      this.lookTarget.set(0, 34, -200);
    } else {
      this.camTarget.set(-16 + p * 26 + Math.sin(t * 0.17) * 0.8, 40 + p * 10 + Math.sin(t * 0.27) * 0.4, 80 - p * 95);
      this.lookTarget.set(8 + p * 10, 62 + p * 8, -200);
    }
    this.camera.position.lerp(this.camTarget, s.snap ? 1 : k * 0.5);
    this.look.lerp(this.lookTarget, s.snap ? 1 : k * 0.5);
    this.camera.lookAt(this.look);
    this.sky.position.copy(this.camera.position);

    // searchlight + clouds
    this.search.update(t, p * 0.8, e.light, this.camera);
    this.search.clouds.material.uniforms.uOpacity.value = e.clouds;
    this.search.group.visible = e.clouds > 0.01 || e.light > 0.01;

    // smoke ribbon sweeping through the beam (only while the searchlight is on)
    this.sweep.update(t, s.noSmoke ? 0 : e.light * 0.9);

    // subject
    this.lens.update(t, e.lens, s.mouse || { x: 0, y: 0 });
    this.lens.group.scale.setScalar((1 + p * 0.1) * (s.stacked ? 0.6 : 1));

    // smoke
    const mu = this.smoke.material.uniforms;
    mu.uTime.value = t; mu.uOpacity.value = s.noSmoke ? 0 : e.smoke; mu.uLight.value = light ? 1 : 0;
    mu.uColor.value.set(light ? '#8a8d92' : '#1b2029');
    mu.uGlow.value.set(light ? '#676a70' : '#F5C518');
    this.smoke.visible = mu.uOpacity.value > 0.01;

    // rain
    const r = s.noRain ? 0 : e.rain;
    this.rain.material.uniforms.uTime.value = t;
    this.rain.material.uniforms.uOpacity.value = r;
    this.splash.material.uniforms.uTime.value = t;
    this.splash.material.uniforms.uOpacity.value = r;
    this.rain.visible = this.splash.visible = r > 0.01;

    // dust / ash
    const du = this.dust.material.uniforms;
    du.uTime.value = t; du.uOpacity.value = e.dust; du.uAsh.value = e.ash;
    this.dust.material.blending = e.ash > 0.5 ? THREE.NormalBlending : THREE.AdditiveBlending;
    this.dust.visible = e.dust > 0.01;
  }
}
