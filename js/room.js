// Room page: the same glass panel as the 3D museum, shown full page for direct links and the no-3D path.
import { openRoom } from './panel.js';

const id = new URLSearchParams(location.search).get('id') || 'I.4';
const main = document.getElementById('main');
main.replaceChildren();
openRoom(id, { mode: 'page', mount: main });
