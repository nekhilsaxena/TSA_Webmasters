// A request as a sealed letter on the hall's desk: an envelope addressed in ink with a wax seal in its client's
// colour. Opening it breaks the seal, lifts the letter off the desk and turns it to the camera as its text appears;
// putting it back reverses that. Words are painted on canvases (no image files).
import { prop } from './stage/look.js';
import { JOBS } from './jobs.js';
import { hashSeed } from './rng.js';

const WAX = ['#8E2A22', '#2F4A7A', '#3F6B3A', '#6B2F5E', '#9A6A1E'];
const W = 1024, H = 694, INK = '#2A2018', SOFT = '#6A5A44', GILT = '#8A6A22';
const pct = (x) => `${Math.round(x * 100)}%`;

function canvasTexture(THREE, draw) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const paint = () => { const g = c.getContext('2d'); g.clearRect(0, 0, W, H); draw(g); t.needsUpdate = true; };
  paint();
  document.fonts?.ready.then(paint); // again once the carved and reading faces have loaded
  return t;
}

function wrap(g, text, x, y, maxW, lh, maxLines) {
  const words = text.split(' ');
  let line = '', n = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (g.measureText(test).width > maxW && line) {
      if (++n === maxLines) { g.fillText(`${line}...`, x, y); return y + lh; }
      g.fillText(line, x, y); line = words[i]; y += lh;
    } else line = test;
  }
  if (line) { g.fillText(line, x, y); y += lh; }
  return y;
}

// The envelope: who it is from, above the seal
function address(g, r) {
  g.textAlign = 'center'; g.fillStyle = INK;
  g.font = '700 84px Cinzel, Georgia, serif';
  g.fillText(r.client.name, W / 2, H * 0.3, W - 100);
  g.fillStyle = SOFT; g.font = 'italic 50px "Libre Caslon Text", Georgia, serif';
  g.fillText(r.client.role, W / 2, H * 0.44, W - 100);
}

// The letter itself, once opened
function contents(g, r) {
  g.textAlign = 'left'; g.fillStyle = INK;
  g.font = '700 46px Cinzel, Georgia, serif';
  g.fillText(r.client.name, 70, 92, W - 140);
  g.fillStyle = GILT; g.fillRect(70, 116, W - 140, 3);
  g.fillStyle = INK; g.font = 'italic 36px "Libre Caslon Text", Georgia, serif';
  const y = wrap(g, r.text, 70, 182, W - 140, 50, 8);
  g.fillStyle = SOFT; g.font = '600 30px "Libre Franklin", Arial, sans-serif';
  g.fillText(`${JOBS[r.job]?.name || r.job}. Needs a score of ${pct(r.target)}.`, 70, Math.min(H - 50, y + 30), W - 140);
}

/** One letter for request r, lying flat. Returns { group, open(), close(), hover(on), frame(dt), state }. */
export function makeLetter(stage, r) {
  const { THREE } = stage;
  const group = new THREE.Group();
  const seal = prop('seal', { tint: { seal_wax: WAX[hashSeed(r.client.name) % WAX.length] } });
  seal.position.set(0, 0.008, 0.06); // on the flap
  seal.scale.setScalar(1.25);
  const plane = (tex, y, opacity) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.406), new THREE.MeshStandardMaterial({ map: tex, transparent: true, opacity, roughness: 0.85, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = y;
    return m;
  };
  const face = plane(canvasTexture(THREE, (g) => address(g, r)), 0.0105, 1);
  const body = plane(canvasTexture(THREE, (g) => contents(g, r)), 0.011, 0);
  group.add(prop('letter'), seal, face, body);

  const L = { group, state: 'rest', lift: 0, to: 0 };
  let p0, q0;
  const read = (e) => { face.material.opacity = 1 - e; body.material.opacity = e; };
  /** Break the seal, then lift the letter and turn it to the camera. */
  L.open = async () => {
    if (L.state !== 'rest') return;
    L.state = 'moving';
    const cam = stage.camera, d = Math.max(1.3, 1.15 / cam.aspect);
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
    const p1 = cam.position.clone().addScaledVector(fwd, d).addScaledVector(right, cam.aspect > 1.3 ? -0.12 * d : 0);
    const q1 = cam.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));
    p0 = group.position.clone(); q0 = group.quaternion.clone();
    await stage.tween(320, (e) => { seal.position.y = 0.008 + e * 0.05; seal.rotation.z = e * 2.4; seal.scale.set(1.25 + e * 0.5, 1.25 * Math.max(0.01, 1 - e), 1.25 * Math.max(0.01, 1 - e)); });
    seal.visible = false;
    await stage.tween(900, (e) => {
      group.position.lerpVectors(p0, p1, e).y += Math.sin(Math.PI * e) * 0.12;
      group.quaternion.slerpQuaternions(q0, q1, e);
      read(e);
    });
    L.state = 'open';
  };
  /** Lay it back down where it was and seal it again. */
  L.close = async () => {
    if (L.state !== 'open') return;
    L.state = 'moving';
    const p1 = group.position.clone(), q1 = group.quaternion.clone();
    await stage.tween(700, (e) => { group.position.lerpVectors(p1, p0, e); group.quaternion.slerpQuaternions(q1, q0, e); read(1 - e); });
    seal.visible = true;
    await stage.tween(240, (e) => { seal.position.y = 0.008 + (1 - e) * 0.05; seal.rotation.z = 0; seal.scale.setScalar(1.25 * Math.max(0.01, e)); });
    L.state = 'rest'; L.lift = 0;
  };
  /** Hovered letters lift a little off the desk. */
  L.hover = (on) => { L.to = on ? 0.05 : 0; };
  L.frame = (dt) => {
    if (L.state !== 'rest') return;
    L.lift = stage.calm ? L.to : L.lift + (L.to - L.lift) * Math.min(1, dt * 12);
    group.position.y = L.restY + L.lift;
  };
  return L;
}
