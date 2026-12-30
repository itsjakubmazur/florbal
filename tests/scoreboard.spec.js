// Počítadlo skóre: góly klepnutím na stranu, krok zpět, třetiny, uložení po restartu, vynulování s potvrzením.
import { test, expect } from '@playwright/test';

const T = (page, id) => page.locator(`[data-test="${id}"]`).first();
async function open(page) {
  await page.goto('./?demo&fast=1');
  await page.locator('[data-test="profile-card"]').first().click();
  await T(page, 'tile-scoreboard').click();
  await T(page, 'score-period').waitFor();
}
const score = async (page, a, b) => {
  await expect(T(page, 'score-home')).toHaveText(String(a));
  await expect(T(page, 'score-away')).toHaveText(String(b));
};

test('počítadlo skóre: góly, zpět, třetiny, restart, vynulování', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page);
  await score(page, 0, 0);
  await expect(T(page, 'score-undo')).toBeDisabled();
  await expect(T(page, 'score-reset')).toBeDisabled();
  expect(await page.evaluate(() => window.__florbalTest.isBusy())).toBe(true);

  await T(page, 'goal-home').click();
  await T(page, 'goal-home').click();
  await T(page, 'goal-away').click();
  await score(page, 2, 1);
  await T(page, 'score-undo').click();
  await score(page, 2, 0);

  // třetina jde vrátit stejně jako gól, celkové skóre zůstává
  await T(page, 'score-next').click();
  await expect(T(page, 'score-period')).toHaveText('2. třetina');
  await T(page, 'score-undo').click();
  await expect(T(page, 'score-period')).toHaveText('1. třetina');
  await T(page, 'score-next').click();
  await T(page, 'goal-away').click();
  await T(page, 'score-next').click();
  await expect(T(page, 'score-info')).toHaveText('Po třetinách: 2 : 0, 0 : 1');
  await T(page, 'score-next').click();
  await expect(T(page, 'score-period')).toHaveText('Prodloužení');
  await expect(T(page, 'score-next')).toBeDisabled();
  for (let i = 0; i < 9; i++) await T(page, 'goal-home').click();
  await score(page, 11, 1);

  // nic nepřetéká a číslo se vejde do své poloviny
  const fit = await page.evaluate(() => {
    const s = document.querySelector('#app > .screen');
    const half = document.querySelector('[data-test="goal-home"]').getBoundingClientRect();
    const num = document.querySelector('[data-test="score-home"]').getBoundingClientRect();
    return { x: s.scrollWidth - s.clientWidth, y: s.scrollHeight - s.clientHeight, w: half.width - num.width, h: half.height - num.height };
  });
  expect(fit.x).toBeLessThanOrEqual(1);
  expect(fit.y).toBeLessThanOrEqual(1);
  expect(fit.w).toBeGreaterThan(0);
  expect(fit.h).toBeGreaterThan(0);

  await open(page); // nové načtení appky
  await score(page, 11, 1);
  await expect(T(page, 'score-period')).toHaveText('Prodloužení');

  await T(page, 'score-reset').click();
  await expect(T(page, 'confirm')).toContainText('11 : 1');
  await T(page, 'confirm-no').click();
  await score(page, 11, 1);
  await T(page, 'score-reset').click();
  await T(page, 'confirm-yes').click();
  await score(page, 0, 0);
  await expect(T(page, 'score-period')).toHaveText('1. třetina');

  await T(page, 'back').click();
  await T(page, 'home').waitFor();
  expect(await page.evaluate(() => window.__florbalTest.isBusy())).toBe(false);
  expect(errors).toEqual([]);
});

test('počítadlo skóre: dotyk dvěma prsty naráz započítá gól oběma', async ({ page }) => {
  await open(page);
  await page.evaluate(() => ['home', 'away'].forEach((s, i) => document.querySelector(`[data-test="goal-${s}"]`)
    .dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerId: i + 2, pointerType: 'touch', isPrimary: !i }))));
  await score(page, 1, 1);
  await T(page, 'goal-home').press('Enter'); // klávesnice
  await score(page, 2, 1);
});

test('odpočet třetiny: délka, start a stop, konec, další třetina, krok zpět a nové načtení', async ({ page }) => {
  await page.clock.install();
  await open(page);
  const time = T(page, 'score-time');
  await expect(time).toHaveText('15:00');
  await T(page, 'score-length').click();
  for (let i = 0; i < 13; i++) await T(page, 'length-minus').click();
  await expect(T(page, 'length')).toContainText('2 min');
  await T(page, 'length-ok').click();
  await expect(time).toHaveText('2:00');

  await T(page, 'score-clock').click();
  await page.clock.runFor(30_000);
  await T(page, 'score-clock').click(); // stop
  const stopped = await time.textContent();
  expect(stopped).toMatch(/^1:(2[5-9]|30)$/);
  await page.clock.runFor(20_000);
  await expect(time).toHaveText(stopped);

  // další třetina má plný čas a stojí, krok zpět vrátí původní
  await T(page, 'score-next').click();
  await expect(time).toHaveText('2:00');
  await T(page, 'score-undo').click();
  await expect(time).toHaveText(stopped);

  // po novém načtení běží dál
  await T(page, 'score-clock').click();
  await page.clock.runFor(10_000);
  await open(page);
  await expect(T(page, 'score-clock')).toHaveAttribute('data-state', 'running');
  await expect(time).toHaveText(/^1:(0\d|1\d|20)$/);

  // vypršení čas zastaví, góly jdou počítat dál
  await page.clock.runFor(90_000);
  await expect(time).toHaveText('0:00');
  await expect(T(page, 'score-clock')).toBeDisabled();
  await T(page, 'goal-away').click();
  await score(page, 0, 1);

  // vynulování vrátí čas, nastavená délka zůstane
  await T(page, 'score-reset').click();
  await T(page, 'confirm-yes').click();
  await expect(time).toHaveText('2:00');
  await score(page, 0, 0);
});
