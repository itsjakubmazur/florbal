// Počítadlo skóre: obrazovka je hřiště rozdělené středovou čárou, dotyk na polovinu = gól té strany.
// Nahoře odpočet třetiny (klepnutí = start / stop), dole krok zpět, další třetina a vynulování s potvrzením.
// Během zápasu obrazovka nezhasne a appka se neaktualizuje.
import { h, btn, icon, header } from '../ui/dom.js';
import { confirmBox, overlay, stepper } from '../ui/m4kit.js';
import { sfx, tone, getVoiceMode } from '../core/audio.js';
import { setBusy } from '../core/pwa.js';
import { enableWakeLock, disableWakeLock } from '../core/wakelock.js';
import { PERIODS, MINUTES, scoreOf, fmtClock, createClock, loadScore, saveScore } from '../domain/scoreboard.js';

const SIDES = [['home', 'Domácí'], ['away', 'Hosté']];
const horn = () => { if (getVoiceMode() !== 'off') { tone(330, 1.4, 0, 'square', 0.35); tone(415, 1.4, 0, 'square', 0.25); } };

export default function scoreboardScreen(_p, { back, onBack }) {
  const el = h('section', 'screen top kid score-screen');
  el.dataset.test = 'scoreboard';
  let log = [];
  let clock = createClock();
  let ticker = null;
  let nextLock = false; // dvojklep na další třetinu nesmí přeskočit dvě

  setBusy(true);
  enableWakeLock();
  const leave = () => { clearInterval(ticker); clock.pause(); save(); setBusy(false); disableWakeLock(); back(); };
  onBack(leave);

  const head = header(' ', ' ', leave, 'Domů');
  head.classList.add('score-head');
  const periodEl = head.querySelector('.title'); periodEl.dataset.test = 'score-period';
  const infoEl = head.querySelector('.label'); infoEl.dataset.test = 'score-info';
  const clockB = btn('', 'btn score-clock', () => {
    if (clock.running) clock.pause(); else clock.start();
    sfx('tap'); save(); paintClock();
  }, { test: 'score-clock' });
  const clockIcon = h('span', 'score-clock-icon');
  const clockText = h('span', 'score-clock-time'); clockText.dataset.test = 'score-time';
  clockB.append(clockIcon, clockText);
  const lengthB = btn(icon('gear'), 'btn', () => askLength(), { test: 'score-length' });
  lengthB.setAttribute('aria-label', 'Nastavit délku třetiny');
  const clockBox = h('div', 'score-clock-box');
  clockBox.append(clockB, lengthB);
  head.lastChild.before(clockBox);

  const rink = h('div', 'score-rink rink');
  const nums = {};
  const halves = SIDES.map(([side, name]) => {
    // Gól už při dotyku: click se při dotyku dvěma prsty nebo sklouznutí vůbec nepošle. Click zůstává jen pro klávesnici.
    const b = btn('', `score-half ${side}`, (e) => { if (e.detail === 0) add(side); }, { test: `goal-${side}` });
    b.addEventListener('pointerdown', (e) => { if (e.button === 0) add(side); });
    nums[side] = h('span', 'score-num'); nums[side].dataset.test = `score-${side}`;
    b.append(h('span', 'score-team', name), nums[side]);
    rink.append(b);
    return [b, side, name];
  });
  rink.append(h('div', 'score-circle'));

  const undoB = btn(`${icon('back')}Zpět o krok`, 'btn', () => { log.pop(); nextLock = false; sfx('tap'); changed(); }, { test: 'score-undo' });
  const nextB = btn('', 'btn', () => {
    nextLock = true;
    setTimeout(() => { nextLock = false; paint(); }, 700);
    add('period');
  }, { test: 'score-next' });
  const resetB = btn(`${icon('refresh')}Vynulovat`, 'btn', () => {
    const { home, away } = scoreOf(log);
    confirmBox(`Vynulovat skóre ${home} : ${away} i čas?`, 'Vynulovat', () => { log = []; clock.reset(); sfx('tap'); changed(); });
  }, { test: 'score-reset' });
  const tools = h('div', 'score-tools');
  tools.append(undoB, nextB, resetB);

  function askLength() {
    const st = stepper(clock.minutes, { min: MINUTES.min, max: MINUTES.max, fmt: (v) => `${v} min`, test: 'length' });
    const o = overlay([h('div', 'title', 'Jak dlouhá je třetina?'), st, h('div', 'lead', 'Čas začne znovu od začátku')], { test: 'score-length-box' });
    const row = h('div', 'm4-row'); row.style.justifyContent = 'center';
    row.append(
      btn(`${icon('check')}Nastavit`, 'btn-primary btn-big', () => { o.close(); clock.setMinutes(st.get()); sfx('tap'); changed(); }, { test: 'length-ok' }),
      btn('Zpět', 'btn btn-big', () => o.close(), { test: 'length-cancel' }),
    );
    o.el.append(row);
  }

  function add(a) {
    log.push(a);
    sfx(a === 'period' ? 'tap' : 'success');
    changed();
  }
  const save = () => saveScore(log, clock);
  function changed() { clock.setPeriod(scoreOf(log).period); save(); paint(); }

  function tick() {
    if (!clock.running) return;
    if (clock.remaining() <= 0) { clock.pause(); save(); horn(); }
    paintClock();
  }
  let shown = '';
  function paintClock() {
    const left = clock.remaining();
    const state = left <= 0 ? 'over' : clock.running ? 'running' : 'stopped';
    clockText.textContent = fmtClock(left);
    if (state === shown) return;
    shown = state;
    clockB.dataset.state = state;
    clockB.disabled = state === 'over';
    clockIcon.innerHTML = icon(state === 'running' ? 'pause' : state === 'over' ? 'timer' : 'play');
    clockB.setAttribute('aria-label', { running: 'Zastavit čas', stopped: 'Spustit čas', over: 'Čas vypršel' }[state]);
  }
  function paint() {
    const st = scoreOf(log);
    periodEl.textContent = PERIODS[st.period];
    const past = st.periods.slice(0, -1);
    infoEl.textContent = past.length ? `Po třetinách: ${past.map((p) => `${p.home} : ${p.away}`).join(', ')}` : 'Klepni na stranu, která dala gól';
    halves.forEach(([b, side, name]) => {
      const v = String(st[side]);
      if (nums[side].textContent !== v) nums[side].replaceChildren(h('span', '', v)); // nový prvek = číslo naskočí
      b.setAttribute('aria-label', `Gól ${name}, teď ${v}`);
    });
    const next = PERIODS[st.period + 1];
    nextB.innerHTML = `${icon('right')}${next || PERIODS[st.period]}`;
    nextB.disabled = !next || nextLock;
    undoB.disabled = !log.length;
    resetB.disabled = !log.length && !clock.running && clock.remaining() === clock.minutes * 60000;
    paintClock();
  }

  loadScore().then((saved) => {
    if (!el.isConnected) return;
    ({ log, clock } = saved);
    if (clock.running && clock.remaining() <= 0) clock.pause(); // vypršel, když byla appka zavřená: bez houkačky
    paint();
    el.append(head, rink, tools);
    ticker = setInterval(tick, 200);
  });
  return el;
}
