// Comic backgrounds, drawn in code. Kept flat and a little muted so the inked cast reads first.
// drawScene(name, c, W, H) returns SVG markup; c is the token palette from comic.js (c.wing is the wing color).

const ink = (c, w = 2) => `stroke="${c.ink}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const floor = (c, y, W, H, fill) => `<rect x="-2" y="${y}" width="${W + 4}" height="${H - y + 2}" fill="${fill}" ${ink(c)}/>`;

const SCENES = {
  classroom(c, W, H) {
    return `<rect width="${W}" height="${H}" fill="${c['wall-class']}"/>
      <rect x="28" y="24" width="244" height="116" fill="${c.wood}" ${ink(c)}/>
      <rect x="36" y="32" width="228" height="100" fill="${c.board}" ${ink(c, 1.5)}/>
      <g fill="none" stroke="${c.paper}" stroke-width="2.4" stroke-linecap="round" opacity="0.5">
        <path d="M52 58 h58 M52 72 h40 M52 86 h50"/>
        <path d="M200 120 v-26 h12 v26 M216 120 v-40 h12 v40 M232 120 v-16 h12 v16"/>
        <path d="M128 102 q10 -18 20 0 t20 0"/>
      </g>
      <rect x="40" y="140" width="220" height="6" fill="${c['wood-dark']}" ${ink(c, 1.5)}/>
      <rect x="54" y="137" width="14" height="3" fill="${c.paper}"/>
      ${floor(c, 246, W, H, c.floor)}
      <rect x="114" y="214" width="72" height="9" fill="${c.wood}" ${ink(c)}/>
      <path d="M121 223 v24 M179 223 v24" ${ink(c, 3)}/>
      <rect x="131" y="203" width="30" height="11" fill="${c.wing}" ${ink(c, 1.6)}/>
      <path d="M134 208 h24" stroke="${c.paper}" stroke-width="1.4"/>`;
  },

  bedroom(c, W, H) {
    return `<rect width="${W}" height="${H}" fill="${c['wall-bed']}"/>
      <rect x="186" y="22" width="92" height="104" fill="${c.night}" ${ink(c)}/>
      <circle cx="250" cy="54" r="12" fill="${c.moon}"/>
      <circle cx="256" cy="50" r="10" fill="${c.night}"/>
      <g fill="${c.moon}"><circle cx="208" cy="44" r="1.6"/><circle cx="222" cy="92" r="1.4"/><circle cx="262" cy="104" r="1.6"/><circle cx="214" cy="70" r="1"/></g>
      <path d="M232 22 v104 M186 74 h92" stroke="${c.paper}" stroke-width="4"/>
      <rect x="186" y="22" width="92" height="104" fill="none" ${ink(c)}/>
      <path d="M180 16 C190 50 186 100 178 132 L196 132 C200 96 198 46 196 16 Z" fill="${c.wing}" ${ink(c, 1.6)}/>
      <path d="M284 16 C274 50 278 100 286 132 L268 132 C264 96 266 46 268 16 Z" fill="${c.wing}" ${ink(c, 1.6)}/>
      <path d="M176 16 H288" ${ink(c, 3)}/>
      <rect x="26" y="34" width="54" height="68" fill="${c.paper}" ${ink(c, 1.6)}/>
      <path d="M32 94 L48 66 L58 80 L64 72 L74 94 Z" fill="${c.wing}" opacity="0.8"/>
      <circle cx="66" cy="48" r="5" fill="${c.caption}"/>
      ${floor(c, 254, W, H, c.floor)}
      <rect x="-6" y="168" width="112" height="90" rx="10" fill="${c.wood}" ${ink(c)}/>
      <rect x="-6" y="214" width="124" height="60" rx="6" fill="${c.leo}" ${ink(c)}/>
      <path d="M8 228 h96 M8 244 h96" stroke="${c.paper}" stroke-width="2" opacity="0.4"/>
      <rect x="196" y="232" width="110" height="9" fill="${c['wood-dark']}" ${ink(c)}/>
      <path d="M220 230 L226 200 L266 200 L262 230 Z" fill="${c.screen}" ${ink(c, 1.6)}/>
      <path d="M230 207 h26 M229 214 h18 M228 221 h22" stroke="${c.glow}" stroke-width="2" stroke-linecap="round" opacity="0.8"/>
      <path d="M212 232 L274 232" ${ink(c, 3)}/>`;
  },

  library(c, W, H) {
    const colors = [c.wing, c.maya, c['maya-2'], c.teacher, c.leo, c.shirt, c.parent, c['hair-2']];
    let seed = 7;
    const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    const row = (y, hgt) => {
      let out = '';
      for (let x = 6; x < W - 8;) {
        const w = 9 + Math.round(rnd() * 8);
        const bh = hgt - 6 - Math.round(rnd() * 14);
        const col = colors[Math.floor(rnd() * colors.length)];
        out += `<rect x="${x}" y="${y + hgt - bh}" width="${w}" height="${bh}" fill="${col}" ${ink(c, 1.3)}/>`;
        if (rnd() > 0.6) out += `<path d="M${x + 2} ${y + hgt - bh + 6} h${w - 4}" stroke="${c.caption}" stroke-width="1.4"/>`;
        x += w + (rnd() > 0.85 ? 8 : 1);
      }
      return out;
    };
    return `<rect width="${W}" height="${H}" fill="${c['wall-lib']}"/>
      <rect x="-2" y="14" width="${W + 4}" height="240" fill="${c['wood-dark']}" ${ink(c)}/>
      <g opacity="0.92">${row(22, 64)}${row(96, 64)}${row(170, 64)}</g>
      ${[86, 160, 234].map((y) => `<rect x="-2" y="${y}" width="${W + 4}" height="8" fill="${c.wood}" ${ink(c, 1.6)}/>`).join('')}
      ${floor(c, 254, W, H, c.floor)}
      <path d="M0 254 h${W}" ${ink(c, 2)}/>`;
  },

  lab(c, W, H) {
    let tiles = '';
    for (let x = 0; x <= W; x += 30) tiles += `M${x} 0 v214 `;
    for (let y = 0; y <= 214; y += 30) tiles += `M0 ${y} h${W} `;
    return `<rect width="${W}" height="${H}" fill="${c['wall-lab']}"/>
      <path d="${tiles}" stroke="${c.paper}" stroke-width="2" opacity="0.7"/>
      <g ${ink(c, 1.4)}>${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${24 + (i % 3) * 16}" y="${30 + Math.floor(i / 3) * 16}" width="14" height="14" fill="${i === 4 ? c.wing : c.paper}"/>`).join('')}</g>
      <rect x="196" y="112" width="92" height="7" fill="${c.wood}" ${ink(c, 1.6)}/>
      <path d="M206 112 v-22 h12 v22 Z M226 112 v-30 h10 v30 Z M246 112 L250 92 h8 L262 112 Z" fill="${c.glass}" ${ink(c, 1.5)}/>
      <path d="M227 112 v-12 h8 v12 Z" fill="${c.wing}" opacity="0.8"/>
      <rect x="-2" y="222" width="${W + 4}" height="12" fill="${c.steel}" ${ink(c)}/>
      <rect x="-2" y="234" width="${W + 4}" height="70" fill="${c.paper}" ${ink(c)}/>
      <path d="M100 234 v70 M200 234 v70" ${ink(c, 1.5)}/>
      <path d="M138 222 L145 196 L145 178 L155 178 L155 196 L162 222 Z" fill="${c.glass}" ${ink(c, 1.8)}/>
      <path d="M141 212 L159 212 L162 222 L138 222 Z" fill="${c.wing}"/>
      <path d="M138 222 L145 196 L145 178 L155 178 L155 196 L162 222 Z" fill="none" ${ink(c, 1.8)}/>
      <g fill="${c.glow}" opacity="0.9"><circle cx="150" cy="168" r="3"/><circle cx="156" cy="158" r="2.2"/><circle cx="147" cy="150" r="1.6"/></g>`;
  },

  courtroom(c, W, H) {
    const column = (x) => `<rect x="${x}" y="30" width="34" height="230" fill="${c.tile}" ${ink(c)}/>
      <path d="M${x + 9} 40 v210 M${x + 17} 40 v210 M${x + 25} 40 v210" stroke="${c['wall-court']}" stroke-width="2"/>
      <rect x="${x - 6}" y="16" width="46" height="16" fill="${c.tile}" ${ink(c)}/>
      <rect x="${x - 6}" y="256" width="46" height="12" fill="${c.tile}" ${ink(c)}/>`;
    return `<rect width="${W}" height="${H}" fill="${c['wall-court']}"/>
      <rect x="-2" y="150" width="${W + 4}" height="160" fill="${c.wood}" ${ink(c)}/>
      <path d="M60 162 v140 M120 162 v140 M180 162 v140 M240 162 v140" stroke="${c['wood-dark']}" stroke-width="2"/>
      <rect x="128" y="74" width="44" height="52" rx="10" fill="${c.wing}" ${ink(c)}/>
      <rect x="84" y="112" width="132" height="78" fill="${c['wood-dark']}" ${ink(c)}/>
      <rect x="78" y="106" width="144" height="10" fill="${c.wood}" ${ink(c)}/>
      <circle cx="150" cy="152" r="17" fill="${c.caption}" ${ink(c)}/>
      <circle cx="150" cy="152" r="10" fill="${c.wing}" ${ink(c, 1.4)}/>
      <path d="M150 145 v14 M144 148 h12" stroke="${c.caption}" stroke-width="1.8"/>
      ${column(8)}${column(258)}`;
  },

  // The whole panel is the screen: a dark bezel and notch, faint chat rows, a message bar behind the cast.
  phone(c, W, H) {
    const row = (x, y, w, fill, op) => `<rect x="${x}" y="${y}" width="${w}" height="24" rx="12" fill="${fill}" opacity="${op}"/>`;
    return `<rect width="${W}" height="${H}" fill="${c.phone}"/>
      <rect x="10" y="10" width="${W - 20}" height="${H - 20}" rx="22" fill="${c['wall-lab']}"/>
      <g fill="${c.paper}" opacity="0.45">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<circle cx="${30 + i * 40}" cy="${60 + (i % 3) * 52}" r="2"/>`).join('')}</g>
      ${row(24, 100, 104, c.paper, 0.7)}${row(W - 24 - 112, 132, 112, c.wing, 0.2)}${row(24, 164, 84, c.paper, 0.7)}
      <rect x="22" y="${H - 46}" width="${W - 44}" height="26" rx="13" fill="${c.paper}" stroke="${c.steel}" stroke-width="1.5"/>
      <circle cx="${W - 36}" cy="${H - 33}" r="8" fill="${c.wing}"/>
      <rect x="${W / 2 - 32}" y="8" width="64" height="16" rx="8" fill="${c.phone}"/>`;
  },

  kitchen(c, W, H) {
    let tiles = '';
    for (let x = 0; x <= W; x += 24) tiles += `M${x} 82 v134 `;
    for (let y = 82; y <= 216; y += 24) tiles += `M0 ${y} h${W} `;
    return `<rect width="${W}" height="${H}" fill="${c['wall-kitchen']}"/>
      <rect x="0" y="82" width="${W}" height="134" fill="${c.tile}"/>
      <path d="${tiles}" stroke="${c['wall-kitchen']}" stroke-width="2"/>
      <rect x="-2" y="-2" width="${W + 4}" height="76" fill="${c.wood}" ${ink(c)}/>
      <path d="M75 0 v72 M150 0 v72 M225 0 v72" ${ink(c, 1.6)}/>
      <g fill="${c.caption}" ${ink(c, 1.2)}><circle cx="66" cy="54" r="3"/><circle cx="84" cy="54" r="3"/><circle cx="216" cy="54" r="3"/><circle cx="234" cy="54" r="3"/></g>
      <rect x="-2" y="216" width="${W + 4}" height="10" fill="${c.shirt}" ${ink(c)}/>
      <rect x="-2" y="226" width="${W + 4}" height="80" fill="${c['wood-dark']}" ${ink(c)}/>
      <path d="M100 226 v80 M200 226 v80" ${ink(c, 1.5)}/>
      <path d="M128 216 C126 194 132 186 150 186 C168 186 174 194 172 216 Z" fill="${c.wing}" ${ink(c, 1.8)}/>
      <path d="M172 196 C182 194 184 204 176 210" fill="none" ${ink(c, 2.4)}/>
      <path d="M130 196 L120 188" ${ink(c, 3)}/>
      <rect x="142" y="180" width="16" height="6" rx="2" fill="${c['wood-dark']}" ${ink(c, 1.4)}/>`;
  },

  museum(c, W, H) {
    const column = (x) => `<rect x="${x}" y="26" width="38" height="226" fill="${c.tile}" ${ink(c)}/>
      <path d="M${x + 10} 36 v206 M${x + 19} 36 v206 M${x + 28} 36 v206" stroke="${c['wall-lib']}" stroke-width="2"/>
      <rect x="${x - 7}" y="12" width="52" height="16" fill="${c.tile}" ${ink(c)}/>
      <rect x="${x - 7}" y="248" width="52" height="12" fill="${c.tile}" ${ink(c)}/>`;
    let checks = '';
    for (let x = 0; x < W; x += 30) for (let y = 256; y < H; y += 22) if (((x / 30) + Math.round((y - 256) / 22)) % 2 === 0) checks += `<rect x="${x}" y="${y}" width="30" height="22" fill="${c['wall-court']}"/>`;
    return `<rect width="${W}" height="${H}" fill="${c['wall-lib']}"/>
      <path d="M0 44 h${W} M0 49 h${W}" stroke="${c.caption}" stroke-width="2"/>
      <rect x="110" y="62" width="80" height="58" fill="${c.caption}" ${ink(c)}/>
      <rect x="118" y="70" width="64" height="42" fill="${c.wing}" ${ink(c, 1.4)}/>
      ${floor(c, 256, W, H, c.tile)}${checks}<path d="M0 256 h${W}" ${ink(c)}/>
      <rect x="122" y="176" width="56" height="80" fill="${c.tile}" ${ink(c)}/>
      <rect x="114" y="168" width="72" height="10" fill="${c.tile}" ${ink(c)}/>
      <path d="M138 168 C130 150 136 136 150 134 C164 136 170 150 162 168 Z" fill="${c.wing}" ${ink(c, 1.8)}/>
      <path d="M142 134 h16 v-6 h-16 Z" fill="${c.wing}" ${ink(c, 1.6)}/>
      <path d="M137 150 h26" stroke="${c.caption}" stroke-width="2"/>
      ${column(6)}${column(256)}`;
  },
};

export function drawScene(name, c, W, H) {
  return (SCENES[name] || SCENES.museum)(c, W, H);
}
