// The Auditorium's picture: bloom on torches, gold and beams, then a film grade with vignette,
// a little grain, desaturation (the slow-motion beat) and a flash (impacts, the fall).
// Low performance mode draws straight to the screen with no passes.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const Grade = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, vignette: { value: 0.9 }, grain: { value: 0.045 }, desat: { value: 0 }, flash: { value: 0 }, dark: { value: 0 }, flashColor: { value: new THREE.Color(1, 0.95, 0.85) } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time, vignette, grain, desat, flash, dark; uniform vec3 flashColor; varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + time * 7.13) * 43758.5453); }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      c.rgb = mix(c.rgb, vec3(l) * vec3(1.02, 0.98, 0.9), desat);
      vec2 d = vUv - 0.5; c.rgb *= 1.0 - vignette * dot(d, d) * 1.6;
      c.rgb += (hash(vUv * 900.0) - 0.5) * grain;
      c.rgb = mix(c.rgb, flashColor, flash);
      c.rgb *= 1.0 - dark;
      gl_FragColor = c;
    }`,
};

export function createPost(renderer, scene, camera, { perf }) {
  const grade = new ShaderPass(Grade);
  let composer = null, bloom = null;
  if (!perf) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.75, 0.55, 0.82);
    composer.addPass(bloom);
    composer.addPass(grade);
    composer.addPass(new OutputPass());
  }
  const u = grade.material.uniforms;
  return {
    u,
    setSize(w, h) { composer?.setSize(w, h); bloom?.setSize(w / 2, h / 2); },
    render(t) { u.time.value = t % 100; if (composer) composer.render(); else renderer.render(scene, camera); },
    /** Without the passes, darkness has to come from the exposure instead. */
    get passes() { return !!composer; },
  };
}
