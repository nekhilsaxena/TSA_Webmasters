// The Hall of Failures inside the 3D museum: a framed board on the left aisle wall of the Hall of Justice.
// Clicking it opens a reading panel with every case from data/failures.json (the same list as the classic lobby).
import * as THREE from 'three';
import { h, getJSON } from '../shell.js';

const W = 2.4, H = 1.6; // metres

/** The board, in Hall of Justice coordinates. `secret` from decor.js makes it clickable without counting as a secret. */
export function failuresBoard(secret) {
  const c = document.createElement('canvas');
  c.width = 1200; c.height = 800;
  const draw = () => {
    const g = c.getContext('2d');
    g.fillStyle = '#2a1a12'; g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = '#c9a54a'; g.lineWidth = 14; g.strokeRect(20, 20, c.width - 40, c.height - 40);
    g.lineWidth = 3; g.strokeRect(48, 48, c.width - 96, c.height - 96);
    g.fillStyle = '#e9d9a8'; g.textAlign = 'center';
    g.font = '700 104px Cinzel, Georgia, serif'; g.fillText('Hall of Failures', 600, 250);
    g.font = 'italic 62px "Libre Caslon Text", Georgia, serif';
    g.fillText('When AI got it wrong,', 600, 400);
    g.fillText('and what it teaches', 600, 480);
    g.font = '600 52px "Libre Franklin", Arial, sans-serif'; g.fillStyle = '#c9a54a';
    g.fillText('Click to read the cases', 600, 650);
  };
  draw();
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map, roughness: 0.6 }));
  board.position.set(-6.97, 2.6, -15); // left aisle wall, in the open bay above the pews, seen from the nave
  board.rotation.y = Math.PI / 2;
  secret(board, null, () => { openFailures(); return false; });
  board.userData.action.tip = { chip: '!', cls: 'w3', title: 'Hall of Failures', note: 'Real AI mistakes' };
  document.fonts?.ready.then(() => { draw(); map.needsUpdate = true; }); // the fonts may land after the first paint
  return board;
}

async function openFailures() {
  const items = await getJSON('data/failures.json').catch(() => []);
  const dlg = h('dialog', { class: 'mu-failures', 'aria-labelledby': 'mu-failures-title' },
    h('div', { class: 'mu-failures__head' },
      h('h2', { id: 'mu-failures-title' }, 'Hall of Failures'),
      h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => dlg.close() }, 'Close')),
    h('p', { class: 'mu-failures__lede' }, 'Real cases where AI went wrong, newest first. Each one teaches something about how AI works.'),
    h('ol', { class: 'mu-failures__list' }, items.slice().sort((a, b) => b.year - a.year).map((f) => h('li', {},
      h('p', { class: 'mu-failures__year' }, String(f.year)),
      h('h3', {}, f.title),
      h('p', {}, f.what),
      h('p', { class: 'mu-failures__lesson' }, f.lesson),
      f.source?.url ? h('p', { class: 'small' }, h('a', { href: f.source.url, rel: 'noopener', target: '_blank' }, f.source.title), `, ${f.source.publisher}`) : null))));
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
  window.dispatchEvent(new CustomEvent('glassbox:failures'));
}
