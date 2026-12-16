// Trade-Setup 3.0 „LQ-Sweep + DOB“ vom DOB aus (src/tradeSetup3LqSweep.js checkLqSweepDobSetup) über denselben Weg wie der Lauf
// dob-lq-sweep-v8 (scripts/dobTradeSetupsFill.mjs): tradeSetup3Suche-Kette, Raster jeder M5-Schluss, dobLiveWindowInput.
// Kerzen: XAUUSD M1/M5/M15 je Tag aus dem Kerzen-Cache, 4H/1H aus der 14.12.-Fixture. Zeiten Berlin.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, tradeSetup3LqSweep } from '../src/chartTechnik/index.ts';
import { tradeSetup3Suche } from '../src/tradeSetup3.js';
import { checkLqSweepDobSetup } from '../src/tradeSetup3LqSweep.js';
import { dobLiveWindowInput } from '../src/dobTradeSetup.js';
import { collectDobSetups, dobGridInputAt } from '../scripts/dobSetupGrid.mjs';
import { replayDaten } from './helpers/replay.js';

const htf = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-12-14-lq.json', import.meta.url)));
const fix = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-lq-dob-first.json', import.meta.url)));
const B = (tag, hhmm) => Date.parse(`${tag}T${hhmm}:00${tag < '2026-10-25' ? '+02:00' : '+01:00'}`) / 1000;

// Ein Berliner Tag im Raster: Setups je gegenBos, dazu der Zähler der Kettenaufbauten. Je Tag und Variante einmal gerechnet.
const tage = new Map();
const tag = (t, gegenBos) => tage.get(`${t}:${gegenBos}`) ?? tage.set(`${t}:${gegenBos}`, rechneTag(t, gegenBos)).get(`${t}:${gegenBos}`);
function rechneTag(t, gegenBos) {
  const k = tradeSetup3Suche({ symbol: 'XAUUSD', sessions: fix.sessions, candles: { ...fix.tage[t], '1h': htf['1h'], '4h': htf['4h'] } });
  const ketten = new Map(), memo = new Map(), kette = asOf => ketten.get(asOf) ?? ketten.set(asOf, k.kette(asOf)).get(asOf);
  const grid = { symbol: 'XAUUSD', m5All: k.m5Marked, m5Marked: k.m5Marked, m1Marked: k.m1Marked };
  const check = live => checkLqSweepDobSetup({ ...live, kette, gegenBos, memo });
  const { setups } = collectDobSetups(grid, { startSec: B(t, '00:00'), dataEnd: B(t, '00:00') + 86400, dobLiveWindowInput, checkDobTradeSetup: check });
  return { k, grid, check, kette, ketten, trades: [...setups.values()] };
}
const entries = r => r.trades.map(s => [s.direction, s.entryTime]).sort((a, b) => a[1] - b[1]);

describe('LQ-Sweep + DOB vom DOB aus: Musterbeispiel Gold-Short 14.12.', () => {
  const r = tag('2026-12-14', 'historie');
  it('das DOB (OB1 03:45, OB2 14:00) entsteht 14:33, dort ist kein Entry: kein interner M5-BOS', () => {
    const live = dobLiveWindowInput(dobGridInputAt(r.grid, B('2026-12-14', '14:35'), 2 * 86400));
    const res = checkLqSweepDobSetup({ ...live, kette: r.kette, gegenBos: 'historie' });
    const dob = res.rejected.find(s => s.direction === 'short' && s.ob1.startTime === B('2026-12-14', '03:45') && s.ob2.startTime === B('2026-12-14', '14:00'));
    expect(dob).toMatchObject({ dobZeit: B('2026-12-14', '14:33'), reason: 'm5Bos' });
  });
  it('die Suche läuft vom DOB aus weiter; der BOS 15:15 (Pivot 14:45 gebrochen) kommt, einen Entry gibt es in keiner Variante (Spec: BOS-OB 15:15 nie abgeholt)', () => {
    for (const gegenBos of ['historie', 'A', 'B']) {
      const s = tag('2026-12-14', gegenBos);
      expect(entries(s).filter(([d]) => d === 'short')).toEqual([]);
      // Stand Tagesende: die Engulfing 15:50 am OB 15:25 nach dem BOS scheitert am Entry-OB (nur der BOS-OB 15:15 zählt).
      const ende = checkLqSweepDobSetup({ ...dobLiveWindowInput(dobGridInputAt(s.grid, Math.min(B('2026-12-14', '00:00') + 86400, s.k.dataEnd), 2 * 86400)), kette: s.kette, gegenBos });
      expect(ende.rejected.find(x => x.direction === 'short' && x.ob1.startTime === B('2026-12-14', '03:45') && x.ob2.startTime === B('2026-12-14', '14:00'))?.gruende).toContainEqual({ entryTime: B('2026-12-14', '15:50'), obStart: B('2026-12-14', '15:25'), reason: 'entryOb' });
    }
    const res = tradeSetup3LqSweep(r.kette(B('2026-12-14', '15:50')), { asOf: B('2026-12-14', '15:50'), direction: 'short', entryPrice: 3693.81,
      entryOb: { startTime: B('2026-12-14', '15:25'), istOb2: false },
      pair: { ob1: { top: 3722.81, bottom: 3717.29 }, ob1RetestZeit: B('2026-12-14', '13:52'), ob2StartTime: B('2026-12-14', '14:00'), ob2RecognizedAt: B('2026-12-14', '14:10'), recognizedAt: B('2026-12-14', '14:33') } });
    expect(res.bos).toMatchObject({ zeit: B('2026-12-14', '15:15'), level: { zeit: B('2026-12-14', '14:45') } });
  });
});

describe('LQ-Sweep + DOB vom DOB aus: Gegen-BOS-Varianten', () => {
  it('Gold-Short 14.05. Entry 16:24: Treffer mit Historien-BOS (= v7) und B; unter A kein Trade (der Rücklauf hat den Schenkel per Gegen-BOS-1 gedreht)', () => {
    const short1624 = ['short', B('2026-05-14', '16:24')];
    expect(entries(tag('2026-05-14', 'historie'))).toContainEqual(short1624);
    expect(entries(tag('2026-05-14', 'B'))).toContainEqual(short1624);
    expect(entries(tag('2026-05-14', 'A'))).not.toContainEqual(short1624);
  });
  it('Gold-Long 06.05. 18:03 (drei Gegen-BOS): nur mit Historien-BOS ein Entry, unter A und B nicht', () => {
    const long1803 = ['long', B('2026-05-06', '18:03')];
    expect(entries(tag('2026-05-06', 'historie'))).toContainEqual(long1803);
    for (const gegenBos of ['A', 'B']) expect(entries(tag('2026-05-06', gegenBos))).not.toContainEqual(long1803);
    // Unter A und B scheitert der Kandidat 18:03 am DOB des v7-Trades am internen M5-BOS (ein zweites Long-DOB scheitert schon am OB1-Retest).
    for (const gegenBos of ['A', 'B']) {
      const s = tag('2026-05-06', gegenBos);
      const res = checkLqSweepDobSetup({ ...dobLiveWindowInput(dobGridInputAt(s.grid, B('2026-05-06', '18:05'), 2 * 86400)), kette: s.kette, gegenBos });
      expect(res.rejected.flatMap(x => x.direction === 'long' ? x.gruende.filter(g => g.entryTime === long1803[1]) : []).map(g => g.reason)).toContain('m5Bos');
    }
  });
  it('Positivfall unter A und B: Gold-Short 12.05. Entry 15:25 (wie v7) und 15:47 (neu, zweites DOB)', () => {
    for (const gegenBos of ['A', 'B']) expect(entries(tag('2026-05-12', gegenBos)).filter(([d]) => d === 'short'))
      .toEqual([['short', B('2026-05-12', '15:25')], ['short', B('2026-05-12', '15:47')]]);
  });
  it('unbekannte Variante wirft', () => {
    const k = analyzeChain(replayDaten({ instrument: 'XAUUSD', '5m': fix.tage['2026-05-14']['5m'] }, B('2026-05-14', '16:24')), { internEbenen: ['M5'] });
    expect(() => tradeSetup3LqSweep(k, { asOf: 0, direction: 'short', entryPrice: 1, pair: { ob1: { top: 2, bottom: 1 } }, entryOb: {}, gegenBos: 'C' })).toThrow(/gegenBos/);
  });
});

describe('LQ-Sweep + DOB vom DOB aus: Live-Tauglichkeit', () => {
  it('das Raster über jeden M5-Schluss (Watcher-Takt, Memo über die Schritte) und ein einzelner Aufruf am Tagesende ohne Memo liefern dieselben Entries', () => {
    for (const gegenBos of ['historie', 'B']) {
      const r = tag('2026-05-14', gegenBos), at = Math.min(B('2026-05-14', '00:00') + 86400, r.k.dataEnd);
      const einmal = checkLqSweepDobSetup({ ...dobLiveWindowInput(dobGridInputAt(r.grid, at, 2 * 86400)), kette: r.kette, gegenBos });
      expect(einmal.setups.map(s => [s.direction, s.entryTime]).sort((a, b) => a[1] - b[1])).toEqual(entries(r));
    }
  });
});
