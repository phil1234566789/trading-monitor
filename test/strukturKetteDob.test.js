// Pane-Lader mit DOBs: M1 nur, wenn DOBs gefragt sind, ab dem Ausschnitt der letzten 2500 M5 minus Live-Vorlauf; dobs(asOf) = dobStand
// desselben kettenVerlauf auf diesen Kerzen. Gold 14.12.2026 (DOB 14:33).
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fakeIndexedDb } from './helpers/fakeIndexedDb.js';

const htf = JSON.parse(readFileSync(new URL('./fixtures/structure2/xauusd-2026-12-14-lq.json', import.meta.url), 'utf8'));
const fix = JSON.parse(readFileSync(new URL('./fixtures/structure2/xauusd-2026-lq-dob-first.json', import.meta.url), 'utf8'));
const roh = { ...fix.tage['2026-12-14'], '1h': htf['1h'], '4h': htf['4h'] };
const abrufe = [];
let halte = null; // hält den nächsten M1-Abruf an (Wettlauf zweier Anfragen)
vi.stubGlobal('indexedDB', fakeIndexedDb());
vi.mock('../src/forexCandles.js', () => ({
  fetchArchivedRange: async (sym, bar, von, bis) => { abrufe.push([bar, von, bis]); if (bar === '1m' && halte) { const h = halte; halte = null; await h; } return (roh[bar] ?? []).filter(c => c.time >= von && c.time <= bis); },
  fetchInitialCandles: async (sym, bar, count, toMs) => (roh[bar] ?? []).filter(c => c.time <= toMs / 1000).slice(-count),
}));
const { strukturKetteLader } = await import('../src/strukturKetteLaden.js');
const { strukturKette } = await import('../src/strukturKette.js');
const ENDE = roh['5m'].at(-1).time + 300, B = hhmm => Date.parse(`2026-12-14T${hhmm}:00+01:00`) / 1000;

describe('Pane-Lader: DOBs der M5-Analyse', () => {
  it('ohne DOBs kein M1-Abruf und keine dobs', async () => {
    const lader = strukturKetteLader({ jetzt: () => ENDE });
    await lader.kette('XAUUSD', ENDE, fix.sessions);
    expect(abrufe.some(([bar]) => bar === '1m')).toBe(false);
    expect(lader.dobs(ENDE)).toBeNull();
  });

  it('mit DOBs: dobs(asOf) = dobStand des Verlaufs auf denselben Kerzen, kausal im Replay', async () => {
    const lader = strukturKetteLader({ jetzt: () => ENDE });
    await lader.kette('XAUUSD', ENDE, fix.sessions, { asOf: ENDE, laden: true });
    // M1 ab Ausschnitt (hier alle 2000 M5 < 2500) minus zwei Tage Live-Vorlauf.
    expect(abrufe.some(([bar, von]) => bar === '1m' && von === roh['5m'][0].time - 2 * 86400)).toBe(true);
    const ref = strukturKette({ symbol: 'XAUUSD', candles: roh, sessions: fix.sessions });
    const live = lader.dobs(ENDE);
    expect(live.pairs).toEqual(ref.dobStand(ENDE).map(e => e.pair));
    expect(live.pairs.some(p => p.direction === 'short' && p.recognizedAt === B('14:33'))).toBe(true);
    expect(live.coverage.m1.count).toBeGreaterThan(0);
    // Menüpunkt DOBs der M5 Analyse: dobStandImTrend im selben Ausschnitt (14.12. M5 down: nur Shorts, der Short von 14:33 bleibt).
    const imTrend = lader.dobs(ENDE, { imTrend: true });
    expect(imTrend.pairs).toEqual(ref.dobStandImTrend(ENDE).map(e => e.pair));
    expect(imTrend.pairs.length).toBeLessThan(live.pairs.length);
    expect(imTrend.pairs.some(p => p.direction === 'short' && p.recognizedAt === B('14:33'))).toBe(true);
    // Replay vor der Erkennung: der Short von 14:33 fehlt, nichts mit recognizedAt nach dem Stand.
    await lader.kette('XAUUSD', B('14:30'), fix.sessions, { asOf: B('14:30'), laden: true });
    const frueh = lader.dobs(B('14:30'));
    expect(frueh.pairs.every(p => p.recognizedAt <= B('14:30'))).toBe(true);
    expect(frueh.pairs.some(p => p.recognizedAt === B('14:33'))).toBe(false);
  }, 60000);

  it('Pane-Sicht bei DOB an wartet nicht auf M1 (behält nur), DOB aus lässt die M1 fallen', async () => {
    const lader = strukturKetteLader({ jetzt: () => ENDE });
    abrufe.length = 0;
    await lader.kette('XAUUSD', ENDE, fix.sessions, { asOf: ENDE, laden: false });
    expect(abrufe.some(([bar]) => bar === '1m')).toBe(false);
    await lader.kette('XAUUSD', ENDE, fix.sessions, { asOf: ENDE, laden: true });
    expect(lader.dobs(ENDE).pairs.length).toBeGreaterThan(0);
    await lader.kette('XAUUSD', ENDE, fix.sessions, null);
    expect(lader.dobs(ENDE)).toBeNull();
  }, 60000);

  it('Replay weit vor jetzt: M1 nur bis Stand + 3 Tage, nicht bis jetzt', async () => {
    const T = Date.parse('2026-12-08T12:00:00+01:00') / 1000;
    const lader = strukturKetteLader({ jetzt: () => ENDE });
    abrufe.length = 0;
    // Eigenes Symbol: der IndexedDB-Cache der Tests oben hat die XAUUSD-M1 schon und riefe nichts ab.
    await lader.kette('XAUUSD-REPLAY', T, fix.sessions, { asOf: T, laden: true });
    const m1 = abrufe.filter(([bar]) => bar === '1m');
    expect(m1.length).toBeGreaterThan(0);
    expect(m1.every(([, , bis]) => bis <= T + 3 * 86400)).toBe(true);
    expect(lader.dobs(T).pairs.every(p => p.recognizedAt <= T)).toBe(true);
  }, 60000);

  it('langsamer Abruf des Menüpunkts kürzt die M1 des inzwischen geladenen Indikators nicht', async () => {
    const gbp = JSON.parse(readFileSync(new URL('./fixtures/structure2/dob-ab-m5-start.json', import.meta.url), 'utf8')).GBPUSD;
    const vorher = { ...roh };
    Object.assign(roh, Object.fromEntries(Object.entries(gbp.candles).map(([b, r]) => [b, r.map(([time, open, high, low, close]) => ({ time, open, high, low, close }))])));
    const T = Date.parse('2026-10-20T15:55:00+02:00') / 1000;
    try {
      const lader = strukturKetteLader({ jetzt: () => T });
      await lader.kette('GBPUSD', T, gbp.sessions, { asOf: T, laden: false, imTrend: true });
      let weiter;
      halte = new Promise((r) => { weiter = r; });
      const langsam = lader.kette('GBPUSD', T, gbp.sessions, { asOf: T, laden: true, imTrend: true });
      await vi.waitFor(() => expect(halte).toBeNull());
      await lader.kette('GBPUSD', T, gbp.sessions, { asOf: T, laden: true });
      const alle = lader.dobs(T);
      weiter();
      await langsam;
      expect(lader.dobs(T).coverage).toEqual(alle.coverage);
      expect(lader.dobs(T).pairs).toEqual(alle.pairs);
    } finally { for (const b of Object.keys(roh)) delete roh[b]; Object.assign(roh, vorher); }
  }, 60000);

  it('nur Menüpunkt DOBs (imTrend): M1 erst ab M5-Start minus 4 Tage; Indikator dazu lädt den Ausschnitt nach und ist vollständig', async () => {
    const eur = JSON.parse(readFileSync(new URL('./fixtures/structure2/dob-ab-m5-start.json', import.meta.url), 'utf8')).EURUSD;
    const vorher = { ...roh };
    Object.assign(roh, Object.fromEntries(Object.entries(eur.candles).map(([b, r]) => [b, r.map(([time, open, high, low, close]) => ({ time, open, high, low, close }))])));
    const at = (t) => Date.parse(`2026-12-16T${t}:00+01:00`) / 1000, T = at('09:55'), start = Date.parse('2026-12-15T07:05:00+01:00') / 1000;
    const m1Von = () => abrufe.filter(([bar]) => bar === '1m').map(([, von]) => von);
    try {
      const lader = strukturKetteLader({ jetzt: () => T });
      const ref = strukturKette({ symbol: 'EURUSD', candles: roh, sessions: eur.sessions });
      abrufe.length = 0;
      await lader.kette('EURUSD', T, eur.sessions, { asOf: T, laden: true, imTrend: true });
      expect(Math.min(...m1Von())).toBe(start - 4 * 86400);
      const menue = lader.dobs(T, { imTrend: true });
      expect(menue.pairs.length).toBeGreaterThan(0);
      expect(menue.pairs).toEqual(ref.dobStandImTrend(T).map((e) => e.pair));
      expect(menue.coverage.m5.from).toBe(start); // Statuszeile „M5 ab …“
      // DOB-Indikator dazu: voller Ausschnitt, nichts fehlt.
      await lader.kette('EURUSD', T, eur.sessions, { asOf: T, laden: true });
      expect(Math.min(...m1Von())).toBe(roh['5m'][0].time - 2 * 86400);
      expect(lader.dobs(T).pairs).toEqual(ref.dobStand(T).map((e) => e.pair));
      // Zurück auf den Menüpunkt: vorhandene M1 reichen, kein neuer Abruf.
      abrufe.length = 0;
      await lader.kette('EURUSD', T, eur.sessions, { asOf: T, laden: true, imTrend: true });
      expect(m1Von()).toEqual([]);
      expect(lader.dobs(T, { imTrend: true }).pairs).toEqual(menue.pairs);
    } finally { for (const b of Object.keys(roh)) delete roh[b]; Object.assign(roh, vorher); }
  }, 60000);
});
