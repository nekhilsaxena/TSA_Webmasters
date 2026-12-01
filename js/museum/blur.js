// Cinematic motion blur, only while the camera glides between stops.
// Still frames render straight to the screen (sharp and cheap); during a glide we
// render through EffectComposer and smear along the screen-space motion (radial for
// moving forward, directional for turning and side steps) with 8 samples.
// Off in Calm mode, with reduced motion, and after 2s below ~40fps.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { get as getSetting } from '../settings.js';

const MotionBlurShader = {
  uniforms: {
    tDiffuse: { value: null },
    uDir: { value: new THREE.Vector2() },     // directional smear, in uv
    uRadial: { value: 0 },                     // zoom smear from the centre
    uCenter: { value: new THREE.Vector2(0.5, 0.5) },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform vec2 uDir;
    uniform float uRadial;
    uniform vec2 uCenter;
    varying vec2 vUv;
    const int N = 8;
    void main() {
      vec2 toC = vUv - uCenter;
      // radial smear grows toward the edges, so the centre (where you're heading) stays crisp
      vec2 stepv = uDir + toC * uRadial * smoothstep(0.0, 0.55, length(toC));
      vec4 acc = vec4(0.0);
      float wsum = 0.0;
      for (int i = 0; i < N; i++) {
        float f = float(i) / float(N - 1) - 0.5;
        float w = 1.0 - abs(f) * 0.9;           // soft tent kernel
        acc += texture2D(tDiffuse, clamp(vUv - stepv * f, 0.001, 0.999)) * w;
        wsum += w;
      }
      gl_FragColor = acc / wsum;
    }`,
};

export function createBlur(renderer, scene, camera, { isCalm, nav, force = false }) {
  let composer = null, pass = null;
  let amount = 0;                 // 0..1 envelope, ramps in and out
  const dir = new THREE.Vector2(), smDir = new THREE.Vector2();
  let radial = 0, smRadial = 0;
  let slowFor = 0, disabled = false, last = performance.now();
  const inv = new THREE.Quaternion(), v = new THREE.Vector3();

  // 3D quality from Settings: Low = 1x pixels, Auto = up to 1.5x, High = up to 2x
  function applyQuality() {
    const q = getSetting('quality');
    const cap = q === 'low' ? 1 : q === 'high' ? 2 : 1.5;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
    if (composer) {
      const s = renderer.getSize(new THREE.Vector2());
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(s.x, s.y);
    }
  }
  applyQuality();
  window.addEventListener('glassbox:settings', (e) => {
    const key = e.detail?.key;
    if (key === 'quality' || key == null) applyQuality();
  });

  function ensure() {
    if (composer) return true;
    try {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      pass = new ShaderPass(MotionBlurShader);
      composer.addPass(pass);
      composer.addPass(new OutputPass());   // tone mapping + sRGB, same as a direct render
      const s = renderer.getSize(new THREE.Vector2());
      composer.setPixelRatio(renderer.getPixelRatio()); // keeps the renderer's 1.5 cap
      composer.setSize(s.x, s.y);
      return true;
    } catch (err) { console.warn('Motion blur off:', err); disabled = true; return false; }
  }

  function render() {
    const now = performance.now();
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    // Chromebook safety: below ~40fps for 2s, switch blur off for the visit
    if (!force) {
      slowFor = dt > 1 / 40 ? slowFor + dt : Math.max(0, slowFor - dt * 2);
      if (slowFor > 2) disabled = true;
    }
    const allowed = !disabled && !isCalm() && getSetting('motionBlur') !== false && getSetting('quality') !== 'low';
    const m = nav.motion;
    if (allowed && m.gliding) {
      // Camera-space velocity: forward speed drives the zoom smear, side speed and turning the directional one
      inv.copy(camera.quaternion).invert();
      v.copy(m.vel).applyQuaternion(inv);
      const fwd = -v.z;
      radial = THREE.MathUtils.clamp(fwd * 0.0045, -0.05, 0.05);
      dir.set(v.x * 0.0022 - m.yawRate * 0.015, -v.y * 0.0022 + m.pitchRate * 0.015);
      if (dir.length() > 0.022) dir.setLength(0.022);
    } else { radial = 0; dir.set(0, 0); }
    const target = allowed && m.gliding ? 1 : 0;
    const k = 1 - Math.exp(-dt * (target ? 9 : 6));
    amount += (target - amount) * k;
    smRadial += (radial - smRadial) * Math.min(1, dt * 14);
    smDir.lerp(dir, Math.min(1, dt * 14));
    const strength = amount * (Math.abs(smRadial) * 20 + smDir.length() * 33);
    if (!allowed || amount < 0.02 || strength < 0.02 || !ensure()) {
      renderer.render(scene, camera);
      return;
    }
    pass.uniforms.uRadial.value = smRadial * amount;
    pass.uniforms.uDir.value.copy(smDir).multiplyScalar(amount);
    composer.render(dt);
  }

  return {
    render,
    setSize(w, h) { if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); } },
    get active() { return amount > 0.02 && !disabled; },
    get disabled() { return disabled; },
  };
}
