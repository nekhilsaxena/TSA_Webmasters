// fold up the 3D controls on a phone
const phone = matchMedia('(max-width: 760px), (max-height: 500px)');
const narrow = matchMedia('(max-width: 760px)');

function start() {
  const map = document.querySelector('[data-hud="map"]');
  const list = document.querySelector('[data-hud="list"]');
  const items = list?.querySelector('.mu-items');
  if (!list || !items) return;

  items.id ||= 'mu-items';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'mu-list__toggle';
  btn.setAttribute('aria-controls', items.id);
  list.querySelector('.mu-list__head')?.append(btn);

  const closeMap = () => map?.classList.contains('is-open') && map.querySelector('.mu-map__toggle')?.click();
  const setList = (open) => {
    list.toggleAttribute('data-folded', !open);
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', `${open ? 'Hide' : 'Show'} the exhibit list`);
    if (open && narrow.matches) closeMap();
  };
  btn.addEventListener('click', () => setList(list.hasAttribute('data-folded')));
  // open the map when you pick an area
  list.querySelector('[data-hud="tabs"]')?.addEventListener('click', (e) => { if (e.target.closest('button')) setList(true); });
  // hud.js already opened the map before the click got here
  map?.addEventListener('click', (e) => {
    if (narrow.matches && e.target.closest('.mu-map__toggle') && map.classList.contains('is-open')) setList(false);
  });

  // start folded on phones and open on bigger screens
  const sync = () => setList(!phone.matches);
  sync();
  phone.addEventListener('change', sync);
}

/* tuck the links behind Menu on phones */
function startMenu() {
  const bar = document.querySelector('.mu-bar');
  const menu = bar?.querySelector('.mu-menu');
  const links = bar?.querySelector('.mu-links');
  if (!menu || !links) return;
  const setOpen = (open, focus = false) => {
    bar.toggleAttribute('data-open', open);
    menu.setAttribute('aria-expanded', String(open));
    if (open && focus) links.querySelector('a')?.focus();
    if (!open && focus) menu.focus();
  };
  menu.addEventListener('click', () => setOpen(!bar.hasAttribute('data-open'), true));
  bar.addEventListener('keydown', (e) => { if (e.key === 'Escape' && bar.hasAttribute('data-open')) { e.preventDefault(); setOpen(false, true); } });
  bar.addEventListener('focusout', (e) => { if (bar.hasAttribute('data-open') && e.relatedTarget && !bar.contains(e.relatedTarget)) setOpen(false); });
  document.addEventListener('pointerdown', (e) => { if (bar.hasAttribute('data-open') && !bar.contains(e.target)) setOpen(false); });
  narrow.addEventListener('change', () => setOpen(false));
}

function boot() { start(); startMenu(); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
