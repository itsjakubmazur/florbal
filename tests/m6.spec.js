// Testy M6 (nezávislé QA): slovníček (dlaždice, kartičky, Zorro → trik, vyskakovací kartička z triku i z pauzy),
// měkký zámek triků (Zorro jde otevřít a odkliknout bez odemčení), nákres triku zezadu (TrickView), pohled zblízka
// bez kuželů (Kolotoč, cvik na místě v přehrávači), výzva s odkazem na trik, zrcadlení nákresů pro leváka,
// žádné běžící animace po odchodu ze slovníčku. Běží pro všechny 3 viewporty. Nálezy: docs/QA.md (N13+).
import { test, expect } from '@playwright/test';

function watchErrors(page) {
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  const unloadAbort = (m) => page.context().browser()?.browserType().name() === 'webkit' && /\.mp3 due to access control checks/.test(m);
  page.on('pageerror', (e) => { if (!unloadAbort(e.message)) errors.push(`pageerror: ${e.message}`); });
  return errors;
}
const T = (page, id) => page.locator(`[data-test="${id}"]`).first();
async function noHorizontalScroll(page, label) {
  const r = await page.evaluate(() => {
    const s = document.querySelector('#app > .screen');
    return { doc: document.documentElement.scrollWidth - window.innerWidth, screen: s ? s.scrollWidth - s.clientWidth : 0 };
  });
  expect(r.doc, `${label}: dokument je širší než okno`).toBeLessThanOrEqual(1);
  expect(r.screen, `${label}: obrazovka má vodorovný posun`).toBeLessThanOrEqual(1);
}
/** Ukázkový hráč (Tonda Čepel, levák) na domovské obrazovce. */
async function openHome(page, extra = '') {
  await page.goto(`./?demo&fast=1${extra}`);
  await T(page, 'profiles').waitFor();
  await page.locator('[data-test="profile-card"]').first().click();
  await T(page, 'home').waitFor();
}
async function openTrick(page, id) {
  await T(page, 'tile-tricks').click();
  await T(page, 'tricks').waitFor();
  await T(page, `trick-${id}`).click();
  await T(page, 'trick').waitFor();
}
/** Vyskakovací vrstva se celá vejde do okna (nic se neusekne nahoře ani dole, nejde k tomu scrollovat). */
async function fitsViewport(page, sel) {
  return page.evaluate((s) => {
    const o = document.querySelector(s);
    const kids = [...o.children].map((c) => c.getBoundingClientRect());
    return { top: Math.min(...kids.map((r) => r.top)), bottom: Math.max(...kids.map((r) => r.bottom)), h: innerHeight, scrollable: o.scrollHeight > o.clientHeight + 1 };
  }, sel);
}

test('slovníček: dlaždice → kartičky pojmů s obrázkem, Zorro vede na trik', async ({ page }) => {
  const errors = watchErrors(page);
  await openHome(page);
  await T(page, 'tile-glossary').click();
  await T(page, 'glossary').waitFor();
  const cards = page.locator('[data-test^="term-"].m4-term');
  await expect(cards.first()).toBeVisible();
  expect(await cards.count()).toBeGreaterThanOrEqual(10);
  for (const id of ['forhend', 'bekhend', 'cepel', 'zorro']) {
    await expect(T(page, `term-${id}`)).toBeVisible();
    await expect(T(page, `term-${id}`).locator('svg').first()).toBeVisible();
  }
  // levák (ukázkový hráč): forhend je vlevo
  await expect(T(page, 'term-forhend')).toContainText('vlevo');
  await expect(T(page, 'term-bekhend')).toContainText('vpravo');
  await expect(T(page, 'term-zorro').locator('[data-test="trick-view"]')).toBeVisible();
  await noHorizontalScroll(page, 'glossary');
  await T(page, 'term-trick-zorro').click();
  await T(page, 'trick').waitFor();
  await expect(T(page, 'trick')).toContainText('Zorro');
  await expect(T(page, 'trick-view')).toBeVisible();
  expect(errors).toEqual([]);
});

test('trik Zorro: otevře se bez odemčení, má popis, pohled zezadu a krok jde odkliknout', async ({ page }) => {
  const errors = watchErrors(page);
  await openHome(page);
  await T(page, 'tile-tricks').click();
  await T(page, 'tricks').waitFor();
  await expect(T(page, 'trick-zorro')).toHaveAttribute('data-state', 'locked');
  await T(page, 'trick-zorro').click();
  await T(page, 'trick').waitFor();
  await expect(T(page, 'trick-about')).toBeVisible();
  await expect(T(page, 'trick-soft-lock')).toContainText('Zkusit to ale můžeš hned');
  await expect(T(page, 'trick-view')).toBeVisible();
  await expect(T(page, 'trick-view')).toContainText('Pohled zezadu');
  await expect(page.locator('.m4-step-stage [data-test="station-view"]')).toHaveCount(0);
  await noHorizontalScroll(page, 'trick zorro');
  // animace běží (míček se hýbe)
  // krok 1: míček leží, čepel se kolem něj natáčí → mění se tvar čepele (oblouk s tloušťkou 14)
  const pos = () => page.evaluate(() => document.querySelector('[data-test="trick-view"] path[stroke-width="14"]')?.getAttribute('d'));
  const a = await pos(); await page.waitForTimeout(400); const b = await pos();
  expect(a).not.toEqual(b);
  // „Další krok“ je i u zamčeného triku
  await expect(T(page, 'step-next')).toBeVisible();
  await T(page, 'step-done').click();
  await expect(T(page, 'trick')).toContainText('Krok 2 z'); // po splnění se posune na další krok
  await page.getByRole('button', { name: 'Předchozí' }).click();
  await expect(T(page, 'step-undo')).toBeVisible();
  await T(page, 'back').click();
  await T(page, 'tricks').waitFor();
  await expect(T(page, 'trick-zorro')).toContainText('1/');
  expect(errors).toEqual([]);
});

test('trik: kartička pojmu z kroku se vejde do okna a „Nauč se“ nevede na tentýž trik', async ({ page }) => {
  const errors = watchErrors(page);
  await openHome(page);
  await openTrick(page, 'zorro');
  await expect(T(page, 'term-chips')).toBeVisible();
  await T(page, 'chip-zorro').click();
  await T(page, 'term-overlay').waitFor();
  await expect(T(page, 'term-overlay').locator('[data-test="term-trick-zorro"]')).toHaveCount(0);
  const f = await fitsViewport(page, '[data-test="term-overlay"]');
  expect(f.top, 'kartička začíná nad oknem').toBeGreaterThanOrEqual(0);
  expect(f.bottom, 'kartička končí pod oknem').toBeLessThanOrEqual(f.h + 1);
  await T(page, 'term-ok').click();
  await expect(page.locator('[data-test="term-overlay"]')).toHaveCount(0);
  // z jiného triku (Kolotoč) tlačítko „Nauč se Zorro“ je a vede na Zorro
  await T(page, 'back').click(); await T(page, 'tricks').waitFor();
  await T(page, 'trick-kolotoc').click(); await T(page, 'chip-zorro').click();
  await T(page, 'term-trick-zorro').click();
  await expect(page.locator('[data-test="term-overlay"]')).toHaveCount(0);
  await T(page, 'trick-view').waitFor();
  await expect(T(page, 'trick')).toContainText('Zorro');
  expect(errors).toEqual([]);
});

test('trik Kolotoč: pohled zblízka bez kuželů', async ({ page }) => {
  const errors = watchErrors(page);
  await openHome(page);
  await openTrick(page, 'kolotoc');
  const sv = page.locator('.m4-step-stage [data-test="station-view"]');
  await expect(sv).toBeVisible();
  await expect(sv.locator('[data-cone]')).toHaveCount(0);
  await expect(sv).toContainText('forhend');
  await expect(sv).toContainText('bekhend');
  await expect(T(page, 'trick-view')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('výzva Zorro gól: poznámka s trikem a tlačítko na trik Zorro', async ({ page }) => {
  const errors = watchErrors(page);
  await openHome(page);
  await T(page, 'tile-arena').click();
  await T(page, 'arena').waitFor();
  await T(page, 'arena-duels').click();
  await T(page, 'duels').waitFor();
  await T(page, 'ch-zorro-gol').click();
  await T(page, 'duel-setup').waitFor();
  await expect(T(page, 'learn-trick')).toContainText('Zorro');
  await noHorizontalScroll(page, 'duel-setup zorro-gol');
  await T(page, 'learn-trick-go').click();
  await T(page, 'trick').waitFor();
  await expect(T(page, 'trick-view')).toBeVisible();
  await expect(page.locator('#app')).toContainText('Zorro');
  expect(errors).toEqual([]);
});

test('přehrávač: cvik na místě bez kuželů, pauza ukáže pojmy a kartička se otevře', async ({ page }) => {
  const errors = watchErrors(page);
  await openHome(page);
  await T(page, 'tile-drills').click();
  await T(page, 'drills').waitFor();
  await T(page, 'drill-fh-bh-front').click();
  await T(page, 'player').waitFor();
  const sv = page.locator('[data-test="player"] [data-test="station-view"]');
  await expect(sv).toBeVisible();
  await expect(sv.locator('[data-cone]')).toHaveCount(0);
  await expect(T(page, 'player')).toHaveAttribute('data-phase', /countdown|play/, { timeout: 15000 });
  await page.mouse.click(200, 300);
  await T(page, 'pause-overlay').waitFor();
  await expect(T(page, 'pause-overlay').locator('.player-task')).not.toBeEmpty();
  const chips = T(page, 'pause-overlay').locator('[data-test="term-chips"] button');
  expect(await chips.count()).toBeGreaterThan(0);
  const box = await chips.first().boundingBox();
  expect(Math.min(box.width, box.height), 'tlačítko pojmu v tréninku ≥ 88 px').toBeGreaterThanOrEqual(88);
  // pauza se svými tlačítky se vejde do okna (iPhone na výšku)
  const f = await fitsViewport(page, '[data-test="pause-overlay"]');
  expect(f.top).toBeGreaterThanOrEqual(0);
  expect(f.bottom).toBeLessThanOrEqual(f.h + 1);
  await chips.first().click();
  await T(page, 'term-overlay').waitFor();
  await expect(T(page, 'player')).toHaveAttribute('data-phase', /countdown|play|preview/); // stále pauza, trénink neběží dál
  await T(page, 'term-ok').click();
  await expect(page.locator('[data-test="term-overlay"]')).toHaveCount(0);
  await expect(T(page, 'pause-overlay')).toBeVisible(); // zavření kartičky pauzu nezruší
  await T(page, 'resume').click();
  await expect(T(page, 'pause-overlay')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('přehrávač: cvik s kužely kreslí nepoužité kužely tlumeně', async ({ page }) => {
  await openHome(page);
  await T(page, 'tile-drills').click();
  await T(page, 'drills').waitFor();
  const id = await page.evaluate(() => [...document.querySelectorAll('[data-test^="drill-"]')].map((e) => e.dataset.test).find((t) => /slalom-there-back|figure8-triangle|cone-there-back/.test(t)));
  test.skip(!id, 'v knihovně není cvik s kužely');
  await T(page, id).click();
  await T(page, 'player').waitFor();
  const ops = await page.evaluate(() => [...document.querySelectorAll('[data-test="player"] [data-cone]')].map((c) => Number(getComputedStyle(c).opacity)));
  expect(ops.length).toBeGreaterThan(0);
  expect(ops.some((o) => o > 0.9), 'použitý kužel plně').toBe(true);
});

// ---------------------------------------------------------------------------------------------------------------
// Levák: nákresy se zrcadlí
// ---------------------------------------------------------------------------------------------------------------

async function addPlayer(page, name, grip) {
  await page.goto('./?nointro&fast=1');
  await T(page, 'new-player').click();
  await T(page, 'name-input').fill(name);
  await T(page, 'wizard-next').click();
  await T(page, 'wizard-next').click();
  await T(page, `grip-${grip}`).click();
  for (let i = 0; i < 5; i++) await T(page, 'wizard-next').click();
  await T(page, 'wizard-done').click();
  await T(page, 'home').waitFor();
}
/** Zorro krok 1 (míček na forhendu): x začátku dráhy míčku; Kolotoč: x štítku F; slovníček: x popisku „forhend“. */
async function drawingsFor(page, name) {
  await page.goto('./?nointro&fast=1');
  await page.locator('[data-test="profile-card"]', { hasText: name }).click();
  await T(page, 'home').waitFor();
  await openTrick(page, 'zorro');
  await T(page, 'trick-view').waitFor();
  const zorroX = await page.evaluate(() => {
    const p = [...document.querySelectorAll('[data-test="trick-view"] path')].find((e) => e.getAttribute('stroke-dasharray') === '2 8');
    return Number(/^M(-?[\d.]+)/.exec(p.getAttribute('d'))[1]);
  });
  await T(page, 'back').click(); await T(page, 'tricks').waitFor();
  await T(page, 'trick-kolotoc').click(); await page.locator('.m4-step-stage [data-test="station-view"]').waitFor();
  const fLabelX = await page.evaluate(() => {
    const sv = document.querySelector('.m4-step-stage [data-test="station-view"]');
    const t = [...sv.querySelectorAll('text')].find((e) => e.textContent === 'F');
    const r = t.getBoundingClientRect(); const s = sv.getBoundingClientRect();
    return (r.left + r.width / 2 - (s.left + s.width / 2)) / s.width;
  });
  await page.goto('./?nointro&fast=1');
  await page.locator('[data-test="profile-card"]', { hasText: name }).click();
  await T(page, 'tile-glossary').click(); await T(page, 'term-forhend').waitFor();
  const gloss = await page.evaluate(() => {
    const c = document.querySelector('[data-test="term-forhend"] svg');
    const t = [...c.querySelectorAll('text')].find((e) => e.textContent === 'forhend');
    return Number(t.getAttribute('x'));
  });
  const text = await T(page, 'term-forhend').textContent();
  return { zorroX, fLabelX, gloss, text };
}

test('levák: nákres triku zezadu, pohled zblízka i slovníček se zrcadlí', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./?demo&nointro'); await T(page, 'profiles').waitFor(); // Tonda Čepel = levák
  await addPlayer(page, 'Pravák Test', 'right');
  const R = await drawingsFor(page, 'Pravák Test');
  const L = await drawingsFor(page, 'Tonda Čepel');
  expect(R.zorroX, 'pravák: Zorro začíná na forhendu vpravo').toBeGreaterThan(0);
  expect(L.zorroX, 'levák: Zorro začíná vlevo').toBeLessThan(0);
  expect(L.zorroX).toBeCloseTo(-R.zorroX, 3);
  expect(R.fLabelX, 'pravák: F vpravo').toBeGreaterThan(0.1);
  expect(L.fLabelX, 'levák: F vlevo').toBeLessThan(-0.1);
  expect(R.gloss).toBeGreaterThan(120);
  expect(L.gloss).toBeLessThan(120);
  expect(R.text).toContain('vpravo');
  expect(L.text).toContain('vlevo');
  expect(errors).toEqual([]);
});

// ---------------------------------------------------------------------------------------------------------------
// Úniky: animace po odchodu z obrazovky
// ---------------------------------------------------------------------------------------------------------------

const RAF_COUNTER = () => {
  window.__raf = 0;
  const orig = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => { window.__raf++; return orig(cb); };
};
async function rafRate(page, ms = 1000) {
  const a = await page.evaluate(() => window.__raf);
  await page.waitForTimeout(ms);
  return (await page.evaluate(() => window.__raf)) - a;
}

test('slovníček a trik: po odchodu na domovskou obrazovku neběží žádná animace (N13)', async ({ page }) => {
  await page.addInitScript(RAF_COUNTER);
  await openHome(page);
  await page.waitForTimeout(1500);
  const base = await rafRate(page);
  for (let k = 0; k < 2; k++) {
    await T(page, 'tile-glossary').click(); await T(page, 'glossary').waitFor();
    expect(await rafRate(page, 500), 've slovníčku se animuje').toBeGreaterThan(10);
    await T(page, 'back').click(); await T(page, 'home').waitFor();
    await openTrick(page, 'zorro');
    await T(page, 'back').click(); await T(page, 'tricks').waitFor();
    await T(page, 'back').click(); await T(page, 'home').waitFor();
  }
  await page.waitForTimeout(1500); // hlídač obrazovky kontroluje každých 500 ms
  const after = await rafRate(page);
  expect(after, `requestAnimationFrame za 1 s: na začátku ${base}, po slovníčku a triku ${after}`).toBeLessThanOrEqual(base + 5);
});

// ---------------------------------------------------------------------------------------------------------------
// Statická kontrola obsahu slovníčku (glossaryPic má tichou zálohu na obrázek „domeček“, překlep by nebyl vidět)
// ---------------------------------------------------------------------------------------------------------------

test('slovníček: každý obrázek existuje, odkazy na triky i learnTrick výzev vedou na existující trik', async ({}, testInfo) => {
  test.skip(testInfo.project.name !== 'ipad-landscape', 'statická kontrola, stačí jednou');
  const fs = await import('node:fs');
  const path = await import('node:path');
  const ROOT = path.resolve(import.meta.dirname, '..');
  const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
  const glossary = read('src/content/glossary.json');
  const tricks = new Set(read('src/content/tricks.json').map((t) => t.id));
  const src = fs.readFileSync(path.join(ROOT, 'src/ui/glossaryPics.js'), 'utf8');
  const block = (name) => src.slice(src.indexOf(`const ${name} = {`), src.indexOf('\n};', src.indexOf(`const ${name} = {`)));
  const pics = new Set([...block('PICS').matchAll(/^\s{2}(\w+): /gm), ...block('TRICK_POSES').matchAll(/^\s{2}(\w+): /gm)].map((m) => m[1]));
  const bad = [];
  const ids = new Set();
  for (const t of glossary) {
    if (ids.has(t.id)) bad.push(`${t.id}: duplicitní id`); ids.add(t.id);
    if (!pics.has(t.pic)) bad.push(`${t.id}: neznámý obrázek ${t.pic}`);
    if (t.trick && !tricks.has(t.trick)) bad.push(`${t.id}: neznámý trik ${t.trick}`);
    if (!Array.isArray(t.match) || !t.match.length) bad.push(`${t.id}: chybí match`);
    if (/\{(?!fhSide\}|bhSide\})[^}]*\}/.test(t.text)) bad.push(`${t.id}: neznámá proměnná v textu`);
  }
  for (const c of read('src/content/challenges.json')) if (c.learnTrick && !tricks.has(c.learnTrick)) bad.push(`výzva ${c.id}: neznámý trik ${c.learnTrick}`);
  expect(pics.size).toBeGreaterThan(5);
  expect(bad).toEqual([]);
});
