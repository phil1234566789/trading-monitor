// Spezifikationstest Trade-Setup 3.0, Setup „LQ-Sweep + DOB“: der Mustertrade Gold-Short 14.12.2026, Entry 15:50 (3693,81), muss Treffer
// sein. Nie aufweichen. Zeiten Berlin (MEZ, +01:00). Kerzen: XAUUSD aus forex_candles, 4H/1H ab 02.01., M5 ab 09.12.
// DOB-Paar und Entry-OB sind die Werte der DOB-Erkennung mit Stand am Entry (src/tradeSetup3LqSweep.js liefert sie in der Suche).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, tradeSetup3LqSweep, TRADE_SETUP_3_LQ_BEDINGUNGEN } from '../src/chartTechnik/index.ts';
import { tradeSetup3LqSweepTrades } from '../src/tradeSetup3LqSweepAuswahl.js';
import { replayDaten } from './helpers/replay.js';

const d = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-12-14-lq.json', import.meta.url)));
const B = s => Date.parse(`2026-12-${s}+01:00`) / 1000;
const kette = t => analyzeChain(replayDaten(d, B(t)), { internEbenen: ['4H', '1H', 'M5'] });
// DOB: OB1 03:45 (Retest 13:52), OB2 14:00 (erkannt 14:10); das Paar entsteht 14:33 an der M1-Engulfing von OB2.
const pair = { ob1RetestZeit: B('14T13:52'), ob2RecognizedAt: B('14T14:10'), recognizedAt: B('14T14:33') };
const shortObs = ['14T13:55', '14T14:00', '14T14:10', '14T15:00', '14T15:15', '14T15:25', '14T15:30'].map(B);
const stand = (t, entryOb, extra = {}) => tradeSetup3LqSweep(kette(t), { asOf: B(t), direction: 'short', entryPrice: 3693.81, pair,
  entryOb, obStarts: shortObs.filter(s => s + 600 <= B(t)), ...extra });

describe('Trade-Setup 3.0 LQ-Sweep + DOB: Bedingungen am Entry', () => {
  it('Mustertrade Gold-Short 14.12. 15:50: Treffer, Entry am ersten neuen M5-OB (15:25) nach dem BOS', () => {
    const r = stand('14T15:50', { startTime: B('14T15:25'), istOb2: false });
    expect(r.ok).toMatchObject(Object.fromEntries(TRADE_SETUP_3_LQ_BEDINGUNGEN.map(k => [k, true])));
    expect(r.treffer).toBe(true);
    // Kraftquelle: M5-LS Hoch 08:00 (3716,27), geholt 13:50; Sweep-Extrem 3718,09.
    expect(r.ls).toMatchObject({ typ: 'high', zeit: B('14T08:00'), preis: 3716.27, sweepZeit: B('14T13:50') });
    expect(r.extrem).toEqual({ zeit: B('14T13:50'), preis: 3718.09 });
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

  it('nur der erste neue M5-OB nach dem BOS: der OB 15:30 mit derselben Engulfing ist kein Entry-OB, OB2 nach spätem BOS auch nicht', () => {
    expect(stand('14T15:50', { startTime: B('14T15:30'), istOb2: false }).ok.entryOb).toBe(false);
    expect(stand('14T15:50', { startTime: B('14T14:00'), istOb2: true }).ok.entryOb).toBe(false);
    // Der M5-OB 15:15 ist die Bruchkerze selbst und damit kein neuer OB nach dem BOS.
    expect(stand('14T15:50', { startTime: B('14T15:15'), istOb2: false }).ok.entryOb).toBe(false);
  });

  it('als Long gespiegelt kein Treffer', () => {
    const r = tradeSetup3LqSweep(kette('14T15:50'), { asOf: B('14T15:50'), direction: 'long', entryPrice: 3693.81, pair, entryOb: { startTime: B('14T15:25'), istOb2: false } });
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
