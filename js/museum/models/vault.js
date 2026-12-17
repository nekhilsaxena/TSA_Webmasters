// Ornate bank vault door for each wing's escape room: polished steel, brass, and the wing's jewel color.
import { THREE, FONT, PI, G, at, rot, MX, rbox, box, cyl, sph, torus, textTexture, mergeStatic } from './kit.js';
import { PM, JEWEL } from './pedestal.js';
import { NUMERAL } from '../scene.js';

function dialTexture() {
  return textTexture(256, 256, (g, w) => {
    const c = w / 2;
    const grd = g.createRadialGradient(c, c, 10, c, c, c); grd.addColorStop(0, '#F2F2F2'); grd.addColorStop(1, '#A9AEB3');
    g.fillStyle = grd; g.beginPath(); g.arc(c, c, c, 0, PI * 2); g.fill();
    g.strokeStyle = '#1A1A1A'; g.fillStyle = '#1A1A1A'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 16px ${FONT}`;
    for (let i = 0; i < 100; i += 2) {
      const a = (i / 100) * PI * 2 - PI / 2, long = i % 10 === 0;
      g.lineWidth = long ? 3 : 1.5;
      g.beginPath(); g.moveTo(c + Math.cos(a) * (c - 6), c + Math.sin(a) * (c - 6)); g.lineTo(c + Math.cos(a) * (c - (long ? 26 : 16)), c + Math.sin(a) * (c - (long ? 26 : 16))); g.stroke();
      if (long) g.fillText(String(i), c + Math.cos(a) * (c - 42), c + Math.sin(a) * (c - 42));
    }
  });
}
function nameTexture(n) {
  return textTexture(512, 128, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#E9CC74'); grd.addColorStop(1, '#A57E25');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(60,40,8,0.8)'; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, h - 16);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 58px ${FONT}`;
    g.fillStyle = 'rgba(255,244,205,0.6)'; g.fillText(`Vault ${NUMERAL[n]}`, w / 2 + 2, h / 2 + 6);
    g.fillStyle = '#33240A'; g.fillText(`Vault ${NUMERAL[n]}`, w / 2, h / 2 + 4);
  });
}

export function vaultDoor(n) {
  const g = G();
  const steel = MX.chrome(), dark = MX.steel(), brass = PM.gold(), jewel = PM.jewel(n);
  const disc = (r, d, m, z, seg = 56) => at(rot(cyl(r, r, d, m, seg), PI / 2, 0, 0), 0, 0, z);
  // Square steel surround with brass corner rosettes
  g.add(at(rbox(3.0, 3.0, 0.16, 0.04, dark), 0, 0, -0.06));
  for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    g.add(at(rot(cyl(0.1, 0.1, 0.04, brass, 24), PI / 2, 0, 0), x * 1.32, y * 1.32, 0.04));
    g.add(at(sph(0.05, brass, 14, 10), x * 1.32, y * 1.32, 0.07));
  }
  // Frame rings
  g.add(at(torus(1.34, 0.1, steel, 14, 64), 0, 0, 0.04));
  g.add(at(torus(1.22, 0.035, brass, 8, 64), 0, 0, 0.1));
  // Door slab: everything on it goes in s, the leaf that swings on the right-hand hinges
  const s = G();
  s.add(disc(1.18, 0.3, dark, 0.08));
  s.add(disc(1.1, 0.04, steel, 0.25));
  s.add(at(torus(1.02, 0.022, brass, 8, 64), 0, 0, 0.27));
  // Jewel-colored inset with rays
  s.add(disc(0.9, 0.04, jewel, 0.27));
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * PI * 2;
    const ray = box(0.012, 0.36, 0.01, brass); ray.position.set(Math.cos(a) * 0.68, Math.sin(a) * 0.68, 0.295); ray.rotation.z = a - PI / 2;
    s.add(ray);
  }
  s.add(at(torus(0.5, 0.018, brass, 8, 48), 0, 0, 0.3), at(torus(0.86, 0.014, brass, 8, 64), 0, 0, 0.3));
  // Rivets and locking bolts around the rim
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * PI * 2;
    s.add(at(sph(0.022, brass, 10, 6), Math.cos(a) * 1.06, Math.sin(a) * 1.06, 0.27));
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * PI * 2 + 0.31;
    const bolt = rot(cyl(0.065, 0.065, 0.34, steel, 18), 0, 0, a - PI / 2);
    bolt.position.set(Math.cos(a) * 1.2, Math.sin(a) * 1.2, 0.17); s.add(bolt);
    g.add(at(rot(cyl(0.07, 0.07, 0.02, brass, 18), 0, 0, a - PI / 2), Math.cos(a) * 1.37, Math.sin(a) * 1.37, 0.17));
  }
  // Hinge barrels on the right
  for (const y of [-0.62, 0.62]) {
    g.add(at(cyl(0.11, 0.11, 0.46, steel, 24), 1.48, y, 0.12));
    g.add(at(cyl(0.12, 0.12, 0.04, brass, 24), 1.48, y + 0.25, 0.12), at(cyl(0.12, 0.12, 0.04, brass, 24), 1.48, y - 0.25, 0.12));
    s.add(at(rbox(0.36, 0.22, 0.08, 0.02, dark), 1.3, y, 0.2));
  }
  // Combination dial above the wheel, nameplate below
  const dial = G(); dial.position.set(0, 0.62, 0.32);
  dial.add(rot(cyl(0.17, 0.19, 0.06, brass, 40), PI / 2, 0, 0));
  dial.add(at(new THREE.Mesh(new THREE.CircleGeometry(0.15, 40), new THREE.MeshStandardMaterial({ map: dialTexture(), metalness: 0.6, roughness: 0.3 })), 0, 0, 0.031));
  dial.add(at(rot(cyl(0.05, 0.05, 0.05, steel, 20), PI / 2, 0, 0), 0, 0, 0.055));
  s.add(dial);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.155), new THREE.MeshStandardMaterial({ map: nameTexture(n), metalness: 0.7, roughness: 0.32 }));
  plate.position.set(0, -0.64, 0.302); s.add(plate);
  // Spoked wheel with knobbed handles
  const wheel = G(); wheel.position.z = 0.42;
  wheel.add(torus(0.36, 0.03, brass, 12, 48));
  for (let i = 0; i < 3; i++) { const s = cyl(0.018, 0.018, 0.72, brass, 10); s.rotation.z = (i / 3) * PI; wheel.add(s); }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    const tip = V3(Math.cos(a + PI / 2) * 0.47, Math.sin(a + PI / 2) * 0.47);
    const arm = cyl(0.02, 0.02, 0.14, steel, 10); arm.position.set(tip.x * 0.87, tip.y * 0.87, 0); arm.rotation.z = a; wheel.add(arm);
    wheel.add(at(sph(0.04, brass, 14, 10), tip.x, tip.y, 0));
  }
  wheel.add(rot(cyl(0.1, 0.12, 0.12, steel, 28), PI / 2, 0, 0), at(sph(0.07, brass, 18, 12), 0, 0, 0.07));
  wheel.add(at(rot(cyl(0.03, 0.03, 0.14, steel, 12), PI / 2, 0, 0), 0, 0, -0.08));
  const door = mergeStatic(g);
  // The vault's gold-lined chamber, inside the slab until the leaf swings away
  door.add(at(rot(cyl(1.16, 1.16, 0.01, PM.gold(), 56), PI / 2, 0, 0), 0, 0, 0.025));
  const leaf = G(); leaf.position.set(1.48, 0, 0.12);
  const back = G(); back.position.set(-1.48, 0, -0.12); // the hinge's pivot, undone so the slab sits where it was built
  const spin = mergeStatic(wheel);
  back.add(mergeStatic(s), spin);
  leaf.add(back);
  door.add(leaf);
  door.userData.wheel = spin;
  door.userData.leaf = leaf;
  return door;
}
const V3 = (x, y) => ({ x, y });
