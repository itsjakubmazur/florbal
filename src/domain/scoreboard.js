// Počítadlo skóre: log akcí → stav. 'home' / 'away' = gól, 'period' = další třetina. Krok zpět = odebrat poslední akci.
// Rozehraný zápas je jeden na zařízení (store settings, id 'scoreboard'), přežije zavření appky.
import { storage } from '../storage/index.js';

const ID = 'scoreboard';
const ACTIONS = ['home', 'away', 'period'];
export const PERIODS = ['1. třetina', '2. třetina', '3. třetina', 'Prodloužení'];
export const MINUTES = { min: 1, max: 45, default: 15 };

/** @returns {{home:number, away:number, period:number, periods:{home:number, away:number}[]}} periods = skóre po částech, poslední běží */
export function scoreOf(log) {
  const st = { home: 0, away: 0, period: 0, periods: [{ home: 0, away: 0 }] };
  for (const a of log) {
    if (a === 'period') {
      if (st.period < PERIODS.length - 1) { st.period++; st.periods.push({ home: 0, away: 0 }); }
    } else { st[a]++; st.periods[st.period][a]++; }
  }
  return st;
}

/**
 * Odpočet třetiny. Běžící čas drží okamžik konce (endsAt), takže se neopozdí na pozadí ani po novém načtení.
 * left[i] = zbývající ms části i; každá část má svůj čas, proto krok zpět přes hranici třetin čas nezahodí.
 */
export function createClock({ minutes, left, endsAt, period = 0 } = {}) {
  const ok = Number.isInteger(minutes) && minutes >= MINUTES.min && minutes <= MINUTES.max;
  const c = { minutes: ok ? minutes : MINUTES.default, left: Array.isArray(left) ? [...left] : [], endsAt: endsAt || null, period };
  const full = () => c.minutes * 60000;
  const stored = () => (Number.isFinite(c.left[c.period]) ? c.left[c.period] : full());
  return {
    get minutes() { return c.minutes; },
    get running() { return c.endsAt != null; },
    remaining: () => (c.endsAt != null ? Math.max(0, c.endsAt - Date.now()) : stored()),
    start() { if (c.endsAt == null && stored() > 0) c.endsAt = Date.now() + stored(); },
    pause() { if (c.endsAt != null) { c.left[c.period] = this.remaining(); c.endsAt = null; } },
    /** Přepne na jinou část zápasu; čas té dosavadní zůstane uložený. */
    setPeriod(i) { if (i !== c.period) { this.pause(); if (i > c.period) c.left.length = Math.min(c.left.length, i); c.period = i; } },
    /** Nová délka platí hned: aktuální část začne znovu od plného času. */
    setMinutes(m) { c.endsAt = null; c.minutes = m; c.left.length = Math.min(c.left.length, c.period); },
    reset() { c.endsAt = null; c.left = []; c.period = 0; },
    toJSON: () => ({ minutes: c.minutes, left: [...c.left], endsAt: c.endsAt }),
  };
}
export const fmtClock = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export async function loadScore() {
  let row = null;
  try { row = await storage.get('settings', ID); } catch (e) { /* bez databáze počítadlo běží dál, jen si nepamatuje */ }
  const log = row && Array.isArray(row.log) ? row.log.filter((a) => ACTIONS.includes(a)) : [];
  return { log, clock: createClock({ ...((row && row.clock) || {}), period: scoreOf(log).period }) };
}
export const saveScore = (log, clock) => storage.put('settings', { id: ID, log: [...log], clock: clock.toJSON() }).catch(() => {});
