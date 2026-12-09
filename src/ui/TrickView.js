// TrickView – nákres triku zezadu (jako bys stál za sebou): postava, hůl, čepel, míček a čára kolen.
// Pohled shora (StationView) neumí ukázat výšku míčku ani to, jak se čepel otáčí kolem míčku (míček na čepeli,
// točená zmrzlina, Zorro, žonglování). Vlevo na obrazovce = vlevo pro hráče, stejně jako ve StationView.
//
// Klíčový snímek (krok animace z tricks.json):
//   at     'fh' | 'bh' | 'front' | 'back' | 'between' | číslo kuželu (cíl, kreslí se jako krabice)
//   blade  'fh' | 'bh'  strana čepele, která se dotýká míčku (barva --fh / --bh)
//   h      výška míčku nad zemí v metrech (0 = na zemi, 0,42 ≈ kolena)
//   roll   kde je čepel kolem míčku ve stupních: 0 = na forhendové straně míčku, 90 = pod míčkem (míček leží na čepeli),
//          180 = na bekhendové straně, −90 = nad míčkem. Hodnoty se neořezávají: 60 → −60 → −240 znamená,
//          že čepel oběhne míček přes vršek (Zorro). Bez roll: na zemi 0 (fh) / 180 (bh), ve vzduchu 60 / 120.
//   ballOnly  míček vyskočí, čepel zůstane (žonglování, nakopnutí); oneHand  hůl drží jen horní ruka
// Barvy jen přes CSS proměnné (tokens.js).

const S = 100; // 1 m = 100 jednotek
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (parent) parent.appendChild(e);
  return e;
};
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const lerp = (a, b, t) => a + (b - a) * t;
const rad = (d) => (d * Math.PI) / 180;

export const KNEE_H = 0.42;
const BALL_R = 0.05;
const BLADE_R = 0.09;
const LAT = { fh: 0.5, bh: -0.5, front: 0, back: 0.3, between: 0 };
const TARGET_X = 0.78;

/** Normalizuje klíčový snímek na čísla (x = strana z pohledu praváka, kladné = forhend). */
export function trickFrames(anim = []) {
  let bladeH = 0;
  return anim.map((k) => {
    const face = k.blade === 'bh' ? 'bh' : 'fh';
    const h = k.h != null ? k.h : k.air ? 0.12 : 0;
    const roll = k.roll != null ? k.roll : h > 0 ? (face === 'fh' ? 60 : 120) : face === 'fh' ? 0 : 180;
    if (!k.ballOnly) bladeH = h;
    const target = typeof k.at === 'number' || /^\d$/.test(String(k.at));
    return { x: target ? TARGET_X : (LAT[k.at] ?? 0), h, bladeH, roll, face, oneHand: !!k.oneHand, target, ballOnly: !!k.ballOnly, kick: !!k.kick };
  });
}

/** Je krok vhodný pro pohled zezadu? (míček ve vzduchu nebo čepel kolem míčku) */
export const isAirStep = (anim = []) => anim.some((k) => k.air || (k.h || 0) > 0 || k.roll != null);

/**
 * @param {object} o
 * @param {'left'|'right'} [o.grip]
 * @param {object[]} [o.animation] klíčové snímky (viz výše)
 * @param {boolean} [o.legend=true] legenda forhend/bekhend a popisek „pohled zezadu“
 */
export function createTrickView({ grip = 'right', animation = [], legend = true, segMs = 650, holdMs = 700 } = {}) {
  const s = grip === 'left' ? -1 : 1;
  const frames = trickFrames(animation);
  // s legendou je pruh podlahy vyšší, ať čepel pod míčkem (roll 90) nepřekrývá popisky forhend/bekhend (QA N16)
  const minX = -1.05; const maxX = 1.05; const minY = -1.36; const maxY = legend ? 0.3 : 0.16;
  const svg = el('svg', { viewBox: `${minX * S} ${minY * S} ${(maxX - minX) * S} ${(maxY - minY) * S}`, preserveAspectRatio: 'xMidYMid meet', role: 'img', 'aria-label': 'Nákres triku zezadu' });
  svg.style.cssText = 'width:100%;height:100%;display:block';
  svg.dataset.test = 'trick-view';
  const font = 'font-family:var(--font);font-weight:600';

  // podlaha a čára kolen
  el('rect', { x: minX * S, y: minY * S, width: (maxX - minX) * S, height: (maxY - minY) * S, fill: 'var(--floor)' }, svg);
  el('rect', { x: minX * S, y: 0, width: (maxX - minX) * S, height: maxY * S, fill: 'var(--bg-2)', opacity: 0.55 }, svg);
  el('line', { x1: minX * S, x2: maxX * S, y1: 0, y2: 0, stroke: 'var(--mantinel)', 'stroke-opacity': 0.35, 'stroke-width': 2 }, svg);
  const kneeY = -KNEE_H * S;
  el('line', { x1: (minX + 0.06) * S, x2: (maxX - 0.06) * S, y1: kneeY, y2: kneeY, stroke: 'var(--text-2)', 'stroke-opacity': 0.55, 'stroke-width': 2.5, 'stroke-dasharray': '7 7' }, svg);
  const kt = el('text', { x: (minX + 0.08) * S, y: kneeY - 7, 'text-anchor': 'start', style: font, 'font-size': 11, fill: 'var(--text-2)' }, svg);
  kt.textContent = 'výška kolen';

  // postava zezadu (dres, nohy, boty, hlava)
  const body = el('g', {}, svg);
  const leg = (dx) => el('path', { d: `M${dx * 0.09 * S} ${-0.62 * S} L${dx * 0.17 * S} ${-0.37 * S} L${dx * 0.2 * S} ${-0.05 * S}`, fill: 'none', stroke: 'var(--player)', 'stroke-width': 15, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, body);
  leg(-1); leg(1);
  for (const dx of [-1, 1]) el('ellipse', { cx: dx * 0.215 * S, cy: -0.025 * S, rx: 0.075 * S, ry: 0.03 * S, fill: 'var(--text-2)' }, body);
  el('rect', { x: -0.11 * S, y: -0.7 * S, width: 0.22 * S, height: 0.14 * S, rx: 6, fill: 'var(--player)' }, body); // trenky
  el('rect', { x: -0.16 * S, y: -1.06 * S, width: 0.32 * S, height: 0.42 * S, rx: 12, fill: 'var(--jersey)', stroke: 'var(--jersey-trim)', 'stroke-width': 3 }, body);
  el('circle', { cx: 0, cy: -1.16 * S, r: 0.085 * S, fill: 'var(--text-2)' }, body);

  // cíl (krabice) pro kroky s číslem kuželu
  if (frames.some((f) => f.target)) {
    const bx = s * TARGET_X * S;
    el('rect', { x: bx - 0.12 * S, y: -0.16 * S, width: 0.24 * S, height: 0.16 * S, rx: 4, fill: 'none', stroke: 'var(--text-2)', 'stroke-width': 3 }, svg);
  }

  // stopa míčku (tečkovaně), ať je vidět celá dráha naráz
  if (frames.length > 1) {
    const pts = frames.map((f) => [s * f.x * S, -(BALL_R + f.h) * S]);
    let d = `M${pts[0][0]} ${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1]; const [x1, y1] = pts[i];
      const lift = Math.abs(x1 - x0) > 20 ? -12 : 0; // přenos do strany jde lehce obloukem
      d += ` Q${(x0 + x1) / 2} ${Math.min(y0, y1) + lift} ${x1} ${y1}`;
    }
    el('path', { d, fill: 'none', stroke: 'var(--text)', 'stroke-opacity': 0.35, 'stroke-width': 3, 'stroke-dasharray': '2 8', 'stroke-linecap': 'round' }, svg);
  }

  // ruce, hůl, čepel, míček (přes postavu, ať je hůl vidět celá)
  const arms = el('g', { fill: 'none', stroke: 'var(--player)', 'stroke-width': 11, 'stroke-linecap': 'round', opacity: 0.95 }, svg);
  const armTop = el('path', {}, arms); const armBot = el('path', {}, arms);
  const shaft = el('line', { stroke: 'var(--stick)', 'stroke-width': 7, 'stroke-linecap': 'round' }, svg);
  const handTop = el('circle', { r: 9, fill: 'var(--text-2)' }, svg);
  const handBot = el('circle', { r: 9, fill: 'var(--text-2)' }, svg);
  const shadow = el('ellipse', { rx: 0.05 * S, ry: 0.014 * S, fill: 'var(--bg)', opacity: 0 }, svg);
  const bladeBack = el('path', { fill: 'none', 'stroke-width': 14, 'stroke-linecap': 'round' }, svg);
  const bladeFace = el('path', { fill: 'none', 'stroke-width': 7, 'stroke-linecap': 'round' }, svg);
  const ball = el('g', {}, svg);
  el('circle', { r: BALL_R * S, fill: 'var(--ball)', stroke: 'var(--ball-edge)', 'stroke-width': 2.5 }, ball);
  for (const [hx, hy] of [[0, 0], [-1.7, -1.4], [1.7, -1.4], [0, 2]]) el('circle', { cx: hx * 0.012 * S, cy: hy * 0.012 * S, r: 2, fill: 'var(--ball-hole)' }, ball);

  // lupa: čepel a míček zblízka, ať je vidět, jak se čepel otáčí kolem míčku
  const LX = 0.7 * S; const LY = -1.0 * S; const LR = 0.31 * S; const LB = 0.1 * S; const LBL = 0.19 * S;
  const loupe = el('g', {}, svg);
  el('circle', { cx: LX, cy: LY, r: LR, fill: 'var(--bg-2)', stroke: 'var(--text-2)', 'stroke-opacity': 0.6, 'stroke-width': 3 }, loupe);
  const lt = el('text', { x: LX, y: LY + LR + 15, 'text-anchor': 'middle', style: font, 'font-size': 11, fill: 'var(--text-2)' }, loupe);
  lt.textContent = 'čepel zblízka';
  const lBlade = el('path', { fill: 'none', 'stroke-width': 10, 'stroke-linecap': 'round' }, loupe);
  const lEdge = el('path', { fill: 'none', 'stroke-width': 4, 'stroke-linecap': 'round' }, loupe);
  const lBall = el('g', {}, loupe);
  el('circle', { cx: LX, cy: LY, r: LB, fill: 'var(--ball)', stroke: 'var(--ball-edge)', 'stroke-width': 3 }, lBall);
  for (const [hx, hy] of [[0, 0], [-0.35, -0.3], [0.35, -0.3], [0, 0.42]]) el('circle', { cx: LX + hx * LB, cy: LY + hy * LB, r: 3.2, fill: 'var(--ball-hole)' }, lBall);
  const arcAt = (cx, cy, r, a, span, sweep) => { const p0 = { x: cx + s * Math.cos(a - span) * r, y: cy + Math.sin(a - span) * r }; const p1 = { x: cx + s * Math.cos(a + span) * r, y: cy + Math.sin(a + span) * r }; return { d: `M${p0.x} ${p0.y} A${r} ${r} 0 0 ${sweep} ${p1.x} ${p1.y}`, p0, p1 }; };

  if (legend) {
    const lg = el('g', { transform: `translate(${(minX + 0.08) * S} ${(maxY - 0.055) * S})`, style: font, 'font-size': 12 }, svg);
    el('circle', { cx: 6, cy: -4, r: 6, fill: 'var(--fh)' }, lg);
    el('text', { x: 17, y: 0, fill: 'var(--text-2)' }, lg).textContent = 'forhend';
    el('rect', { x: 80, y: -10, width: 12, height: 12, rx: 2, fill: 'var(--bh)' }, lg);
    el('text', { x: 98, y: 0, fill: 'var(--text-2)' }, lg).textContent = 'bekhend';
    const cap = el('text', { x: (minX + 0.08) * S, y: (minY + 0.1) * S, style: font, 'font-size': 12, fill: 'var(--text-2)' }, svg);
    cap.textContent = 'Pohled zezadu';
  }

  function draw(f) {
    const bx = s * f.x * S; const by = -(BALL_R + f.h) * S;
    ball.setAttribute('transform', `translate(${bx} ${by})`);
    shadow.setAttribute('cx', bx); shadow.setAttribute('cy', 0);
    shadow.setAttribute('opacity', f.h > 0.02 ? 0.5 : 0);
    // čepel: oblouk kolem středu míčku (při ballOnly kolem místa, kde míček ležel na čepeli)
    const cy = -(BALL_R + f.bladeH) * S;
    const a = rad(f.roll); const span = rad(48);
    const dir = (ang) => ({ x: bx + s * Math.cos(ang) * BLADE_R * S, y: cy + Math.sin(ang) * BLADE_R * S });
    const p0 = dir(a - span); const p1 = dir(a + span);
    const sweep = s > 0 ? 1 : 0;
    const d = `M${p0.x} ${p0.y} A${BLADE_R * S} ${BLADE_R * S} 0 0 ${sweep} ${p1.x} ${p1.y}`;
    const faceCol = f.face === 'fh' ? 'var(--fh)' : 'var(--bh)';
    const backCol = f.face === 'fh' ? 'var(--bh)' : 'var(--fh)';
    bladeBack.setAttribute('d', d); bladeBack.setAttribute('stroke', faceCol);
    // tenký proužek druhé strany čepele zvenku, ať je vidět, že má čepel dvě strany
    const R2 = (BLADE_R + 0.012) * S;
    const q = (ang) => ({ x: bx + s * Math.cos(ang) * R2, y: cy + Math.sin(ang) * R2 });
    const q0 = q(a - span * 0.92); const q1 = q(a + span * 0.92);
    bladeFace.setAttribute('d', `M${q0.x} ${q0.y} A${R2} ${R2} 0 0 ${sweep} ${q1.x} ${q1.y}`); bladeFace.setAttribute('stroke', backCol);
    // lupa: stejné natočení čepele, míček uprostřed; při ballOnly míček v lupě nadskočí
    const jump = Math.max(0, f.h - f.bladeH) * 0.9 * S;
    lBall.setAttribute('transform', `translate(0 ${-Math.min(jump, LR - LB - 6)})`);
    lBlade.setAttribute('d', arcAt(LX, LY, LBL, a, span, sweep).d); lBlade.setAttribute('stroke', faceCol);
    lEdge.setAttribute('d', arcAt(LX, LY, LBL + 7, a, span * 0.92, sweep).d); lEdge.setAttribute('stroke', backCol);
    // hůl jde z vyššího konce čepele (pata) k horní ruce u břicha
    const heel = p0.y < p1.y ? p0 : p1;
    const top = { x: -s * 0.04 * S, y: -0.74 * S };
    shaft.setAttribute('x1', top.x); shaft.setAttribute('y1', top.y); shaft.setAttribute('x2', heel.x); shaft.setAttribute('y2', heel.y);
    handTop.setAttribute('cx', top.x); handTop.setAttribute('cy', top.y);
    const bot = { x: lerp(top.x, heel.x, 0.38), y: lerp(top.y, heel.y, 0.38) };
    handBot.setAttribute('cx', bot.x); handBot.setAttribute('cy', bot.y);
    const shL = { x: -0.13 * S, y: -1.0 * S }; const shR = { x: 0.13 * S, y: -1.0 * S };
    const shTop = s > 0 ? shL : shR; const shBot = s > 0 ? shR : shL;
    armTop.setAttribute('d', `M${shTop.x} ${shTop.y} Q${shTop.x} ${(shTop.y + top.y) / 2} ${top.x} ${top.y}`);
    if (f.oneHand) {
      handBot.style.display = 'none';
      armBot.setAttribute('d', `M${shBot.x} ${shBot.y} L${shBot.x + s * 0.3 * S} ${shBot.y + 0.08 * S}`); // volná ruka do strany jako křídlo
    } else {
      handBot.style.display = '';
      armBot.setAttribute('d', `M${shBot.x} ${shBot.y} Q${(shBot.x + bot.x) / 2 + s * 10} ${(shBot.y + bot.y) / 2} ${bot.x} ${bot.y}`);
    }
  }

  let raf = 0; let alive = true;
  const at = (i) => frames[((i % frames.length) + frames.length) % frames.length];
  function mix(a, b, t) {
    return { x: lerp(a.x, b.x, t), h: lerp(a.h, b.h, t), bladeH: lerp(a.bladeH, b.bladeH, t), roll: lerp(a.roll, b.roll, t), face: t < 0.5 ? a.face : b.face, oneHand: a.oneHand || b.oneHand };
  }
  if (frames.length) draw(frames[0]);
  if (frames.length > 1) {
    // jedna smyčka = přechody mezi snímky, pak chvilka stání na posledním a skok na začátek
    const loopMs = (frames.length - 1) * segMs + holdMs;
    const t0 = performance.now();
    const tick = (now) => {
      if (!alive) return;
      const t = (now - t0) % loopMs;
      const i = Math.floor(t / segMs);
      if (i >= frames.length - 1) draw(at(frames.length - 1));
      else draw(mix(at(i), at(i + 1), ease((t - i * segMs) / segMs)));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }
  return {
    el: svg,
    /** Statická póza (slovníček, testy): snímek i bez animace. */
    pose(i) { cancelAnimationFrame(raf); alive = false; if (frames.length) draw(at(i)); },
    destroy() { alive = false; cancelAnimationFrame(raf); },
  };
}
