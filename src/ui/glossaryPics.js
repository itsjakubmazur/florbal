// Obrázky do slovníčku: malé kreslené SVG (viewBox 240 × 160). Barvy jen přes CSS proměnné.
// Pohled shora: tablet nahoře, hráč dole, vlevo = vlevo pro hráče. Forhend žlutý kruh, bekhend modrý čtverec.
import { createTrickView } from './TrickView.js';

const W = 240; const H = 160;
const font = 'font-family:var(--font);font-weight:600';
const wrap = (inner, label) => `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}" style="width:100%;height:100%;display:block">
  <rect width="${W}" height="${H}" rx="18" fill="var(--floor)"/>${inner}</svg>`;
const txt = (x, y, t, anchor = 'middle', size = 13, fill = 'var(--text-2)') => `<text x="${x}" y="${y}" text-anchor="${anchor}" style="${font}" font-size="${size}" fill="${fill}">${t}</text>`;
const ball = (x, y, r = 9) => `<g transform="translate(${x} ${y})"><circle r="${r}" fill="var(--ball)" stroke="var(--ball-edge)" stroke-width="2"/><circle r="1.8" fill="var(--ball-hole)"/><circle cx="-4" cy="-3.5" r="1.6" fill="var(--ball-hole)"/><circle cx="4" cy="-3.5" r="1.6" fill="var(--ball-hole)"/></g>`;
const fBadge = (x, y) => `<circle cx="${x}" cy="${y}" r="11" fill="var(--fh)"/>${txt(x, y + 4.5, 'F', 'middle', 13, 'var(--fh-ink)')}`;
const bBadge = (x, y) => `<rect x="${x - 10}" y="${y - 10}" width="20" height="20" rx="4" fill="var(--bh)"/>${txt(x, y + 4.5, 'B', 'middle', 13, 'var(--bh-ink)')}`;
const shoes = (cx, cy) => `<ellipse cx="${cx - 13}" cy="${cy}" rx="6" ry="13" fill="var(--text-2)"/><ellipse cx="${cx + 13}" cy="${cy}" rx="6" ry="13" fill="var(--text-2)"/>`;
const body = (cx, cy) => `<ellipse cx="${cx}" cy="${cy}" rx="24" ry="13" fill="var(--player)" opacity=".9"/><circle cx="${cx}" cy="${cy - 1}" r="9" fill="var(--text-2)"/>`;
const arrowDefs = (id) => `<defs><marker id="${id}" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="var(--text)"/></marker></defs>`;
const arrow = (d, id) => `<path d="${d}" fill="none" stroke="var(--text)" stroke-width="3.5" stroke-linecap="round" marker-end="url(#${id})"/>`;
const cone = (x, y, col) => `<circle cx="${x}" cy="${y}" r="11" fill="var(--cone-${col})" stroke="var(--cone-edge)" stroke-width="2"/>`;
const uid = () => `a${Math.random().toString(36).slice(2, 7)}`;

/** Čepel shora jako oblouk: konkávní (forhend) strana míří k −s. */
const bladeTop = (x, y, s, face = 'fh') => {
  const d = `M${x} ${y - 16} Q${x + s * 12} ${y} ${x} ${y + 16}`;
  return `<path d="${d}" fill="none" stroke="var(--${face})" stroke-width="7" stroke-linecap="round"/>`;
};

const PICS = {
  sides: (s) => {
    const fx = s > 0 ? 180 : 60; const bx = s > 0 ? 60 : 180;
    return wrap(`<rect x="${s > 0 ? 120 : 8}" y="8" width="112" height="144" rx="12" fill="var(--fh)" opacity=".13"/>
      <rect x="${s > 0 ? 8 : 120}" y="8" width="112" height="144" rx="12" fill="var(--bh)" opacity=".13"/>
      ${shoes(120, 88)}${body(120, 112)}
      <line x1="${120 + s * 18}" y1="110" x2="${120 + s * 52}" y2="66" stroke="var(--stick)" stroke-width="5" stroke-linecap="round"/>
      ${bladeTop(120 + s * 56, 58, s)}${ball(120 + s * 44, 58)}
      ${fBadge(fx, 30)}${txt(fx, 140, 'forhend')}${bBadge(bx, 30)}${txt(bx, 140, 'bekhend')}`, 'Forhendová a bekhendová strana');
  },
  blade: () => wrap(`<line x1="44" y1="18" x2="92" y2="104" stroke="var(--stick)" stroke-width="7" stroke-linecap="round"/>
      <path d="M92 104 Q100 122 128 124 Q168 126 196 112" fill="none" stroke="var(--fh)" stroke-width="12" stroke-linecap="round"/>
      <path d="M95 112 Q104 132 130 134 Q170 136 198 121" fill="none" stroke="var(--bh)" stroke-width="5" stroke-linecap="round"/>
      ${ball(146, 110, 10)}
      ${txt(200, 98, 'špička', 'middle')}${txt(70, 136, 'pata', 'middle')}${txt(146, 84, 'kapsa', 'middle')}
      <line x1="146" y1="88" x2="146" y2="98" stroke="var(--text-2)" stroke-width="2"/>
      ${txt(14, 150, 'žlutá = forhend, modrá = bekhend', 'start', 12)}`, 'Čepel: špička, pata, kapsa'),
  hands: () => wrap(`<line x1="120" y1="14" x2="120" y2="138" stroke="var(--stick)" stroke-width="7" stroke-linecap="round"/>
      <path d="M120 138 Q122 150 146 150" fill="none" stroke="var(--fh)" stroke-width="9" stroke-linecap="round"/>
      <rect x="108" y="16" width="24" height="22" rx="9" fill="var(--text-2)"/><rect x="108" y="72" width="24" height="22" rx="9" fill="var(--text-2)"/>
      ${txt(142, 32, 'horní ruka', 'start', 14, 'var(--text)')}${txt(142, 50, 'úplně na konci', 'start', 12)}
      ${txt(142, 88, 'spodní ruka', 'start', 14, 'var(--text)')}${txt(142, 106, 'níž, smí klouzat', 'start', 12)}`, 'Horní a spodní ruka'),
  stance: () => wrap(`<circle cx="104" cy="28" r="12" fill="var(--text-2)"/>
      <path d="M104 40 L96 84" stroke="var(--jersey)" stroke-width="16" stroke-linecap="round"/>
      <path d="M96 84 L116 108 L104 138 M96 84 L84 110 L80 138" fill="none" stroke="var(--player)" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M100 52 L132 76 M100 52 L124 92" stroke="var(--player)" stroke-width="7" stroke-linecap="round"/>
      <line x1="128" y1="70" x2="170" y2="140" stroke="var(--stick)" stroke-width="5" stroke-linecap="round"/>
      <path d="M170 140 Q178 146 196 143" fill="none" stroke="var(--fh)" stroke-width="7" stroke-linecap="round"/>
      <line x1="10" y1="144" x2="230" y2="144" stroke="var(--mantinel)" stroke-opacity=".35" stroke-width="2"/>
      ${txt(20, 64, 'kolena', 'start')}${txt(20, 80, 'pokrčená', 'start')}${txt(150, 36, 'hlava nahoře', 'start')}`, 'Florbalový postoj z boku'),
  drag: (s) => {
    const id = uid();
    return wrap(`${arrowDefs(id)}${shoes(120, 110)}${body(120, 136)}
      ${ball(120 + s * 62, 70)}${bladeTop(120 + s * 74, 70, s)}
      ${arrow(`M${120 + s * 48} 62 Q120 44 ${120 - s * 48} 62`, id)}
      ${ball(120 - s * 62, 70)}${bladeTop(120 - s * 74, 70, s, 'bh')}
      ${fBadge(120 + s * 92, 120)}${bBadge(120 - s * 92, 120)}`, 'Přetažení z forhendu na bekhend');
  },
  flip: (s) => {
    const id = uid();
    return wrap(`${arrowDefs(id)}${ball(120, 92, 11)}
      ${bladeTop(120 + s * 22, 92, s)}
      <path d="M${120 - s * 22} 76 Q${120 - s * 34} 92 ${120 - s * 22} 108" fill="none" stroke="var(--bh)" stroke-width="7" stroke-linecap="round" stroke-dasharray="4 6"/>
      ${arrow(`M${120 + s * 26} 70 Q120 34 ${120 - s * 24} 66`, id)}
      ${txt(120, 146, 'čepel přeskočí nad míčkem')}`, 'Čepel přes míček');
  },
  hook: (s) => {
    const id = uid();
    return wrap(`${arrowDefs(id)}${shoes(120, 112)}${body(120, 138)}
      <circle cx="${120 + s * 82}" cy="60" r="9" fill="none" stroke="var(--text-2)" stroke-width="2" stroke-dasharray="3 4"/>
      ${arrow(`M${120 + s * 20} 64 L${120 + s * 64} 60`, id)}
      ${ball(120 + s * 82, 60)}${bladeTop(120 + s * 96, 60, s, 'fh')}
      ${arrow(`M${120 + s * 74} 76 Q${120 + s * 40} 92 ${120 + s * 6} 76`, id)}
      ${txt(120 + s * 42, 48, '1. ven', 'middle')}${txt(120 + s * 62, 104, "2. zpátky", "middle")}`, 'Háček');
  },
  home: () => wrap(`<rect x="88" y="52" width="64" height="64" rx="12" fill="none" stroke="var(--text-2)" stroke-width="4" stroke-dasharray="11 8"/>
      ${body(120, 86)}${cone(60, 34, 'red')}${cone(180, 34, 'blue')}
      ${txt(120, 140, 'domeček')}`, 'Domeček'),
  eight: () => wrap(`${cone(76, 80, 'red')}${cone(164, 80, 'blue')}
      <path d="M120 80 C 100 40, 40 40, 40 80 C 40 120, 100 120, 120 80 C 140 40, 200 40, 200 80 C 200 120, 140 120, 120 80" fill="none" stroke="var(--text)" stroke-opacity=".7" stroke-width="3.5" stroke-dasharray="7 7"/>
      ${ball(120, 80)}`, 'Osmička kolem dvou kuželů'),
  slalom: () => wrap(`${cone(40, 80, 'red')}${cone(93, 80, 'blue')}${cone(146, 80, 'yellow')}${cone(199, 80, 'green')}
      <path d="M14 104 C 30 104, 30 56, 66 56 S 93 104, 120 104 S 146 56, 172 56 S 199 104, 226 104" fill="none" stroke="var(--text)" stroke-opacity=".7" stroke-width="3.5" stroke-dasharray="7 7"/>
      ${ball(66, 56)}`, 'Slalom mezi kužely'),
};

const TRICK_POSES = {
  pickup: { anim: [{ at: 'front', blade: 'fh', roll: -90 }, { at: 'front', blade: 'fh', roll: -20 }, { at: 'front', blade: 'fh', h: 0.12, roll: 90, air: true }], animate: true },
  onblade: { anim: [{ at: 'front', blade: 'fh', h: 0.1, roll: 90, air: true }], animate: false },
  zorro: { anim: [{ at: 'fh', blade: 'fh', h: 0.1, roll: 60, air: true }, { at: 'front', blade: 'fh', h: 0.2, roll: -60, air: true }, { at: 'bh', blade: 'bh', h: 0.1, roll: -240, air: true }, { at: 'front', blade: 'bh', h: 0.2, roll: -120, air: true }, { at: 'fh', blade: 'fh', h: 0.1, roll: 60, air: true }], animate: true },
};

/** Vrátí { el, destroy } s obrázkem pojmu. */
export function glossaryPic(id, grip = 'right') {
  const s = grip === 'left' ? -1 : 1;
  if (TRICK_POSES[id]) {
    const p = TRICK_POSES[id];
    const v = createTrickView({ grip, animation: p.anim, legend: false, segMs: 800 });
    if (!p.animate) v.pose(0);
    return { el: v.el, destroy: v.destroy };
  }
  const box = document.createElement('div');
  box.style.cssText = 'width:100%;height:100%';
  box.innerHTML = (PICS[id] || PICS.home)(s);
  return { el: box, destroy() {} };
}
