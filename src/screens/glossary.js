// Slovníček: kartičky pojmů s obrázkem. Otevře se z domovské obrazovky, z triku i z pauzy tréninku (termOverlay).
import { h, btn, icon, header, escapeHtml } from '../ui/dom.js';
import { overlay } from '../ui/m4kit.js';
import { glossaryPic } from '../ui/glossaryPics.js';
import { getProfile } from '../domain/profiles.js';
import { allTerms, termText } from '../domain/glossary.js';

function termCard(t, grip, { onTrick, exceptTrick } = {}) {
  const c = h('div', 'card m4-term');
  c.dataset.test = `term-${t.id}`;
  const pic = h('div', 'm4-term-pic');
  const p = glossaryPic(t.pic, grip);
  pic.append(p.el);
  const body = h('div', 'm4-col');
  body.style.gap = 'var(--sp-2)';
  body.append(h('b', 'm4-section-title', escapeHtml(t.term)), h('div', 'm4-term-text', escapeHtml(termText(t, grip))));
  // na stránce triku Zorro nevede tlačítko „Nauč se Zorro“ zase na tentýž trik (QA N15)
  if (t.trick && onTrick && t.trick !== exceptTrick) body.append(btn(`${icon('star')}Nauč se ${escapeHtml(t.term)}`, 'btn', () => onTrick(t.trick), { test: `term-trick-${t.id}` }));
  c.append(pic, body);
  c.destroy = p.destroy;
  return c;
}

export function glossaryScreen({ profileId }, { go, back }) {
  const el = h('section', 'screen top m4');
  el.dataset.test = 'glossary';
  // animované obrázky (Nabrání, Zorro) běží na requestAnimationFrame: po odchodu z obrazovky je zastavit (QA N13)
  const cards = [];
  const watch = setInterval(() => { if (!el.isConnected) { clearInterval(watch); cards.forEach((c) => c.destroy()); } }, 500);
  (async () => {
    const p = profileId ? await getProfile(profileId) : null;
    const grip = (p && p.grip) || 'right';
    el.append(header('Co znamenají slova z cviků', 'Slovníček', () => back()));
    const grid = h('div', 'm4-terms');
    for (const t of allTerms()) { const c = termCard(t, grip, { onTrick: p ? (id) => go('trick', { profileId: p.id, trickId: id }) : null }); cards.push(c); grid.append(c); }
    el.append(grid);
  })();
  return el;
}

/** Vyskakovací kartička pojmu (z triku nebo z pauzy). */
export function termOverlay(t, grip, { onTrick, exceptTrick } = {}) {
  let card;
  const o = overlay([], { test: 'term-overlay', onClose: () => card && card.destroy() });
  card = termCard(t, grip, { onTrick: onTrick ? (id) => { o.close(); onTrick(id); } : null, exceptTrick });
  o.el.append(card, btn(`${icon('check')}Rozumím`, 'btn-primary btn-big', () => o.close(), { auto: true, test: 'term-ok' }));
  return o;
}

/** Řádek „Co to znamená?“ s tlačítky pojmů nalezených v textu. */
export function termChips(terms, grip, opts = {}) {
  const row = h('div', 'm4-row m4-term-chips');
  row.dataset.test = 'term-chips';
  if (!terms.length) return row;
  row.append(h('span', 'label', 'Co to znamená?'));
  for (const t of terms) row.append(btn(`${icon('info')}${escapeHtml(t.term.split(':')[0])}`, 'btn btn-chip', () => termOverlay(t, grip, opts), { test: `chip-${t.id}` }));
  return row;
}
