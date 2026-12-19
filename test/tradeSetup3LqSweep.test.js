// Spezifikationstest Trade-Setup 3.0, Setup „LQ-Sweep + DOB“. Mustertrade Gold-Short 14.12.2026, Entry 15:50 am OB 15:25: Die BOS-Kerze 15:15
// ist kein OB (Philip: „FVG zu klein“), also zählt der erste OB nach dem BOS („das hier ist der korrekte entry OB“). Zeiten Berlin (MEZ, +01:00). Kerzen: XAUUSD aus forex_candles, 4H/1H ab 02.01., M5 ab 09.12.
// DOB-Paar und Entry-OB sind die Werte der DOB-Erkennung mit Stand am Entry (src/tradeSetup3LqSweep.js liefert sie in der Suche).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, strukturAnalyse, tradeSetup3LqSweep, TRADE_SETUP_3_LQ_BEDINGUNGEN, detectOrderBlocks, orderBlockRecognitionTimes } from '../src/chartTechnik/index.ts';
import { obMinimum } from '../src/instrumentConfig.js';
import { tradeSetup3LqSweepTrades } from '../src/tradeSetup3LqSweepAuswahl.js';
import { replayDaten } from './helpers/replay.js';

const d = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-12-14-lq.json', import.meta.url)));
const B = s => Date.parse(`2026-12-${s}+01:00`) / 1000;
const kette = t => analyzeChain(replayDaten(d, B(t)), { internEbenen: ['4H', '1H', 'M5'] });
// DOB: OB1 03:45 (Retest 13:52), OB2 14:00 (erkannt 14:10); das Paar entsteht 14:33 an der M1-Engulfing von OB2.
const pair = { ob1: { top: 3722.81, bottom: 3717.29 }, ob1RetestZeit: B('14T13:52'), ob2StartTime: B('14T14:00'), ob2RecognizedAt: B('14T14:10'), recognizedAt: B('14T14:33') };
// M5-OBs in Trade-Richtung mit Stand T, wie die Suche sie der Lib reicht (src/tradeSetup3LqSweep.js).
const obsZu = (m5, T, dir) => {
  const c = m5.filter(k => k.time + 300 <= T), erkannt = orderBlockRecognitionTimes(c, '5m');
  return detectOrderBlocks(c, '5m', true, obMinimum('XAUUSD', '5m')).filter(o => o.dir === dir && erkannt.get(o.startTime) <= T)
    .map(o => ({ startTime: o.startTime, top: o.top, bottom: o.bottom, recognizedAt: erkannt.get(o.startTime) }));
};
const stand = (t, entryOb, extra = {}) => tradeSetup3LqSweep(kette(t), { asOf: B(t), direction: 'short', entryPrice: 3693.81, pair,
  entryOb, obs: obsZu(d['5m'], B(t), -1), ...extra });

describe('Trade-Setup 3.0 LQ-Sweep + DOB: Bedingungen am Entry', () => {
  it('Mustertrade Gold-Short 14.12. 15:50: alle Bedingungen stimmen, Entry am OB 15:25 (die BOS-Kerze 15:15 ist kein OB, FVG zu klein)', () => {
    const r = stand('14T15:50', { startTime: B('14T15:25'), istOb2: false });
    expect(r.ok).toMatchObject(Object.fromEntries(TRADE_SETUP_3_LQ_BEDINGUNGEN.map(k => [k, true])));
    expect(r).toMatchObject({ bosOb: null, entryObArt: 'nachBos', treffer: true });
    // Kraftquelle: M5-LS Hoch 08:00 (3716,27), geholt 13:50; Sweep-Extrem 3718,09.
    expect(r.ls).toMatchObject({ typ: 'high', zeit: B('14T08:00'), preis: 3716.27, sweepZeit: B('14T13:50') });
    expect(r.extrem).toEqual({ zeit: B('14T13:50'), preis: 3718.09 });
    expect(r.lsReaktion).toMatchObject({ status: 'in' });
    // Entry-Bestätigung: BOS-1 abwärts, Level 3703,11 (Tief 14:45), gebrochen 15:15, also nach dem DOB.
    expect(r.bos).toMatchObject({ nr: 1, zeit: B('14T15:15'), level: { zeit: B('14T14:45'), preis: 3703.11 } });
    expect(r.bosVorDob).toBe(false);
    expect(r.m5Protected).toBe(3662.49);
  });

  it('Trends des Mustertrades: M5 Swing und intern abwärts, 1H intern abwärts, 1H Swing aufwärts (nur Merkmal)', () => {
    const r = stand('14T15:50', { startTime: B('14T15:25'), istOb2: false });
    expect(r).toMatchObject({ m5Trend: 'down', m5Intern: 'down', h1Trend: 'up', h1Intern: 'down' });
    expect(r.ok.h1Swing).toBe(false);
    expect(TRADE_SETUP_3_LQ_BEDINGUNGEN).not.toContain('h1Swing');
  });

  it('kein interner M5-BOS, kein Entry: die Engulfing an OB2 um 14:33 zählt nicht', () => {
    const r = stand('14T14:33', { startTime: B('14T14:00'), istOb2: true }, { entryPrice: 3706.15 });
    expect(r.ok).toMatchObject({ sweep: true, ob1Retest: true, extremHaelt: true, m5Bos: false, entryOb: false });
    expect(r.treffer).toBe(false);
  });

  it('Entry-OB nach dem BOS: ohne BOS-OB nur der erste danach (15:25); 15:15 und 15:30 sind keine OBs (FVG zu klein), OB2 liegt davor', () => {
    expect(stand('14T15:50', { startTime: B('14T15:25'), istOb2: false }).ok.entryOb).toBe(true);
    expect(obsZu(d['5m'], B('14T15:50'), -1).map(o => o.startTime).filter(t => t >= B('14T15:15'))).toEqual([B('14T15:25')]);
    expect(stand('14T15:50', { startTime: B('14T15:15'), istOb2: false }).ok.entryOb).toBe(false);
    expect(stand('14T15:50', { startTime: B('14T15:30'), istOb2: false }).ok.entryOb).toBe(false);
    expect(stand('14T15:50', { startTime: B('14T14:00'), istOb2: true }).ok.entryOb).toBe(false);
  });

  it('als Long gespiegelt kein Treffer', () => {
    const r = tradeSetup3LqSweep(kette('14T15:50'), { asOf: B('14T15:50'), direction: 'long', entryPrice: 3693.81, pair, entryOb: { startTime: B('14T15:25'), istOb2: false } });
    expect(r.treffer).toBe(false);
  });
});

// Philips Durchsicht von Lauf v5 (Gold-Short, Zeiten Berlin MESZ). Paar und Entry-OB sind die Werte der damaligen Treffer-Zeilen.
describe('Trade-Setup 3.0 LQ-Sweep + DOB: tote Sweeps und Entry-OB aus Philips Durchsicht', () => {
  const faelle = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-lq-faelle-m5.json', import.meta.url)));
  const Z = s => Date.parse(`2026-${s}+02:00`) / 1000;
  const fall = (tag, t, entryPrice, pair, entryOb) => {
    const T = Z(`${tag}T${t}`), m5 = faelle[`2026-${tag}`];
    const chain = analyzeChain(replayDaten({ ...d, '5m': m5 }, T), { internEbenen: ['4H', '1H', 'M5'] });
    return tradeSetup3LqSweep(chain, { asOf: T, direction: 'short', entryPrice, pair, entryOb, obs: obsZu(m5, T, -1) });
  };

  it('14.09. Entry 10:08: das Level 06:25 ist seit 07:35 tot, kein LS trägt, kein Treffer', () => {
    const r = fall('09-14', '10:08', 4314.52, { ob1: { top: 4348.05, bottom: 4337.99 }, ob1RetestZeit: 1789365600, ob2StartTime: 1789366200, ob2RecognizedAt: 1789366800, recognizedAt: 1789366980 }, { startTime: 1789372200, istOb2: false });
    // Das Hoch 10.09. 12:15 ist weiter LS, der OB1-Retest liegt aber nicht in seiner Sweep-Bewegung.
    expect(r.ok.ob1Retest).toBe(false);
    expect(r.ls).toBeNull();
    const T = Z('09-14T10:08'), chain = analyzeChain(replayDaten({ ...d, '5m': faelle['2026-09-14'] }, T), { internEbenen: ['4H', '1H', 'M5'] });
    expect(strukturAnalyse(chain, { tf: 'M5', asOf: T }).ls.some(l => l.zeit === Z('09-14T06:25'))).toBe(false);
    expect(r.treffer).toBe(false);
  });

  it('09.06. Entry 21:34: der LS 18:35 ist OUT (die Kerze 19:40 bricht sein Sweep-Extrem vor dem Umkehr-OB), kein LS trägt, kein Treffer', () => {
    const r = fall('06-09', '21:34', 4258.01, { ob1: { top: 4284.92, bottom: 4270.81 }, ob1RetestZeit: 1781029200, ob2StartTime: 1781030400, ob2RecognizedAt: 1781031000, recognizedAt: 1781031660 }, { startTime: 1781032500, istOb2: false });
    // Das Hoch 08.06. 02:25 (geholt 15:45) ist LS, der OB1-Retest liegt aber nicht in seiner Sweep-Bewegung.
    expect(r.ok.ob1Retest).toBe(false);
    expect(r.ls).toBeNull();
    const T = Z('06-09T21:34'), chain = analyzeChain(replayDaten({ ...d, '5m': faelle['2026-06-09'] }, T), { internEbenen: ['4H', '1H', 'M5'] });
    expect(strukturAnalyse(chain, { tf: 'M5', asOf: T }).ls.some(l => l.zeit === Z('06-09T18:35'))).toBe(false);
    expect(r.treffer).toBe(false);
  });

  // 14.05.: BOS-OB 15:15 (4700,85–4704,78, Philips Pin), Retest durch die Kerze 16:20, Entry 16:24 an der M1-Engulfing, SL 4704,78.
  // Der Sweep ist nach der LS-Reaktion IN (Philip: korrekter Sweep, TS2.0 erkennt ihn): Level 10:35, Touch 14:20, Extrem 14:35.
  const pair1405 = { ob1: { top: 4718.65, bottom: 4709.99 }, ob1RetestZeit: 1778762100, ob2StartTime: 1778762400, ob2RecognizedAt: 1778763000, recognizedAt: 1778763120 };
  it('14.05. Entry 16:24 am BOS-OB 15:15: Treffer, auch wenn der Rücklauf den internen M5-Schenkel gedreht hat', () => {
    const r = fall('05-14', '16:24', 4696.12, pair1405, { startTime: Z('05-14T15:15'), istOb2: false });
    expect(r.ls).toMatchObject({ zeit: Z('05-14T10:35'), preis: 4706.62, sweepZeit: Z('05-14T14:20') });
    expect(r.extrem).toEqual({ zeit: Z('05-14T14:35'), preis: 4710.04 });
    expect(r.lsReaktion.status).toBe('in');
    expect(r.bos).toMatchObject({ zeit: Z('05-14T15:15'), level: { preis: 4696.01 } });
    expect(r).toMatchObject({ m5Intern: 'up', entryObArt: 'bos', treffer: true });
  });
  it('14.05. Entry 15:52 am OB 15:25: kein Entry-OB, kein Treffer', () => {
    const r = fall('05-14', '15:52', 4684.98, pair1405, { startTime: Z('05-14T15:25'), istOb2: false });
    expect(r.ok.entryOb).toBe(false);
    expect(r.treffer).toBe(false);
  });

  it('ein Entry = ein Trade, Treffer aus den gespeicherten Bedingungen', () => {
    const zeile = (stopPrice, treffer = true) => ({ direction: 'short', entryTime: 1, entryPrice: 10, stopPrice, treffer });
    expect(tradeSetup3LqSweepTrades([zeile(12), zeile(13), zeile(14, false)]).map(t => t.stopPrice)).toEqual([13]);
    // Ein DOB trägt nur seinen ersten Entry.
    const amPaar = (entryTime, ob2) => ({ ...zeile(12), entryTime, ob1: { startTime: 100 }, ob2: { startTime: ob2 } });
    expect(tradeSetup3LqSweepTrades([amPaar(5, 200), amPaar(9, 200), amPaar(9, 300)]).map(t => [t.entryTime, t.ob2.startTime])).toEqual([[5, 200], [9, 300]]);
  });
});
