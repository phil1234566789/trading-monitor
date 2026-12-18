// Spezifikationstest LQ-Sweep + DOB: Jeder LS, den die M5-Analyse zeigt, trägt das Setup, auch aus einem früheren Schenkel. Nie aufweichen.
// Mustertrade GBP-Short 01.09.2026, Entry 17:37, LS 03:45; Long = dieselben Kerzen gespiegelt. Weg wie im Lauf (Raster jeder M5-Schluss).
// Kerzen: GBPUSD M1/M5/M15/1H/4H aus dem Kerzen-Cache, 4H/1H ab 01.05. Zeiten Berlin (MESZ).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { strukturAnalyse, dobLiveWindowInput, dobGridInputAt, DOB_LIVE_LOOKBACK_SEC } from '../src/chartTechnik/index.ts';
import { tradeSetup3Suche } from '../src/tradeSetup3.js';
import { checkLqSweepDobSetup } from '../src/tradeSetup3LqSweep.js';
import { collectDobSetups } from '../scripts/dobSetupGrid.mjs';

const fix = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/gbpusd-2026-09-01-lq.json', import.meta.url)));
const B = hhmm => Date.parse(`2026-09-01T${hhmm}:00+02:00`) / 1000;
const ACHSE = 2.7, sp = p => +(ACHSE - p).toFixed(5);
const gespiegelt = c => ({ time: c.time, open: sp(c.open), high: sp(c.low), low: sp(c.high), close: sp(c.close) });

for (const [direction, spiegel] of [['short', false], ['long', true]]) {
  describe(`LS aus früherem Schenkel, ${direction}`, () => {
    const preis = p => (spiegel ? sp(p) : p), typ = spiegel ? 'low' : 'high';
    const k = tradeSetup3Suche({ symbol: 'GBPUSD', sessions: fix.sessions,
      candles: Object.fromEntries(['1m', '5m', '15m', '1h', '4h'].map(b => [b, spiegel ? fix[b].map(gespiegelt) : fix[b]])) });
    const grid = { symbol: 'GBPUSD', m5All: k.m5Marked, m5Marked: k.m5Marked, m1Marked: k.m1Marked }, memo = new Map();
    const ls = t => strukturAnalyse(k.kette(t), { tf: 'M5', asOf: t }).ls;

    it('Entry 17:37 ist Treffer, getragen vom LS 03:45 (geholt 16:05, ältestes Level der Touch-Kerze)', () => {
      const { setups } = collectDobSetups(grid, { startSec: B('00:00'), dataEnd: k.dataEnd, dobLiveWindowInput,
        checkDobTradeSetup: live => checkLqSweepDobSetup({ ...live, kette: k.kette, dob: k.dob, memo }) });
      expect([...setups.values()].map(s => [s.direction, s.entryTime, s.entryPrice])).toEqual([[direction, B('17:37'), preis(1.3527)]]);
      expect([...setups.values()][0].ls).toMatchObject({ typ, zeit: B('03:45'), preis: preis(1.35493), sweepZeit: B('16:05'), frueherSchenkel: true });
    });

    it('Gegenprobe: das Pivot 08:45, in der Bewegung des OB1-Retests geholt, zeigt die M5-Analyse nicht als LS; das DOB 10:08 trägt nicht', () => {
      const T = B('10:10'), seite = c => (spiegel ? c.low < preis(1.35425) : c.high > 1.35425);
      expect(k.kette(T).levels.M5.pivots).toContainEqual(expect.objectContaining({ typ, zeit: B('08:45'), preis: preis(1.35425) }));
      expect(seite(k.m5Marked.find(c => c.time === B('09:00')))).toBe(true);
      expect(ls(T).some(l => l.zeit === B('08:45'))).toBe(false);
      const { setups, rejected } = checkLqSweepDobSetup({ ...dobLiveWindowInput(dobGridInputAt(grid, T, DOB_LIVE_LOOKBACK_SEC)), kette: k.kette, dob: k.dob });
      expect(setups).toEqual([]);
      expect(rejected.find(r => r.dobZeit === B('10:08'))).toMatchObject({ direction, ob1RetestZeit: B('09:01'), reason: 'ob1Retest' });
    });
  });
}
