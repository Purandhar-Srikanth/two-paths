// Searchlight: volumetric cone into a low cloud deck (plain circle, no emblem),
// plus the "lens" subject used in DARK HERO scenes.
import * as THREE from 'three';
import noise from '../shaders/noise.glsl?raw';
import beamFrag from '../shaders/searchlight.frag.glsl?raw';
import cloudFrag from '../shaders/clouds.frag.glsl?raw';

export function createSearchlight() {
  const group = new THREE.Group();
  // cone, unit height along +Y, apex at origin (narrow at lamp)
  const geo = new THREE.CylinderGeometry(1, 0.06, 1, 48, 1, true);
  geo.translate(0, 0.5, 0);
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 1 }, uColor: { value: new THREE.Color('#ffe7a8') } },
    vertexShader: /* glsl */`
      varying vec2 vUv; varying vec3 vNormalV; varying vec3 vViewDir; varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vec4 mv = viewMatrix * wp;
        vNormalV = normalMatrix * normal;
        vViewDir = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: noise + '\n' + beamFrag,
  });
  const beam = new THREE.Mesh(geo, beamMat);
  beam.frustumCulled = false;
  beam.renderOrder = 3;

  const cloudMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 }, uOpacity: { value: 1 }, uSpot: { value: new THREE.Vector2() }, uSpotOn: { value: 1 },
      uDark: { value: new THREE.Color('#0b1018') }, uLit: { value: new THREE.Color('#c9c2a3') },
    },
    vertexShader: /* glsl */`
      varying vec3 vWorld;
      void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: noise + '\n' + cloudFrag,
  });
  const clouds = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), cloudMat);
  clouds.rotation.x = Math.PI / 2;
  clouds.position.y = 120;
  clouds.renderOrder = 2;
  clouds.frustumCulled = false;

  // small lamp glow at the base
  const lamp = new THREE.Mesh(new THREE.CircleGeometry(1.6, 24), new THREE.MeshBasicMaterial({ color: '#fff3c9', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  group.add(clouds, beam, lamp);

  const origin = new THREE.Vector3(18, 58, -150);
  const spot = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  return {
    group, beam, clouds, lamp,
    update(t, sweep, opacity, camera) {
      // sweep the target across the cloud deck
      const a = Math.sin(t * 0.13) * 0.55 + sweep;
      spot.set(origin.x + Math.sin(a) * 120, clouds.position.y, origin.z - 60 + Math.cos(a * 1.3) * 70);
      dir.subVectors(spot, origin);
      const len = dir.length();
      beam.position.copy(origin);
      beam.quaternion.setFromUnitVectors(up, dir.normalize());
      beam.scale.set(19, len, 19);
      lamp.position.copy(origin);
      lamp.lookAt(camera.position);
      beamMat.uniforms.uTime.value = t;
      beamMat.uniforms.uOpacity.value = opacity;
      cloudMat.uniforms.uTime.value = t;
      cloudMat.uniforms.uSpot.value.set(spot.x, spot.z);
      cloudMat.uniforms.uSpotOn.value = opacity;
      lamp.material.opacity = opacity;
    },
  };
}

/** Searchlight lens subject: fresnel-ringed glass with a glowing ring and rim light. */
export function createLens() {
  const group = new THREE.Group();
  const discMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 1 }, uColor: { value: new THREE.Color('#F5C518') }, uRim: { value: new THREE.Color('#7da2c9') } },
    vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uOpacity; uniform vec3 uColor, uRim; varying vec2 vUv;
      void main() {
        vec2 p = vUv - 0.5; float r = length(p) * 2.0;
        if (r > 1.0) discard;
        float rings = pow(0.5 + 0.5 * cos(r * 46.0 - uTime * 0.6), 8.0) * (0.25 + r * 0.6);   // fresnel lens grooves
        float core = exp(-r * r * 6.0);
        float hot = exp(-r * r * 40.0);
        float rim = smoothstep(0.75, 1.0, r) * smoothstep(1.0, 0.94, r);
        float side = smoothstep(-0.3, 0.6, -p.x - p.y);                                   // rim light from top-left
        vec3 col = uColor * (core * 0.9 + rings * 0.35) + vec3(1.0, 0.97, 0.88) * hot + uRim * rim * side * 1.4;
        float a = clamp(core * 0.8 + rings * 0.3 + hot + rim * side, 0.0, 1.0) * uOpacity;
        gl_FragColor = vec4(col, a);
      }`,
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(2, 96), discMat);
  const ringMat = new THREE.MeshBasicMaterial({ color: '#ffd76a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.025, 8, 160), ringMat);
  const ring2Mat = ringMat.clone(); ring2Mat.color.set('#8aa4c2');
  const ring2 = new THREE.Mesh(new THREE.RingGeometry(2.55, 2.58, 160, 1, 0, Math.PI * 1.55), ring2Mat);
  // halo sprite
  const haloMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uOpacity: { value: 1 }, uColor: { value: new THREE.Color('#F5C518') } },
    vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */`uniform float uOpacity; uniform vec3 uColor; varying vec2 vUv;
      void main(){ float r = length(vUv - 0.5) * 2.0; float a = exp(-r * r * 4.0) * 0.35 * uOpacity; gl_FragColor = vec4(uColor, a); }`,
  });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), haloMat);
  halo.position.z = -0.5;
  group.add(halo, disc, ring, ring2);
  group.traverse((o) => { o.frustumCulled = false; o.renderOrder = 7; });
  return {
    group,
    update(t, opacity, mouse) {
      discMat.uniforms.uTime.value = t;
      discMat.uniforms.uOpacity.value = opacity;
      ringMat.opacity = opacity * (0.85 + 0.15 * Math.sin(t * 2.1));
      ring2Mat.opacity = opacity * 0.6;
      haloMat.uniforms.uOpacity.value = opacity;
      ring2.rotation.z = t * 0.12;
      group.rotation.y = mouse.x * 0.25;
      group.rotation.x = -mouse.y * 0.2;
      group.visible = opacity > 0.01;
    },
  };
}
