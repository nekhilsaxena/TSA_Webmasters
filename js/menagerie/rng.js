// Seeded random numbers for the Menagerie: the same seed always gives the same creature, arena and request.

export function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSeed(...parts) { // FNV-1a over the parts' text, then a final mix
  let h = 2166136261;
  for (const p of parts) {
    const s = String(p) + '|';
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  }
  h ^= h >>> 16; h = Math.imul(h, 0x85EBCA6B); h ^= h >>> 13;
  return h >>> 0;
}

export function gauss(rand) { // a normal sample from two uniforms (Box-Muller)
  return Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(6.283185307 * rand());
}

export function pick(rand, list) { return list[Math.floor(rand() * list.length)]; }
