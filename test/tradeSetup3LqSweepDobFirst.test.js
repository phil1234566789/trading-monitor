// Trade-Setup 3.0 „LQ-Sweep + DOB“ vom DOB aus (src/tradeSetup3LqSweep.js checkLqSweepDobSetup) über denselben Weg wie der Lauf
// dob-lq-sweep-v8 (scripts/dobTradeSetupsFill.mjs): tradeSetup3Suche-Kette, Raster jeder M5-Schluss, dobLiveWindowInput.
// Gegen-BOS-Regel B (Philip „yo B“). Kerzen: XAUUSD M1/M5/M15 je Tag aus dem Kerzen-Cache, 4H/1H aus der 14.12.-Fixture. Zeiten Berlin.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { tradeSetup3LqSweep } from '../src/chartTechnik/index.ts';
import { tradeSetup3Suche } from '../src/tradeSetup3.js';
import { checkLqSweepDobSetup } from '../src/tradeSetup3LqSweep.js';
import { dobLiveWindowInput } from '../src/chartTechnik/index.ts';
import { collectDobSetups } from '../scripts/dobSetupGrid.mjs';
import { dobGridInputAt } from '../src/chartTechnik/index.ts';

const htf = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-12-14-lq.json', import.meta.url)));
const fix = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-lq-dob-first.json', import.meta.url)));
const B = (tag, hhmm) => Date.parse(`${tag}T${hhmm}:00${tag < '2026-10-25' ? '+02:00' : '+01:00'}`) / 1000;

// Ein Berliner Tag im Raster (Gegen-BOS-Regel B), je Tag einmal gerechnet.
const tage = new Map();
const tag = t => tage.get(t) ?? tage.set(t, rechneTag(t)).get(t);
function rechneTag(t) {
  const k = tradeSetup3Suche({ symbol: 'XAUUSD', sessions: fix.sessions, candles: { ...fix.tage[t], '1h': htf['1h'], '4h': htf['4h'] } });
  const ketten = new Map(), memo = new Map(), kette = asOf => ketten.get(asOf) ?? ketten.set(asOf, k.kette(asOf)).get(asOf);
  const grid = { symbol: 'XAUUSD', m5All: k.m5Marked, m5Marked: k.m5Marked, m1Marked: k.m1Marked };
  const check = live => checkLqSweepDobSetup({ ...live, kette, dob: k.dob, memo });
  const { setups } = collectDobSetups(grid, { startSec: B(t, '00:00'), dataEnd: B(t, '00:00') + 86400, dobLiveWindowInput, checkDobTradeSetup: check });
  return { k, grid, check, kette, ketten, trades: [...setups.values()] };
}
const entries = r => r.trades.map(s => [s.direction, s.entryTime]).sort((a, b) => a[1] - b[1]);

const ende = (s, t) => checkLqSweepDobSetup({ ...dobLiveWindowInput(dobGridInputAt(s.grid, t, 2 * 86400)), kette: s.kette, dob: s.k.dob });

describe('LQ-Sweep + DOB vom DOB aus: Musterbeispiel Gold-Short 14.12.', () => {
  const r = tag('2026-12-14');
  const dob1412 = x => x.direction === 'short' && x.ob1.startTime === B('2026-12-14', '03:45') && x.ob2.startTime === B('2026-12-14', '14:00');
  it('das DOB (OB1 03:45, OB2 14:00) entsteht 14:33, dort ist kein Entry: kein interner M5-BOS', () => {
    expect(ende(r, B('2026-12-14', '14:35')).rejected.find(dob1412)).toMatchObject({ dobZeit: B('2026-12-14', '14:33'), reason: 'm5Bos' });
  });
  it('die Suche läuft vom DOB aus weiter; der BOS 15:15 (Pivot 14:45 gebrochen) kommt, Entry 15:50 am OB 15:25', () => {
    expect(entries(r).filter(([d]) => d === 'short')).toEqual([['short', B('2026-12-14', '15:50')]]);
    // Die BOS-Kerze 15:15 ist kein OB (FVG zu klein), also zählt der erste OB nach dem BOS.
    expect(ende(r, Math.min(B('2026-12-14', '00:00') + 86400, r.k.dataEnd)).setups.find(dob1412))
      .toMatchObject({ entryTime: B('2026-12-14', '15:50'), entryObArt: 'nachBos', bosOb: null, entryOb: { startTime: B('2026-12-14', '15:25') } });
    const res = tradeSetup3LqSweep(r.kette(B('2026-12-14', '15:50')), { asOf: B('2026-12-14', '15:50'), direction: 'short', entryPrice: 3693.81,
      entryOb: { startTime: B('2026-12-14', '15:25'), istOb2: false },
      pair: { ob1: { top: 3722.81, bottom: 3717.29 }, ob1RetestZeit: B('2026-12-14', '13:52'), ob2StartTime: B('2026-12-14', '14:00'), ob2RecognizedAt: B('2026-12-14', '14:10'), recognizedAt: B('2026-12-14', '14:33') } });
    expect(res.bos).toMatchObject({ zeit: B('2026-12-14', '15:15'), level: { zeit: B('2026-12-14', '14:45') } });
  });
});

describe('LQ-Sweep + DOB vom DOB aus: Gegen-BOS-Regel B', () => {
  it('Gold-Short 14.05. Entry 16:24 (= v7): Treffer, der Gegen-BOS-1 im Rücklauf setzt nicht zurück', () => {
    expect(entries(tag('2026-05-14'))).toContainEqual(['short', B('2026-05-14', '16:24')]);
  });
  it('Gold-Long 06.05. 18:03 (v7, drei Gegen-BOS): kein Entry, der Kandidat scheitert am internen M5-BOS', () => {
    const long1803 = ['long', B('2026-05-06', '18:03')], s = tag('2026-05-06');
    expect(entries(s)).not.toContainEqual(long1803);
    expect(ende(s, B('2026-05-06', '18:05')).rejected.flatMap(x => x.direction === 'long' ? x.gruende.filter(g => g.entryTime === long1803[1]) : []).map(g => g.reason)).toContain('m5Bos');
  });
  // Philip am Pin dieses Trades, 19.12.2026: „sperrt den früheren Entry-OB, WENN es ein hinteres (oberen) weiteren entry-ob gibt UND eine FVG
  // zwischen beiden möglichen Entry-OBs gibt“. Der hintere ist der OB 15:00 (4700,40–4711,44).
  it('Gold-Short 12.05.: 15:47 ist Trade (Positivfall), 15:25 am früheren Entry-OB ist durch die offene FVG gesperrt', () => {
    expect(entries(tag('2026-05-12')).filter(([d]) => d === 'short')).toEqual([['short', B('2026-05-12', '15:47')]]);
  });
});

describe('LQ-Sweep + DOB vom DOB aus: Kraftquelle einmal je DOB', () => {
  it('ein DOB ohne Kraftquelle mit Stand Entstehen wird ohne Entry-Kandidaten abgelehnt, mit dem fehlenden Teil der Kraftquelle als Grund', () => {
    const s = tag('2026-05-06'), res = ende(s, Math.min(B('2026-05-06', '00:00') + 86400, s.k.dataEnd));
    const ohne = res.rejected.filter(x => x.kandidaten === 0 && x.gruende.length === 0);
    expect(ohne.length).toBeGreaterThan(0);
    for (const x of ohne) expect(['sweep', 'ob1Retest', 'lsReaktion']).toContain(x.reason);
  });
  it('Ketten-Zähler: je DOB eine Kette (Stand Entstehen), dazu eine je beurteiltem Kandidat; DOBs ohne Kraftquelle bauen keine weitere', () => {
    const r = tag('2026-12-14'), asOf = [], kette = t => { asOf.push(t); return r.kette(t); };
    const res = checkLqSweepDobSetup({ ...dobLiveWindowInput(dobGridInputAt(r.grid, Math.min(B('2026-12-14', '00:00') + 86400, r.k.dataEnd), 2 * 86400)), kette, dob: r.k.dob });
    const ohne = res.rejected.filter(x => x.kandidaten === 0), beurteilt = res.rejected.flatMap(x => x.gruende.filter(g => g.reason !== 'entryObGeometrie'));
    expect(res.setups.map(s => s.entryTime)).toEqual([B('2026-12-14', '15:50')]);
    expect(ohne.length).toBeGreaterThan(0);
    // Der Treffer selbst: eine Kette beim Entstehen 14:33, dann je Kandidat 14:33 (OB2), 14:36 und 15:50.
    expect(asOf.filter(t => t >= B('2026-12-14', '14:33') && t <= B('2026-12-14', '15:50')))
      .toEqual(['14:33', '14:33', '14:36', '15:50'].map(u => B('2026-12-14', u)));
    expect(asOf.length).toBe(res.rejected.length + beurteilt.length + 4);
  });
  it('Zeilen-ID je Retest-Variante des Paars (wie das Memo): das Raster überschreibt keine frühere Variante', () => {
    const r = tag('2026-12-14'), res = ende(r, Math.min(B('2026-12-14', '00:00') + 86400, r.k.dataEnd));
    for (const x of [...res.setups, ...res.rejected]) expect(x.id).toBe(`${x.pairId}:${x.ob1RetestZeit}:lq`);
  });
});

describe('LQ-Sweep + DOB vom DOB aus: Live-Tauglichkeit', () => {
  it('das Raster über jeden M5-Schluss (Watcher-Takt, Memo über die Schritte) und ein einzelner Aufruf am Tagesende ohne Memo liefern dieselben Entries', () => {
    const r = tag('2026-05-14');
    expect(ende(r, Math.min(B('2026-05-14', '00:00') + 86400, r.k.dataEnd)).setups.map(s => [s.direction, s.entryTime]).sort((a, b) => a[1] - b[1])).toEqual(entries(r));
  });
});
