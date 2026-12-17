// direct links reuse the 3D room panel as a full page
import { openRoom } from './panel.js';

const params = new URLSearchParams(location.search);
const id = params.get('id') || 'I.4';
const main = document.getElementById('main');
main.replaceChildren();
openRoom(id, { mode: 'page', mount: main, solved: params.has('solved') }); // let Settings replay the solution in 2D
