// Spezifikation Trade-Setup 3.0 „LQ-Sweep + DOB“: Der BOS-OB ist nur der Entscheider bei mehreren OBs. Nie aufweichen.
// Philip: „die Regel: "nimm die ob, welche den BOS ausgelöst hat" sollte nur helfen, dass wenn es MEHRERE OBs gibt, dass man weiß welche
// besser ist. Wenn es grad keinen OB gibt, welche den BOS auch auslöst, dann halt nicht.“ Zeiten Berlin.
// Paar und Entry-OB = Werte der Suche mit Stand am Entry.
import { describe, it, expect } from 'vitest';
import { TRADE_SETUP_3_LQ_BEDINGUNGEN } from '../src/chartTechnik/index.ts';
import { lqSweepFall } from './helpers/lqSweepFall.js';

const Z = (s, zone) => Date.parse(`2026-${s}${zone}`) / 1000, W = s => Z(s, '+01:00'), S = s => Z(s, '+02:00');

describe('LQ-Sweep + DOB: BOS-OB nur als Entscheider', () => {
  it('Gold-Long 06.01. 21:33: die BOS-Kerze 21:00 ist kein OB, BOS schon beim DOB da → Entry an OB2, Trade', () => {
    const r = lqSweepFall('xau-2026-01-06', W('01-06T21:33'), 'long', 4485.25, { startTime: W('01-06T21:10'), istOb2: true },
      { ob1: { top: 4478.9, bottom: 4471.48 }, ob1RetestZeit: 1767727020, ob2StartTime: W('01-06T21:10'), ob2RecognizedAt: W('01-06T21:20'), recognizedAt: W('01-06T21:33') });
    expect(r.bos).toMatchObject({ zeit: W('01-06T21:00') });
    expect(r).toMatchObject({ bosOb: null, bosVorDob: true, entryObArt: 'ob2', treffer: true });
  });

  // Früher: BOS-Kerze 01:10 ist kein OB → Entry an OB2, Trade. Der LS war die OB-Kante 4.063,15 (OB 00:15, Sweep 00:35); OB-Kanten sind
  // kein LQ-Level mehr (dob-setup.md › LQ-Quellen), damit fehlt der OB1-Retest.
  it('Gold-Short 11.06. 01:32 (früher: BOS-Kerze 01:10 kein OB → Trade an OB2): kein Trade, ob1Retest fehlt, weil die OB-Kante kein LQ-Level ist', () => {
    const r = lqSweepFall('xau-2026-06-11', S('06-11T01:32'), 'short', 4058.06, { startTime: S('06-11T00:50'), istOb2: true },
      { ob1: { top: 4072.35, bottom: 4069 }, ob1RetestZeit: 1781131200, ob2StartTime: S('06-11T00:50'), ob2RecognizedAt: S('06-11T01:00'), recognizedAt: S('06-11T01:32') });
    expect(r.ok).toMatchObject({ sweep: true, ob1Retest: false });
    expect(r).toMatchObject({ ls: null, treffer: false });
  });

  describe('Gold-Long 21.01.: OB2 16:30 und BOS-OB 16:50 kommen beide in Frage, es gilt der BOS-OB', () => {
    const pair = { ob1: { top: 4813.82, bottom: 4794.23 }, ob1RetestZeit: 1769009040, ob2StartTime: W('01-21T16:30'), ob2RecognizedAt: W('01-21T16:40'), recognizedAt: W('01-21T17:22') };
    const stand = entryOb => lqSweepFall('xau-2026-01-21', W('01-21T17:22'), 'long', 4836.56, entryOb, pair);
    it('Entry 17:22 an OB2: kein Entry-OB, kein Trade', () => {
      const r = stand({ startTime: W('01-21T16:30'), istOb2: true });
      expect(r.bosOb).toMatchObject({ startTime: W('01-21T16:50') });
      expect(r.ok.entryOb).toBe(false);
      expect(r.treffer).toBe(false);
    });
    // HL-Sperre gespiegelt (Philip, 19.12.2026: „noch keinen bruch der internen … M5 Struktur“): Anker ist das Hoch 21.01. 07:25 (4888,26), an dem
    // die Korrektur gegen den Long beginnt. Das LH 15:00 (4880,75) läuft 86,5 % davon zurück (Tief davor 4832,58) und ist um 17:22 nicht gebrochen.
    it('der BOS-OB 16:50 ist der richtige Entry-OB, gesperrt ist der Entry nur, weil das LH 15:00 noch hält', () => {
      const r = stand({ startTime: W('01-21T16:50'), istOb2: false });
      expect(r.entryObArt).toBe('bos');
      expect(r.gegenstruktur).toMatchObject({ hl: { zeit: W('01-21T15:00'), preis: 4880.75, gebrochen: null } });
      expect(TRADE_SETUP_3_LQ_BEDINGUNGEN.filter(b => !r.ok[b])).toEqual(['m5Struktur']);
      expect(r.treffer).toBe(false);
    });
  });
});
