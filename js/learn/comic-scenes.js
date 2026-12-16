// Comic backgrounds for an 800 x 500 stage, drawn in code in three layers for depth:
// bg (the far wall, drifts most slowly), mid (furniture behind the cast), fg (things in front of the cast).
// drawScene(name, c, ids) returns { bg, mid, fg }; c is the token palette, ids holds the panel's gradient ids.
// The cast stands near x 200 and x 600 with heads around y 300, so the centre and the top stay readable.

export const W = 800;
export const H = 500;
const ink = (c, w = 3) => `stroke="${c.ink}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const wall = (c, fill, ids, y = 392) => `<rect x="-40" y="-20" width="${W + 80}" height="${y + 20}" fill="${fill}"/><rect x="-40" y="-20" width="${W + 80}" height="${y + 20}" fill="url(#${ids.vfade})"/>`;
/** A floor in perspective: boards converge on a point above the stage centre. */
function floor(c, ids, y, fill, lines = c['wood-dark']) {
  let d = '';
  for (let i = -6; i <= 14; i++) { const xb = i * 70 - 100; d += `M${400 + (xb - 400) * 0.42} ${y} L${xb} ${H + 20} `; }
  return `<rect x="-40" y="${y}" width="${W + 80}" height="${H - y + 40}" fill="${fill}"/>
    <path d="${d}" stroke="${lines}" stroke-width="2" opacity="0.35"/>
    <rect x="-40" y="${y}" width="${W + 80}" height="${H - y + 40}" fill="url(#${ids.floor})"/>
    <path d="M-40 ${y} H${W + 40}" ${ink(c, 3)}/>`;
}
const skyWindow = (c, ids, x, y, w, h, night = false) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${night ? c.night : `url(#${ids.sky})`}"/>
  ${night ? `<circle cx="${x + w * 0.7}" cy="${y + h * 0.28}" r="20" fill="${c.moon}"/><circle cx="${x + w * 0.7 + 9}" cy="${y + h * 0.28 - 6}" r="17" fill="${c.night}"/>
  <g fill="${c.moon}">${[[0.15, 0.2], [0.35, 0.6], [0.85, 0.75], [0.25, 0.85], [0.5, 0.15], [0.6, 0.5]].map(([a, b]) => `<circle cx="${x + w * a}" cy="${y + h * b}" r="2"/>`).join('')}</g>`
  : `<g fill="${c.cloud}"><ellipse cx="${x + w * 0.3}" cy="${y + h * 0.3}" rx="${w * 0.16}" ry="10"/><ellipse cx="${x + w * 0.4}" cy="${y + h * 0.26}" rx="${w * 0.12}" ry="13"/><ellipse cx="${x + w * 0.75}" cy="${y + h * 0.55}" rx="${w * 0.14}" ry="8"/></g>`}
  <path d="M${x + w / 2} ${y} V${y + h} M${x} ${y + h / 2} H${x + w}" stroke="${c.paper}" stroke-width="7"/>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" ${ink(c, 3)}/>
  <rect x="${x - 10}" y="${y + h}" width="${w + 20}" height="12" fill="${c.paper}" ${ink(c, 2.6)}/>`;
const plant = (c, x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">
  <g fill="${c.leaf}" ${ink(c, 2.6)}><path d="M0 0 C-50 -20 -60 -70 -40 -90 C-20 -60 -10 -30 0 0 Z"/><path d="M0 0 C40 -30 70 -60 56 -96 C30 -70 8 -40 0 0 Z"/><path d="M0 0 C-10 -50 0 -100 16 -120 C24 -80 14 -40 0 0 Z"/></g>
  <path d="M-30 -4 L30 -4 L22 50 L-22 50 Z" fill="${c.rug}" ${ink(c, 3)}/></g>`;
const books = (c, x, y, n = 3) => Array.from({ length: n }, (_, i) => {
  const cols = [c.wing, c['maya-2'], c.teacher, c.leo, c.rug];
  return `<rect x="${x + (i % 2) * 8 - 4 * i}" y="${y - i * 18}" width="${110 - i * 10}" height="18" rx="2" fill="${cols[i % cols.length]}" ${ink(c, 2.6)}/>
    <path d="M${x + (i % 2) * 8 - 4 * i + 8} ${y - i * 18 + 9} h${80 - i * 10}" stroke="${c.paper}" stroke-width="2" opacity="0.5"/>`;
}).join('');

const SCENES = {
  classroom(c, ids) {
    const net = [[200, 110], [200, 170], [280, 95], [280, 140], [280, 185], [360, 140]];
    const links = [[0, 2], [0, 3], [0, 4], [1, 2], [1, 3], [1, 4], [2, 5], [3, 5], [4, 5]].map(([a, b]) => `M${net[a].join(' ')} L${net[b].join(' ')}`).join(' ');
    return {
      bg: `${wall(c, c['wall-class'], ids)}
        <rect x="104" y="48" width="416" height="232" rx="4" fill="${c.wood}" ${ink(c)}/>
        <rect x="118" y="62" width="388" height="204" fill="${c.board}" ${ink(c, 2.4)}/>
        <g fill="none" stroke="${c.paper}" stroke-width="3" stroke-linecap="round" opacity="0.55"><path d="${links}"/>
          ${net.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="11"/>`).join('')}
          <path d="M400 100 h70 M400 124 h46 M400 148 h60 M406 214 v-30 h14 v30 M428 214 v-50 h14 v50 M450 214 v-20 h14 v20 M398 214 h76"/></g>
        <rect x="120" y="270" width="384" height="10" fill="${c['wood-dark']}" ${ink(c, 2.4)}/>
        <rect x="150" y="264" width="22" height="6" fill="${c.paper}"/><rect x="186" y="265" width="16" height="5" fill="${c.caption}"/>
        ${skyWindow(c, ids, 586, 56, 160, 196)}
        <circle cx="54" cy="92" r="30" fill="${c.paper}" ${ink(c)}/><path d="M54 92 V72 M54 92 L68 100" ${ink(c, 3)}/>
        <path d="M-40 380 H${W + 40}" stroke="${c['wood-dark']}" stroke-width="14"/>`,
      mid: `${floor(c, ids, 392, c.floor)}
        <rect x="318" y="318" width="164" height="16" fill="${c.wood}" ${ink(c)}/>
        <path d="M330 334 V392 M470 334 V392" ${ink(c, 6)}/>
        <rect x="336" y="300" width="44" height="18" fill="${c.wing}" ${ink(c, 2.4)}/>
        <circle cx="446" cy="304" r="13" fill="${c.mouth}" ${ink(c, 2.4)}/><path d="M446 291 q4 -8 10 -8" fill="none" ${ink(c, 2.4)}/>`,
      fg: `<g><rect x="-30" y="452" width="200" height="70" fill="${c.wood}" ${ink(c)}/><rect x="-30" y="452" width="200" height="70" fill="url(#${ids.vfade})"/>
        <path d="M40 452 l14 -44 h26 l14 44 Z" fill="${c.steel}" ${ink(c, 2.6)}/><path d="M58 408 l-10 -30 M68 408 l4 -34 M76 408 l14 -26" ${ink(c, 4)}/></g>
        <g>${books(c, 690, 482, 3)}</g>`,
    };
  },

  bedroom(c, ids) {
    const bulbs = Array.from({ length: 11 }, (_, i) => [30 + i * 74, 34 + Math.sin(i * 1.3) * 10 + (i % 2) * 10]);
    return {
      bg: `${wall(c, c['wall-bed'], ids, 396)}
        <path d="M-10 30 ${bulbs.map(([x, y]) => `Q${x - 37} ${y + 18} ${x} ${y}`).join(' ')}" fill="none" stroke="${c.ink}" stroke-width="2"/>
        <g fill="${c.lamp}" ${ink(c, 1.6)}>${bulbs.map(([x, y]) => `<circle cx="${x}" cy="${y + 7}" r="6"/>`).join('')}</g>
        ${skyWindow(c, ids, 520, 74, 200, 190, true)}
        <path d="M506 66 C522 140 516 230 500 286 L536 286 C544 220 540 140 534 66 Z M734 66 C718 140 724 230 740 286 L704 286 C696 220 700 140 706 66 Z" fill="${c.wing}" ${ink(c, 2.6)}/>
        <path d="M494 64 H746" ${ink(c, 5)}/>
        <rect x="70" y="86" width="120" height="150" fill="${c.paper}" ${ink(c)}/>
        <path d="M82 222 L118 150 L142 186 L156 168 L178 222 Z" fill="${c.wing}" opacity="0.85"/><circle cx="160" cy="118" r="12" fill="${c.caption}"/>`,
      mid: `${floor(c, ids, 396, c.floor)}
        <ellipse cx="400" cy="450" rx="250" ry="40" fill="${c.rug}" opacity="0.75" ${ink(c, 2.6)}/>
        <rect x="-30" y="250" width="220" height="150" rx="16" fill="${c.wood}" ${ink(c)}/>
        <rect x="-30" y="330" width="290" height="90" rx="12" fill="${c.leo}" ${ink(c)}/>
        <rect x="-30" y="330" width="290" height="90" rx="12" fill="url(#${ids.vfade})"/>
        <rect x="10" y="300" width="110" height="40" rx="18" fill="${c.paper}" ${ink(c)}/>
        <rect x="560" y="330" width="260" height="14" fill="${c['wood-dark']}" ${ink(c)}/>
        <path d="M590 344 V400 M800 344 V400" ${ink(c, 6)}/>
        <path d="M612 330 L620 270 L704 270 L712 330 Z" fill="${c.screen}" ${ink(c, 2.6)}/>
        <path d="M630 286 h56 M628 300 h38 M626 314 h48" stroke="${c.glow}" stroke-width="3" stroke-linecap="round" opacity="0.8"/>`,
      fg: `<rect x="-40" y="-20" width="${W + 80}" height="${H + 40}" fill="url(#${ids.glow})" style="mix-blend-mode:soft-light"/>
        ${plant(c, 740, 470, 0.9)}`,
    };
  },

  library(c, ids) {
    const colors = [c.wing, c.maya, c['maya-2'], c.teacher, c.leo, c.shirt, c.parent, c['hair-2']];
    let seed = 7;
    const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    const row = (y, hgt, x0, x1) => {
      let out = '';
      for (let x = x0; x < x1 - 14;) {
        const w = 12 + Math.round(rnd() * 10);
        const bh = hgt - 8 - Math.round(rnd() * 20);
        out += `<rect x="${x}" y="${y + hgt - bh}" width="${w}" height="${bh}" fill="${colors[Math.floor(rnd() * colors.length)]}" ${ink(c, 2)}/>`;
        if (rnd() > 0.55) out += `<path d="M${x + 3} ${y + hgt - bh + 9} h${w - 6}" stroke="${c.caption}" stroke-width="2"/>`;
        x += w + (rnd() > 0.88 ? 14 : 1);
      }
      return out;
    };
    const shelf = (x0, x1) => `<rect x="${x0}" y="20" width="${x1 - x0}" height="372" fill="${c['wood-dark']}" ${ink(c)}/>
      ${[30, 120, 210, 300].map((y) => row(y, 84, x0 + 8, x1)).join('')}
      ${[114, 204, 294, 384].map((y) => `<rect x="${x0 - 4}" y="${y}" width="${x1 - x0 + 8}" height="10" fill="${c.wood}" ${ink(c, 2.4)}/>`).join('')}`;
    return {
      bg: `${wall(c, c['wall-lib'], ids)}
        ${shelf(-30, 290)}${shelf(510, 830)}
        <path d="M318 300 V120 A82 82 0 0 1 482 120 V300 Z" fill="url(#${ids.sky})" ${ink(c)}/>
        <path d="M400 40 V300 M318 170 H482" stroke="${c.paper}" stroke-width="7"/>
        <path d="M318 300 V120 A82 82 0 0 1 482 120 V300 Z" fill="none" ${ink(c)}/>
        <rect x="308" y="298" width="184" height="12" fill="${c.paper}" ${ink(c, 2.6)}/>`,
      mid: `${floor(c, ids, 392, c.floor)}
        <rect x="250" y="346" width="300" height="16" fill="${c.wood}" ${ink(c)}/><path d="M270 362 V400 M530 362 V400" ${ink(c, 7)}/>
        <path d="M466 346 V300 M446 300 L486 300 L476 278 L456 278 Z" fill="${c['maya-2']}" ${ink(c, 2.6)}/>
        <ellipse cx="466" cy="302" rx="22" ry="5" fill="${c.lamp}" opacity="0.9"/>
        <path d="M310 346 Q340 330 370 342 Q400 330 430 346 Z" fill="${c.paper}" ${ink(c, 2.4)}/>`,
      fg: `<g>${books(c, -10, 484, 4)}</g>`,
    };
  },

  lab(c, ids) {
    let tiles = '';
    for (let x = 0; x <= W; x += 40) tiles += `M${x} 0 V330 `;
    for (let y = 0; y <= 330; y += 40) tiles += `M0 ${y} H${W} `;
    const nodes = [[350, 104], [350, 154], [400, 90], [400, 130], [400, 170], [450, 130]];
    return {
      bg: `${wall(c, c['wall-lab'], ids, 330)}<path d="${tiles}" stroke="${c.paper}" stroke-width="2.4" opacity="0.7"/>
        <g ${ink(c, 2)}>${Array.from({ length: 12 }, (_, i) => `<rect x="${40 + (i % 4) * 34}" y="${60 + Math.floor(i / 4) * 34}" width="30" height="30" fill="${i === 5 ? c.wing : i === 10 ? c.caption : c.paper}"/>`).join('')}</g>
        <rect x="306" y="56" width="188" height="148" rx="8" fill="${c.phone}" ${ink(c)}/><rect x="318" y="68" width="164" height="124" rx="4" fill="${c.screen}"/>
        <g stroke="${c.glow}" stroke-width="2" opacity="0.7">${[[0, 2], [0, 3], [1, 3], [1, 4], [2, 5], [3, 5], [4, 5], [0, 4], [1, 2]].map(([a, b]) => `<path d="M${nodes[a].join(' ')} L${nodes[b].join(' ')}"/>`).join('')}</g>
        <g fill="${c.glow}">${nodes.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7"/>`).join('')}</g>
        <rect x="590" y="150" width="180" height="10" fill="${c.wood}" ${ink(c, 2.4)}/>
        <path d="M606 150 v-34 h18 v34 Z M640 150 v-50 h16 v50 Z M676 150 L682 118 h14 L702 150 Z M720 150 v-26 a12 12 0 0 1 24 0 v26 Z" fill="${c.glass}" ${ink(c, 2.4)}/>
        <path d="M641 150 v-20 h14 v20 Z" fill="${c.wing}" opacity="0.8"/><path d="M679 150 l3 -12 h14 l3 12 Z" fill="${c['maya-2']}" opacity="0.7"/>`,
      mid: `<rect x="-40" y="330" width="${W + 80}" height="${H}" fill="${c.paper}" ${ink(c)}/>
        <rect x="-40" y="314" width="${W + 80}" height="20" fill="${c.steel}" ${ink(c)}/>
        <path d="M130 334 V520 M400 334 V520 M670 334 V520" ${ink(c, 2.6)}/>
        <rect x="-40" y="330" width="${W + 80}" height="${H}" fill="url(#${ids.floor})"/>
        <path d="M384 314 L392 272 V246 H408 V272 L416 314 Z" fill="${c.glass}" ${ink(c, 2.6)}/><path d="M388 298 H412 L416 314 H384 Z" fill="${c.wing}"/>`,
      fg: `<g><path d="M690 500 L706 420 V380 H742 V420 L758 500 Z" fill="${c.glass}" ${ink(c)}/><path d="M697 466 H751 L758 500 H690 Z" fill="${c.glow}" opacity="0.85"/>
        <g fill="${c.glow}"><circle cx="724" cy="364" r="6"/><circle cx="734" cy="344" r="4"/><circle cx="720" cy="328" r="3"/></g></g>`,
    };
  },

  courtroom(c, ids) {
    const column = (x) => `<rect x="${x}" y="40" width="56" height="360" fill="${c.tile}" ${ink(c)}/>
      <path d="M${x + 14} 54 V388 M${x + 28} 54 V388 M${x + 42} 54 V388" stroke="${c['wall-court']}" stroke-width="3"/>
      <rect x="${x - 10}" y="20" width="76" height="24" fill="${c.tile}" ${ink(c)}/><rect x="${x - 10}" y="392" width="76" height="16" fill="${c.tile}" ${ink(c)}/>`;
    return {
      bg: `${wall(c, c['wall-court'], ids)}${[120, 260, 400, 540, 680].map((x) => `<rect x="${x - 50}" y="80" width="100" height="160" fill="none" stroke="${c['wood-dark']}" stroke-width="3" opacity="0.5"/>`).join('')}
        <circle cx="400" cy="120" r="46" fill="${c.caption}" ${ink(c)}/><circle cx="400" cy="120" r="30" fill="${c.wing}" ${ink(c, 2.4)}/>
        <path d="M400 104 V136 M386 112 H414" stroke="${c.caption}" stroke-width="3.4"/>${column(20)}${column(724)}`,
      mid: `${floor(c, ids, 400, c.wood)}<rect x="250" y="200" width="300" height="140" fill="${c['wood-dark']}" ${ink(c)}/>
        <rect x="236" y="190" width="328" height="16" fill="${c.wood}" ${ink(c)}/><path d="M300 220 V330 M400 220 V330 M500 220 V330" stroke="${c.wood}" stroke-width="3" opacity="0.6"/>`,
      fg: `<path d="M-40 430 H840" ${ink(c, 6)}/><g>${[60, 140, 660, 740].map((x) => `<rect x="${x}" y="430" width="12" height="90" fill="${c.wood}" ${ink(c, 2.4)}/>`).join('')}</g>
        <rect x="-40" y="420" width="${W + 80}" height="16" fill="${c.wood}" ${ink(c)}/>`,
    };
  },

  // The stage is a phone screen: chat rows behind the cast, a message bar, the bezel in front.
  phone(c, ids) {
    const row = (x, y, w, fill, op) => `<rect x="${x}" y="${y}" width="${w}" height="40" rx="20" fill="${fill}" opacity="${op}"/>`;
    return {
      bg: `<rect x="-40" y="-20" width="${W + 80}" height="${H + 40}" fill="${c['wall-lab']}"/><rect x="-40" y="-20" width="${W + 80}" height="${H + 40}" fill="url(#${ids.vfade})"/>
        <rect x="0" y="0" width="${W}" height="64" fill="${c.paper}" opacity="0.7"/><circle cx="60" cy="34" r="16" fill="${c.wing}"/><rect x="88" y="26" width="120" height="14" rx="7" fill="${c.steel}" opacity="0.5"/>
        ${row(40, 96, 230, c.paper, 0.85)}${row(W - 40 - 250, 150, 250, c.wing, 0.3)}${row(40, 204, 180, c.paper, 0.85)}${row(W - 40 - 200, 258, 200, c.wing, 0.3)}`,
      mid: '',
      fg: `<rect x="60" y="440" width="${W - 120}" height="40" rx="20" fill="${c.paper}" stroke="${c.steel}" stroke-width="2.4"/><circle cx="${W - 84}" cy="460" r="14" fill="${c.wing}"/>
        <path d="M-40 -40 H${W + 40} V${H + 40} H-40 Z M24 18 Q24 8 34 8 H${W - 34} Q${W - 24} 8 ${W - 24} 18 V${H - 18} Q${W - 24} ${H - 8} ${W - 34} ${H - 8} H34 Q24 ${H - 8} 24 ${H - 18} Z" fill="${c.phone}" fill-rule="evenodd"/>
        <rect x="${W / 2 - 60}" y="8" width="120" height="22" rx="11" fill="${c.phone}"/>`,
    };
  },

  kitchen(c, ids) {
    let tiles = '';
    for (let x = 0; x <= W; x += 36) tiles += `M${x} 170 V320 `;
    for (let y = 170; y <= 320; y += 30) tiles += `M0 ${y} H${W} `;
    return {
      bg: `${wall(c, c['wall-kitchen'], ids, 330)}<rect x="-40" y="170" width="${W + 80}" height="150" fill="${c.tile}"/><path d="${tiles}" stroke="${c['wall-kitchen']}" stroke-width="2.4"/>
        <rect x="-40" y="-20" width="${W + 80}" height="160" fill="${c.wood}" ${ink(c)}/><path d="M100 -20 V140 M240 -20 V140 M560 -20 V140 M700 -20 V140" ${ink(c, 2.6)}/>
        <g fill="${c.gilt}" ${ink(c, 2)}><circle cx="86" cy="112" r="5"/><circle cx="114" cy="112" r="5"/><circle cx="686" cy="112" r="5"/><circle cx="714" cy="112" r="5"/></g>
        ${skyWindow(c, ids, 300, 22, 200, 120)}`,
      mid: `<rect x="-40" y="318" width="${W + 80}" height="16" fill="${c.shirt}" ${ink(c)}/><rect x="-40" y="334" width="${W + 80}" height="${H}" fill="${c['wood-dark']}" ${ink(c)}/>
        <rect x="-40" y="334" width="${W + 80}" height="${H}" fill="url(#${ids.floor})"/><path d="M130 334 V520 M400 334 V520 M670 334 V520" ${ink(c, 2.6)}/>
        <path d="M362 318 C358 282 368 270 400 270 C432 270 442 282 438 318 Z" fill="${c.wing}" ${ink(c)}/><path d="M438 286 C456 284 458 302 444 310" fill="none" ${ink(c, 4)}/>
        <path d="M366 288 L348 276" ${ink(c, 5)}/><rect x="388" y="260" width="24" height="10" rx="3" fill="${c['wood-dark']}" ${ink(c, 2)}/>`,
      fg: `<path d="M-10 500 C-10 450 150 450 150 500 Z" fill="${c.paper}" ${ink(c)}/>
        <g ${ink(c, 2.4)}><circle cx="30" cy="462" r="20" fill="${c.mouth}"/><circle cx="70" cy="456" r="20" fill="${c.caption}"/><circle cx="108" cy="464" r="18" fill="${c.leaf}"/></g>
        <path d="M700 500 V444 H760 V500 Z" fill="${c.leo}" ${ink(c)}/><path d="M760 456 C786 456 786 486 760 486" fill="none" ${ink(c, 4)}/>`,
    };
  },

  museum(c, ids) {
    const column = (x) => `<rect x="${x}" y="40" width="60" height="352" fill="${c.marble}" ${ink(c)}/>
      <path d="M${x + 15} 52 V380 M${x + 30} 52 V380 M${x + 45} 52 V380" stroke="${c['wall-lib']}" stroke-width="3"/>
      <rect x="${x - 10}" y="20" width="80" height="24" fill="${c.marble}" ${ink(c)}/><rect x="${x - 10}" y="386" width="80" height="16" fill="${c.marble}" ${ink(c)}/>`;
    let checks = '';
    for (let x = -40; x < W + 40; x += 60) for (let y = 400; y < H; y += 34) if (((x + 40) / 60 + Math.round((y - 400) / 34)) % 2 === 0) checks += `<rect x="${x}" y="${y}" width="60" height="34" fill="${c['wall-court']}" opacity="0.7"/>`;
    return {
      bg: `${wall(c, c['wall-lib'], ids, 400)}<path d="M-40 54 H${W + 40} M-40 62 H${W + 40}" stroke="${c.gilt}" stroke-width="3"/>
        <rect x="290" y="92" width="220" height="160" fill="${c.gilt}" ${ink(c)}/><rect x="306" y="108" width="188" height="128" fill="${c.wing}" ${ink(c, 2.4)}/>
        <path d="M306 236 L370 170 L410 206 L440 180 L494 236 Z" fill="${c.ink}" opacity="0.35"/><circle cx="456" cy="140" r="14" fill="${c.caption}" opacity="0.85"/>
        ${column(40)}${column(700)}`,
      mid: `${floor(c, ids, 400, c.tile, c['wall-court'])}${checks}<rect x="366" y="300" width="68" height="100" fill="${c.marble}" ${ink(c)}/>
        <rect x="356" y="290" width="88" height="14" fill="${c.marble}" ${ink(c)}/><path d="M382 290 C370 262 378 240 400 238 C422 240 430 262 418 290 Z" fill="${c.wing}" ${ink(c, 2.6)}/>`,
      fg: `<path d="M120 448 Q400 500 680 448" fill="none" stroke="${c.rug}" stroke-width="8" stroke-linecap="round"/>
        ${[120, 680].map((x) => `<rect x="${x - 6}" y="436" width="12" height="80" fill="${c.gilt}" ${ink(c, 2.4)}/><circle cx="${x}" cy="434" r="10" fill="${c.gilt}" ${ink(c, 2.4)}/>`).join('')}`,
    };
  },
};

export function drawScene(name, c, ids) {
  return (SCENES[name] || SCENES.museum)(c, ids);
}
