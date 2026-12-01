// Phone HUD for the 3D museum (index.html): folds the minimap to a Map button and the exhibit list to a
// bottom drawer, so the 3D view keeps most of a small screen. Styles: "Phones" in css/museum.css.
// It only adds two disclosure buttons; js/museum/hud.js still owns what the map and list show.
const phone = matchMedia('(max-width: 760px), (max-height: 500px)');

function disclosure(btn, target, label, onToggle) {
  const set = (open) => {
    target.toggleAttribute('data-folded', !open);
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', `${open ? 'Hide' : 'Show'} ${label}`);
    onToggle?.(open);
  };
  btn.addEventListener('click', () => set(target.hasAttribute('data-folded')));
  return set;
}

function start() {
  const map = document.querySelector('[data-hud="map"]');
  const list = document.querySelector('[data-hud="list"]');
  if (!map || !list) return;

  const mapBtn = document.createElement('button');
  mapBtn.type = 'button';
  mapBtn.className = 'mu-map__toggle';
  mapBtn.textContent = 'Map';
  map.prepend(mapBtn);
  const setMap = disclosure(mapBtn, map, 'the floor plan');

  const items = list.querySelector('.mu-items');
  items.id ||= 'mu-items';
  const listBtn = document.createElement('button');
  listBtn.type = 'button';
  listBtn.className = 'mu-list__toggle';
  listBtn.setAttribute('aria-controls', items.id);
  list.querySelector('.mu-list__head')?.append(listBtn);
  const setList = disclosure(listBtn, list, 'the exhibit list');
  // Picking an area tab means "show me that area": open the drawer
  list.querySelector('[data-hud="tabs"]')?.addEventListener('click', () => setList(true));

  // Folded by default on phones; always open on bigger screens
  const sync = () => { setMap(!phone.matches); setList(!phone.matches); };
  sync();
  phone.addEventListener('change', sync);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();
