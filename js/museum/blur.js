// The museum's one post chain: render, ambient occlusion (GTAO), bloom for lamps and beams,
// cinematic motion blur (only while the camera glides between stops), tone mapping, then a warm
// grade with a soft vignette. lighting.js decides the tier and shares it through `post`.
//   low:  straight to the screen, no passes (motion blur off too)
//   auto: bloom + grade; AO switches on only if the GPU holds 50fps+ with it, and off again if it can't
//   high: AO, bloom and grade
// Motion blur: off in Calm mode, with reduced motion, and after 2s below ~40fps.
// [perf] Low performance mode: no post chain at all (the composer is freed), 0.75x pixels (1x on small screens).
import * as THREE from 'three';
// [perf] The post-processing addons load alongside the museum's build, so its first frame already has them (the low tier waits
// until motion blur wants them; Low performance mode never downloads them). Until they arrive, frames go straight to the screen.
let EffectComposer, RenderPass, ShaderPass, OutputPass, UnrealBloomPass, GTAOPass;
let addons = null; // null: not asked yet; a promise while loading; true once loaded; false if they failed
function loadAddons() {
  addons = Promise.all([
    import('three/addons/postprocessing/EffectComposer.js'), import('three/addons/postprocessing/RenderPass.js'),
    import('three/addons/postprocessing/ShaderPass.js'), import('three/addons/postprocessing/OutputPass.js'),
    import('three/addons/postprocessing/UnrealBloomPass.js'), import('three/addons/postprocessing/GTAOPass.js'),
  ]).then((m) => {
    [{ EffectComposer }, { RenderPass }, { ShaderPass }, { OutputPass }, { UnrealBloomPass }, { GTAOPass }] = m;
    addons = true;
  }, (err) => { console.warn('Post effects off:', err); addons = false; });
}
import { get as getSetting } from '../settings.js';
import { post, tier, perfMode } from './lighting.js';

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
    const int N = 10;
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

/** After tone mapping: a slight warm grade (cooler shadows, golden highlights), a soft vignette and dither. */
const FinishShader = {
  uniforms: { tDiffuse: { value: null }, uAspect: { value: 1 }, uVignette: { value: 0.32 }, uWarm: { value: 1 } },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float uAspect, uVignette, uWarm;
    varying vec2 vUv;
    void main() {
      vec4 src = texture2D(tDiffuse, vUv);
      vec3 c = src.rgb;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      vec3 shadowTint = vec3(0.97, 0.985, 1.03), lightTint = vec3(1.045, 1.0, 0.92);
      c *= mix(shadowTint, lightTint, smoothstep(0.05, 0.75, l)) * uWarm + (1.0 - uWarm);
      c = mix(vec3(l), c, 1.06);                                   // a little more saturation
      c = c * c * (3.0 - 2.0 * c) * 0.18 + c * 0.82;               // gentle S-curve for contrast
      vec2 d = (vUv - 0.5) * vec2(uAspect, 1.0);
      c *= 1.0 - uVignette * smoothstep(0.35, 1.05, length(d));
      c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
      gl_FragColor = vec4(c, src.a);
    }`,
};

export function createBlur(renderer, scene, camera, { isCalm, nav, force = false }) {
  let composer = null, blurPass = null, bloomPass = null, aoPass = null, finishPass = null;
  let amount = 0;                 // 0..1 envelope, ramps in and out
  const dir = new THREE.Vector2(), smDir = new THREE.Vector2();
  let radial = 0, smRadial = 0;
  let slowFor = 0, disabled = false, last = performance.now();
  const inv = new THREE.Quaternion(), v = new THREE.Vector3();
  const size = new THREE.Vector2();

  // AO on auto: measure the frame rate without it, try it, keep it only above 50fps
  const ao = { state: 'wait', t: 0, frames: 0, time: 0, since: performance.now() };

  // 3D quality: Low = 1x pixels, Auto = up to 1.5x, High = up to 2x
  function applyQuality() {
    post.tier = tier();
    const perf = perfMode();
    const small = Math.min(window.innerWidth, window.innerHeight) < 600;
    const cap = perf ? (small ? 1 : 0.75) : post.tier === 'low' ? 1 : post.tier === 'high' ? 2 : 1.5; // [perf]
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
    if (perf) freeComposer(); // [perf]
    ao.state = post.tier === 'high' ? 'on' : post.tier === 'low' ? 'never' : 'wait';
    ao.frames = 0; ao.time = 0; ao.since = performance.now();
    resize();
  }
  function resize() {
    if (!composer) return;
    renderer.getSize(size);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(size.x, size.y);
    finishPass.uniforms.uAspect.value = size.x / Math.max(1, size.y);
  }
  window.addEventListener('glassbox:settings', (e) => {
    const key = e.detail?.key;
    if (key === 'quality' || key === 'performance' || key == null) applyQuality();
  });
  // [perf] Give the post chain's render targets back to the GPU; ensure() builds them again if needed
  function freeComposer() {
    if (!composer) return;
    try { for (const p of composer.passes) p.dispose?.(); composer.dispose(); } catch { /* best effort */ }
    composer = blurPass = bloomPass = aoPass = finishPass = null;
  }

  function ensure() {
    if (composer) return true;
    if (disabled === 'post') return false;
    if (addons !== true) { if (addons === null) loadAddons(); return false; }
    try {
      renderer.getSize(size);
      const pr = renderer.getPixelRatio();
      const rt = new THREE.WebGLRenderTarget(size.x * pr, size.y * pr, { type: THREE.HalfFloatType, samples: renderer.capabilities.isWebGL2 ? 4 : 0 });
      composer = new EffectComposer(renderer, rt);
      composer.addPass(new RenderPass(scene, camera));
      aoPass = new GTAOPass(scene, camera, size.x, size.y, undefined, { radius: 0.7, distanceExponent: 1.4, thickness: 1.2, scale: 1.1, samples: 12 }, { radius: 6, samples: 12 });
      aoPass.blendIntensity = 0.85;
      // Glass, light pools, beams and dust write no depth, so keep them out of the AO buffer
      aoPass.overrideVisibility = function () {
        const cache = this._visibilityCache;
        this.scene.traverse((o) => {
          cache.set(o, o.visible);
          const m = o.material;
          if (o.isPoints || o.isLine || o.isSprite || (m && !Array.isArray(m) && (m.depthWrite === false || (m.transparent && m.opacity < 0.95) || m.blending === THREE.AdditiveBlending))) o.visible = false;
        });
      };
      composer.addPass(aoPass);
      bloomPass = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.3, 0.4, 1.5);
      composer.addPass(bloomPass);
      blurPass = new ShaderPass(MotionBlurShader);
      composer.addPass(blurPass);
      composer.addPass(new OutputPass());   // tone mapping + sRGB, same as a direct render
      finishPass = new ShaderPass(FinishShader);
      composer.addPass(finishPass);
      resize();
      return true;
    } catch (err) { console.warn('Post effects off:', err); disabled = 'post'; composer = null; return false; }
  }

  function trackAO(dt, gliding) {
    if (post.tier !== 'auto') return;
    if (gliding || dt > 0.2) return;                       // only judge steady frames
    const now = performance.now();
    if (ao.state === 'wait') { if (now - ao.since > 3000) { ao.state = 'base'; ao.frames = 0; ao.time = 0; } return; }
    if (ao.state === 'never') return;
    ao.frames++; ao.time += dt;
    if (ao.time < 2.5) return;
    const fps = ao.frames / ao.time;
    ao.frames = 0; ao.time = 0;
    if (ao.state === 'base') ao.state = fps >= 57 ? 'trial' : 'never';      // no headroom: skip AO
    else if (ao.state === 'trial' || ao.state === 'on') ao.state = fps >= 50 ? 'on' : 'never';
    post.fps = Math.round(fps);
  }

  function render() {
    renderer.info.reset();
    const now = performance.now();
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    if (post.perf) { renderer.render(scene, camera); return; }   // [perf] straight to the screen, nothing else (lighting.js sets post.perf)
    // Chromebook safety: below ~40fps for 2s, switch motion blur off for the visit
    if (!force) {
      slowFor = dt > 1 / 40 ? slowFor + dt : Math.max(0, slowFor - dt * 2);
      if (slowFor > 2 && disabled === false) disabled = true;
    }
    const allowed = disabled === false && !isCalm() && getSetting('motionBlur') !== false && post.tier !== 'low';
    const m = nav.motion;
    trackAO(dt, m.gliding);
    if (allowed && m.gliding) {
      // Camera-space velocity: forward speed drives the zoom smear, side speed and turning the directional one
      inv.copy(camera.quaternion).invert();
      v.copy(m.vel).applyQuaternion(inv);
      const fwd = -v.z;
      // Gentle: the smear builds with speed and tops out low, so 10 taps blend smoothly instead of striping
      radial = THREE.MathUtils.clamp(fwd * 0.0026, -0.028, 0.028);
      dir.set(v.x * 0.0022 - m.yawRate * 0.015, -v.y * 0.0022 + m.pitchRate * 0.015);
      if (dir.length() > 0.014) dir.setLength(0.014);
    } else { radial = 0; dir.set(0, 0); }
    const target = allowed && m.gliding ? 1 : 0;
    const k = 1 - Math.exp(-dt * (target ? 9 : 6));
    amount += (target - amount) * k;
    smRadial += (radial - smRadial) * Math.min(1, dt * 14);
    smDir.lerp(dir, Math.min(1, dt * 14));
    const strength = amount * (Math.abs(smRadial) * 20 + smDir.length() * 33);
    const blurring = allowed && amount >= 0.02 && strength >= 0.02;
    if ((post.tier === 'low' && !blurring) || !ensure()) {
      renderer.render(scene, camera);
      return;
    }
    blurPass.enabled = blurring;
    blurPass.uniforms.uRadial.value = smRadial * amount;
    blurPass.uniforms.uDir.value.copy(smDir).multiplyScalar(amount);
    bloomPass.enabled = post.bloom;
    aoPass.enabled = !blurring && (ao.state === 'on' || ao.state === 'trial');   // AO is lost in the smear anyway
    post.ao = aoPass.enabled;
    composer.render(dt);
  }
  applyQuality();
  if (addons === null && !perfMode() && post.tier !== 'low') loadAddons();

  return {
    render,
    setSize() { resize(); },
    get active() { return amount > 0.02 && disabled === false; },
    get disabled() { return disabled !== false; },
  };
}
