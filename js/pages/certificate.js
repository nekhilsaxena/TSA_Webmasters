// Certificate: a printable, engraved-style certificate with a stable ID derived from progress.
// If the visitor hasn't finished all 18 rooms (and isn't using the Curator Key), it lists what's left.
import { h, getJSON } from '../shell.js';
import * as P from '../progress.js';
import { capstoneText } from './capstone.js';

const NAME_KEY = 'glassbox.name';
const main = document.getElementById('main');
// The date written out in full, the way a printed certificate reads.
const dateFmt = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

const SEAL_SVG = `<svg viewBox="0 0 200 200" role="img" aria-label="Glassbox seal">
  <defs><path id="seal-ring" d="M100 100m-70 0a70 70 0 1 1 140 0a70 70 0 1 1-140 0"/></defs>
  <g fill="none" stroke="currentColor">
    <circle cx="100" cy="100" r="94" stroke-width="3"/>
    <circle cx="100" cy="100" r="88" stroke-width="1"/>
    <circle cx="100" cy="100" r="54" stroke-width="1.5"/>
    <circle cx="100" cy="100" r="94" stroke-width="7" stroke-dasharray="1.5 4.4" opacity=".55"/>
  </g>
  <text font-family="Libre Caslon Text, Georgia, serif" font-size="13.5" letter-spacing="1.6" fill="currentColor">
    <textPath href="#seal-ring" startOffset="0">Glassbox museum of AI ◆ the black box, opened ◆</textPath>
  </text>
  <g transform="translate(100 100)">
    <path d="M0-30 26-15v30L0 30-26 15v-30z" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M0 0 26-15M0 0-26-15M0 0v30" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" opacity=".6"/>
    <path d="M0 0-26-15 0-30 26-15z" fill="currentColor"/>
  </g>
</svg>`;

init().catch((err) => {
  console.error(err);
  main.replaceChildren(h('section', { class: 'wrap section' },
    h('h1', { class: 'headline' }, "The certificate didn't load."),
    h('p', { class: 'lede', style: { marginTop: '1rem' } }, 'Refresh the page to try again. Your progress is still saved in this browser.')));
});

// All 18 rooms, or the Curator Key, before the certificate is drawn.
async function init() {
  const museum = await getJSON('data/museum.json');
  const left = P.ALL_ROOMS.filter((id) => !P.isDone(id));
  if (left.length && !P.isCurator()) return waiting(museum, left);
  certificate(museum);
}

/* ---------- Not finished yet ---------- */

// Not finished yet: what is left, wing by wing, with a link into each room.
function waiting(museum, left) {
  main.replaceChildren(h('section', { class: 'wrap section cert-wait' },
    h('h1', { class: 'headline' }, 'Your certificate'),
    h('p', { class: 'lede' }, `Finish all 18 rooms to print it. ${left.length} left.`),
    h('div', { class: 'cert-wait__wings' }, museum.wings.map((w) => {
      const rooms = w.rooms.filter((r) => left.includes(r.id));
      return h('section', { class: 'cert-wait__wing', 'data-wing': w.n },
        h('h2', { class: 'cert-wait__name' }, `Wing ${w.numeral}: ${w.name}`),
        rooms.length
          ? h('ul', { class: 'cert-wait__rooms', role: 'list' }, rooms.map((r) => h('li', {},
            h('a', { href: `room.html?id=${r.id}` }, h('span', { class: 'cert-wait__id' }, r.id), h('span', {}, r.title)))))
          : h('p', { class: 'cert-wait__done' }, 'Every room finished.'));
    })),
    h('div', { class: 'btn-row' },
      h('a', { class: 'btn', href: 'passport.html' }, 'Back to my passport'),
      h('a', { class: 'btn btn--ghost', href: 'index.html' }, 'Walk into a wing'))));
}

/* ---------- The certificate ---------- */

/** FNV-1a over the progress that matters, shown as GB-XXXX-XXXX. Same progress, same ID. */
function certId(s) {
  const done = Object.keys(s.rooms).filter((k) => s.rooms[k].done).sort().join(',');
  const text = `${s.created || 0}|${done}|${[...s.latches].sort().join(',')}`;
  let a = 0x811c9dc5;
  let b = 0x01000193 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 0x01000193) >>> 0;
    b = Math.imul(b ^ text.charCodeAt(text.length - 1 - i), 0x01000193) >>> 0;
  }
  const part = (n) => n.toString(36).toUpperCase().padStart(7, '0').slice(-4);
  return `GB-${part(a)}-${part(b)}`;
}

// The name on the certificate, kept in this browser and nowhere else.
function readName() { try { return localStorage.getItem(NAME_KEY) || ''; } catch { return ''; } }
function saveName(v) { try { localStorage.setItem(NAME_KEY, v); } catch {} }

// The certificate itself, with its ID in the address so a saved link prints the same page.
function certificate(museum) {
  const s = P.state();
  const rank = P.rank();
  const id = certId(s);
  const done = P.ALL_ROOMS.filter(P.isDone).length;
  const latches = P.latches().length;
  const workshop = P.punches(5).length;   // the Workshop upstairs is a bonus: shown once begun
  const times = Object.values(s.rooms).map((r) => r.at).filter(Boolean);
  const when = dateFmt.format(new Date(times.length ? Math.max(...times) : Date.now()));

  const params = new URLSearchParams(location.search);
  if (params.get('id') !== id) {
    params.set('id', id);
    history.replaceState(null, '', `${location.pathname}?${params}`);
  }

  const nameOut = h('p', { class: 'cert__name' });
  const showName = (v) => {
    nameOut.textContent = v.trim() || 'Your name here';
    nameOut.toggleAttribute('data-empty', !v.trim());
  };
  const nameIn = h('input', { id: 'cert-name', class: 'input', type: 'text', maxlength: 60, autocomplete: 'name', value: readName(), placeholder: 'First and last name' });
  nameIn.addEventListener('input', () => { saveName(nameIn.value.trim()); showName(nameIn.value); });
  showName(nameIn.value);

  const seal = h('div', { class: 'cert__seal', html: SEAL_SVG }); // drawn in code; there is no seal render

  main.replaceChildren(h('section', { class: 'wrap cert-page' },
    h('div', { class: 'cert-tools' },
      h('div', {},
        h('h1', { class: 'headline' }, 'Your certificate'),
        h('p', { class: 'cert-tools__note' }, 'Print it or save it as a PDF.')),
      h('div', { class: 'cert-tools__form' },
        h('label', { class: 'field' }, h('span', {}, 'Name on the certificate'), nameIn),
        h('button', { class: 'btn', type: 'button', onclick: () => window.print() }, 'Print certificate'))),
    h('article', { class: 'cert', 'aria-label': 'Certificate of completion' },
      h('div', { class: 'cert__frame' },
        h('div', { class: 'cert__head' },
          h('div', { class: 'cert__ribbon', 'aria-hidden': 'true' }, h('span', { 'data-wing': 1 }), h('span', { 'data-wing': 2 }), h('span', { 'data-wing': 3 })),
          h('p', { class: 'cert__museum' }, 'Glassbox, a museum for opening the black box of AI'),
          h('h2', { class: 'cert__title' }, 'Certificate of completion')),
        h('div', { class: 'cert__mid' },
          h('p', { class: 'cert__lead' }, 'This certifies that'),
          nameOut,
          h('p', { class: 'cert__body' },
            `walked all three wings of the museum, finished ${done === 18 ? 'all eighteen' : `${done} of eighteen`} rooms, and earned the rank of `,
            h('strong', {}, rank.name), '.')),
        h('dl', { class: 'cert__facts' },
          fact('Rooms finished', `${done} of 18`),
          fact('Latches opened', `${latches} of 3`),
          workshop ? fact('Workshop rooms', `${workshop} of ${P.ROOM_IDS[5].length}`) : null,
          fact('Rank', rank.name),
          fact('Date', when)),
        h('div', { class: 'cert__foot' },
          h('div', { class: 'cert__sign' }, h('span', { class: 'cert__line' }), h('span', {}, 'The Curator, Glassbox')),
          seal,
          h('div', { class: 'cert__sign cert__sign--id' }, h('span', { class: 'cert__id' }, id), h('span', {}, 'Certificate ID'))))),
    capstones(museum)));
}

// The wing capstones the visitor saved, printed under the certificate.
function capstones(museum) {
  const done = museum.wings.map((w) => ({ w, text: capstoneText(w) })).filter((x) => x.text);
  return h('section', { class: 'cert-caps', 'aria-labelledby': 'cert-caps-title' },
    h('h2', { class: 'subhead', id: 'cert-caps-title' }, 'Capstone projects'),
    done.length
      ? done.map(({ w, text }) => h('div', { class: 'cert-caps__item', 'data-wing': w.n },
        h('h3', {}, `Wing ${w.numeral}: ${w.capstone.title}`), h('p', {}, text)))
      : h('p', {}, 'None saved yet. Each wing page has one at the bottom.'),
    museum.wings.filter((w) => !capstoneText(w)).length && done.length
      ? h('p', { class: 'small' }, 'More capstones are waiting at the bottom of each wing page.') : null);
}

const fact = (k, v) => h('div', {}, h('dt', {}, k), h('dd', {}, v));
