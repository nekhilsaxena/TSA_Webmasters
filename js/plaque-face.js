// draw the plaque once for color, again for depth and again for the shiny bits
import { ICONS, TIERS } from './achievements.js';

// keep the 2D and 3D plaques the same size
export const FACE_W = 1024, FACE_H = 680;
// use the page color if it's there
const css = (name, fallback) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

// pick the metal shades and engraving ink
export function palette(tier) {
  if (tier === 1) return { hi: css('--tier-bronze-lift', '#C98C55'), lo: css('--tier-bronze', '#9A6236'), ink: '#3A2210' };
  if (tier === 2) return { hi: css('--tier-silver-lift', '#E4E7EA'), lo: css('--tier-silver', '#A9AEB5'), ink: '#2F333A' };
  if (tier === 3) return { hi: css('--tier-gold-lift', '#EDD38A'), lo: css('--tier-gold', '#B8913A'), ink: '#4A3510' };
  if (tier === 4) return { hi: css('--tier-marble', '#F4F0E8'), lo: css('--tier-marble-vein', '#CFC6B6'), ink: css('--gold', '#C3A050') };
  return { hi: css('--tier-plaster', '#A79C8E'), lo: css('--tier-plaster-deep', '#7E7466'), ink: '#4A4036' };
}

/** same seed, same marble streaks */
export function veins(ctx, w, h, seed = 7, color = 'rgba(120, 104, 84, 0.22)') {
  let x = seed;
  const rnd = () => ((x = (x * 16807) % 2147483647) / 2147483647);
  ctx.save();
  ctx.strokeStyle = color;
  for (let i = 0; i < 9; i++) {
    ctx.lineWidth = 0.6 + rnd() * 2.2;
    ctx.beginPath();
    let px = rnd() * w, py = 0;
    ctx.moveTo(px, py);
    while (py < h) { px += (rnd() - 0.5) * 90; py += 30 + rnd() * 50; ctx.lineTo(px, py); }
    ctx.stroke();
  }
  ctx.restore();
}

// fit long names on two lines max
function wrap(ctx, text, maxW) {
  const words = String(text).split(' ');
  const lines = [''];
  for (const w of words) {
    const t = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${w}` : w;
    if (ctx.measureText(t).width > maxW && lines[lines.length - 1]) lines.push(w); else lines[lines.length - 1] = t;
  }
  return lines.slice(0, 2);
}

/** pick the finish, achievement status and tier to draw */
export function drawFace(canvas, st, name, tier, mode = 'color') {
  canvas.width = FACE_W; canvas.height = FACE_H;
  const ctx = canvas.getContext('2d');
  const W = FACE_W, H = FACE_H;
  const p = palette(tier);
  // the top tier gets gold set into marble
  const marble = tier === 4;
  // dark areas sink in, and the gold parts still need to shine
  const markColor = mode === 'bump' ? '#202020' : mode === 'metal' ? '#ffffff' : p.ink;

  // start with the base
  if (mode === 'bump') { ctx.fillStyle = '#9a9a9a'; ctx.fillRect(0, 0, W, H); }
  else if (mode === 'metal') { ctx.fillStyle = marble || tier === 0 ? '#000000' : '#ffffff'; ctx.fillRect(0, 0, W, H); }
  else {
    const g = ctx.createLinearGradient(0, 0, W * 0.4, H);
    g.addColorStop(0, p.hi); g.addColorStop(1, p.lo);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (marble || tier === 0) veins(ctx, W, H, marble ? 11 : 5, marble ? 'rgba(130, 112, 88, 0.28)' : 'rgba(60, 50, 40, 0.18)');
    else { // brush marks in the metal
      ctx.globalAlpha = 0.07;
      for (let y = 0; y < H; y += 3) { ctx.fillStyle = y % 6 ? '#ffffff' : '#000000'; ctx.fillRect(0, y, W, 1); }
      ctx.globalAlpha = 1;
    }
  }

  // two raised lines, or gold inlay on marble
  ctx.lineWidth = 6;
  ctx.strokeStyle = mode === 'bump' ? '#e6e6e6' : mode === 'metal' ? '#ffffff' : marble ? p.ink : 'rgba(255, 255, 255, 0.35)';
  ctx.strokeRect(26, 26, W - 52, H - 52);
  ctx.lineWidth = 2;
  ctx.strokeStyle = markColor;
  ctx.strokeRect(44, 44, W - 88, H - 88);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = markColor;
  ctx.strokeStyle = markColor;

  // frame the little icon
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(W / 2, 160, 74, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(W / 2, 160, 84, 0, Math.PI * 2); ctx.stroke();
  ctx.save();
  ctx.translate(W / 2 - 48, 112);
  ctx.scale(4, 4);
  ctx.lineWidth = 1.7; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  try { ctx.stroke(new Path2D(ICONS[st.hidden ? 'ask' : st.def.icon])); } catch {}
  ctx.restore();

  // title and underline
  const title = st.hidden ? '? ? ?' : st.def.title;
  let size = 64;
  ctx.font = `700 ${size}px Cinzel, Georgia, serif`;
  while (ctx.measureText(title).width > W - 180 && size > 36) { size -= 4; ctx.font = `700 ${size}px Cinzel, Georgia, serif`; }
  ctx.fillText(title, W / 2, 318);
  ctx.font = '28px "Libre Caslon Text", Georgia, serif';
  const line = st.hidden ? st.def.hint : st.def.what;
  wrap(ctx, line, W - 240).forEach((l, i) => ctx.fillText(l, W / 2, 372 + i * 36));

  // put a diamond in the divider
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(W / 2 - 150, 462); ctx.lineTo(W / 2 - 14, 462); ctx.moveTo(W / 2 + 14, 462); ctx.lineTo(W / 2 + 150, 462); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W / 2, 452); ctx.lineTo(W / 2 + 10, 462); ctx.lineTo(W / 2, 472); ctx.lineTo(W / 2 - 10, 462); ctx.closePath(); ctx.fill();

  // who earned it
  ctx.font = '600 22px "Libre Franklin", Arial, sans-serif';
  ctx.fillText(tier ? 'Awarded to' : 'Not yet earned', W / 2, 512);
  const who = name || (tier ? 'Your name here' : '');
  ctx.globalAlpha = name ? 1 : 0.45;
  size = 48;
  ctx.font = `700 ${size}px Cinzel, Georgia, serif`;
  while (ctx.measureText(who).width > W - 220 && size > 28) { size -= 4; ctx.font = `700 ${size}px Cinzel, Georgia, serif`; }
  ctx.fillText(who, W / 2, 568);
  ctx.globalAlpha = 1;

  // which tier and when
  ctx.font = '600 20px "Libre Franklin", Arial, sans-serif';
  const when = st.at ? new Date(st.at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : '';
  ctx.fillText(`${TIERS[tier]} plaque${when ? `, ${when}` : ''}`, W / 2, 616);
  return canvas;
}
