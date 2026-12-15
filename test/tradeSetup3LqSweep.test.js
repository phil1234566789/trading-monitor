// Spezifikationstest Trade-Setup 3.0, Setup „LQ-Sweep + DOB“: der Mustertrade Gold-Short 14.12.2026, Entry 15:50 (3693,81), muss Treffer
// sein. Nie aufweichen. Zeiten Berlin (MEZ, +01:00). Kerzen: XAUUSD aus forex_candles, 4H/1H ab 02.01., M5 ab 09.12.
// DOB-Paar und Entry-OB sind die Werte der DOB-Erkennung mit Stand am Entry (src/tradeSetup3LqSweep.js liefert sie in der Suche).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, tradeSetup3LqSweep, TRADE_SETUP_3_LQ_BEDINGUNGEN, detectOrderBlocks, orderBlockRecognitionTimes } from '../src/chartTechnik/index.ts';
import { obMinimum } from '../src/instrumentConfig.js';
import { tradeSetup3LqSweepTrades } from '../src/tradeSetup3LqSweepAuswahl.js';
import { lsReaktionZu } from '../src/tradeSetup3LqSweep.js';
import { replayDaten } from './helpers/replay.js';

const d = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-12-14-lq.json', import.meta.url)));
const B = s => Date.parse(`2026-12-${s}+01:00`) / 1000;
const kette = t => analyzeChain(replayDaten(d, B(t)), { internEbenen: ['4H', '1H', 'M5'] });
// DOB: OB1 03:45 (Retest 13:52), OB2 14:00 (erkannt 14:10); das Paar entsteht 14:33 an der M1-Engulfing von OB2.
const pair = { ob1RetestZeit: B('14T13:52'), ob2RecognizedAt: B('14T14:10'), recognizedAt: B('14T14:33') };
// M5-OBs in Trade-Richtung mit Stand T, wie die Suche sie der Lib reicht (src/tradeSetup3LqSweep.js).
const obsZu = (m5, T, dir) => {
  const c = m5.filter(k => k.time + 300 <= T), erkannt = orderBlockRecognitionTimes(c, '5m');
  return detectOrderBlocks(c, '5m', true, obMinimum('XAUUSD', '5m')).filter(o => o.dir === dir && erkannt.get(o.startTime) <= T)
    .map(o => ({ startTime: o.startTime, top: o.top, bottom: o.bottom, recognizedAt: erkannt.get(o.startTime) }));
};
const stand = (t, entryOb, extra = {}) => tradeSetup3LqSweep(kette(t), { asOf: B(t), direction: 'short', entryPrice: 3693.81, pair,
  entryOb, obs: obsZu(d['5m'], B(t), -1), lsReaktion: lsReaktionZu(d['5m'].filter(k => k.time + 300 <= B(t)), 'XAUUSD'), ...extra });

describe('Trade-Setup 3.0 LQ-Sweep + DOB: Bedingungen am Entry', () => {
  it('Mustertrade Gold-Short 14.12. 15:50: Treffer, Entry am ersten neuen M5-OB (15:25) nach dem BOS', () => {
    const r = stand('14T15:50', { startTime: B('14T15:25'), istOb2: false });
    expect(r.ok).toMatchObject(Object.fromEntries(TRADE_SETUP_3_LQ_BEDINGUNGEN.map(k => [k, true])));
    expect(r.treffer).toBe(true);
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

  // Der BOS-OB 15:15 (3704,03–3706,29) wird nie abgeholt, also der frischeste: 15:30 und 15:25 entstehen Kerze auf Kerze, der obere ist 15:25.
  it('Entry-OB nach dem BOS: BOS-OB nicht abgeholt → frischester, von zwei direkt aufeinanderfolgenden der obere (15:25, nicht 15:30)', () => {
    const r = stand('14T15:50', { startTime: B('14T15:25'), istOb2: false });
    expect(r.entryObSoll).toEqual({ art: 'frisch', startTime: B('14T15:25'), bosOb: B('14T15:15'), abgeholt: false });
    expect(r.entryObArt).toBe('frisch');
    expect(stand('14T15:50', { startTime: B('14T15:30'), istOb2: false }).ok.entryOb).toBe(false);
    expect(stand('14T15:50', { startTime: B('14T14:00'), istOb2: true }).ok.entryOb).toBe(false);
    // Der BOS-OB selbst wäre immer Entry-OB (hier ohne Retest, also ohne Entry).
    expect(stand('14T15:50', { startTime: B('14T15:15'), istOb2: false }).ok.entryOb).toBe(true);
  });

  it('als Long gespiegelt kein Treffer', () => {
    const r = tradeSetup3LqSweep(kette('14T15:50'), { asOf: B('14T15:50'), direction: 'long', entryPrice: 3693.81, pair, entryOb: { startTime: B('14T15:25'), istOb2: false },
      lsReaktion: lsReaktionZu(d['5m'].filter(k => k.time + 300 <= B('14T15:50')), 'XAUUSD') });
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
    return tradeSetup3LqSweep(chain, { asOf: T, direction: 'short', entryPrice, pair, entryOb, obs: obsZu(m5, T, -1), lsReaktion: lsReaktionZu(m5.filter(k => k.time + 300 <= T), 'XAUUSD') });
  };

  it('14.09. Entry 10:08: der LS 06:25 ist seit 07:35 tot, kein Sweep, kein Treffer', () => {
    const r = fall('09-14', '10:08', 4314.52, { ob1RetestZeit: 1789365600, ob2RecognizedAt: 1789366800, recognizedAt: 1789366980 }, { startTime: 1789372200, istOb2: false });
    expect(r.ok.sweep).toBe(false);
    expect(r.ls).toBeNull();
    expect(r.treffer).toBe(false);
  });

  it('09.06. Entry 21:34: der LS 18:35 ist seit dem Schluss der Kerze 20:15 tot, kein Treffer', () => {
    const r = fall('06-09', '21:34', 4258.01, { ob1RetestZeit: 1781029200, ob2RecognizedAt: 1781031000, recognizedAt: 1781031660 }, { startTime: 1781032500, istOb2: false });
    expect(r.ok.sweep).toBe(false);
    expect(r.treffer).toBe(false);
  });

  // 14.05.: BOS-OB 15:15 (4700,85–4704,78, Philips Pin), danach 15:25 und 15:30 Kerze auf Kerze. Zum Entry 15:52 ist der BOS-OB noch nicht
  // abgeholt (erst 16:20), die Lage gleicht dem Mustertrade: frischester, der obere = 15:25.
  const pair1405 = { ob1RetestZeit: 1778762100, ob2RecognizedAt: 1778763000, recognizedAt: 1778763120 };
  it('14.05. Entry 15:52: BOS-OB noch nicht abgeholt → Entry-OB 15:25 wie beim Mustertrade', () => {
    const r = fall('05-14', '15:52', 4684.98, pair1405, { startTime: Z('05-14T15:25'), istOb2: false });
    expect(r.entryObSoll).toEqual({ art: 'frisch', startTime: Z('05-14T15:25'), bosOb: Z('05-14T15:15'), abgeholt: false });
    // Der Sweep ist nach der LS-Reaktion IN (Philip: korrekter Sweep, TS2.0 erkennt ihn): Level 10:35, Touch 14:20, Extrem 14:35.
    expect(r.ls).toMatchObject({ zeit: Z('05-14T10:35'), preis: 4706.62, sweepZeit: Z('05-14T14:20') });
    expect(r.extrem).toEqual({ zeit: Z('05-14T14:35'), preis: 4710.04 });
    expect(r.lsReaktion.status).toBe('in');
    expect(r.treffer).toBe(true);
  });
  it('14.05. Entry 16:24 am BOS-OB 15:15: bis zu seinem Retest hat der interne M5-Schenkel nach oben gedreht, kein Treffer', () => {
    const r = fall('05-14', '16:24', 4696.12, pair1405, { startTime: Z('05-14T15:15'), istOb2: false });
    expect(r).toMatchObject({ m5Intern: 'up', bos: null, treffer: false });
    expect(r.ok).toMatchObject({ sweep: true, extremHaelt: true, m5Bos: false, m5Intern: false });
  });
  // Philips Erwartung zum 14.05. (Pin: „der richtige entry, weil er das interne BOS auslöst“): nur der Entry am BOS-OB, nicht der um 15:52.
  // Kausal ist 15:52 vom Mustertrade nicht zu unterscheiden; offen, bis Philip entscheidet, woran man „wird nicht abgeholt“ am Entry erkennt.
  it.todo('14.05.: kein Entry 15:52 am OB 15:25, nur 16:24 am BOS-OB');


  it('ein Entry = ein Trade, Treffer aus den gespeicherten Bedingungen', () => {
    const zeile = (stopPrice, treffer = true) => ({ direction: 'short', entryTime: 1, entryPrice: 10, stopPrice, treffer });
    expect(tradeSetup3LqSweepTrades([zeile(12), zeile(13), zeile(14, false)]).map(t => t.stopPrice)).toEqual([13]);
    // Ein DOB trägt nur seinen ersten Entry.
    const amPaar = (entryTime, ob2) => ({ ...zeile(12), entryTime, ob1: { startTime: 100 }, ob2: { startTime: ob2 } });
    expect(tradeSetup3LqSweepTrades([amPaar(5, 200), amPaar(9, 200), amPaar(9, 300)]).map(t => [t.entryTime, t.ob2.startTime])).toEqual([[5, 200], [9, 300]]);
  });
});
