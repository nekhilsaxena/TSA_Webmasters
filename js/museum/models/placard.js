// The angled label on the front of each plinth: room id block, title and hook.
import { C, FONT, textTexture, wrap } from './kit.js';

export function placardTexture(room, n) {
  return textTexture(512, 144, (g, w, h) => {
    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, w, h);
    g.fillStyle = C.wing[n]; g.fillRect(0, 0, 112, h);
    g.fillStyle = '#FFFFFF'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `900 ${room.id.length > 3 ? 36 : 42}px ${FONT}`; g.fillText(room.id, 56, h / 2 + 2);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = C.ink; g.font = `800 34px ${FONT}`;
    g.fillText(room.title, 134, 52);
    g.fillStyle = '#4A4A46'; g.font = `400 22px ${FONT}`;
    wrap(g, room.hook || '', w - 134 - 20).slice(0, 2).forEach((l, i) => g.fillText(l, 134, 90 + i * 28));
  });
}
