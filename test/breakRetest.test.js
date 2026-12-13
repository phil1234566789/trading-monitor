// Spezifikationstest Break & Retest (Brain-Task break-retest-erkennung-struktur-2-0). Philips Beispiele, nie aufweichen. Zeiten Berlin (MEZ).
// Philip: „gilt solange, bis das B&R nicht hält oder bis zum nächsten target.“ Fachregel: trading orderblöcke.md › Variante: Break & Retest
// ohne OB-Retest („nach dem BOS läuft der Preis nur bis zum gebrochenen Level zurück“), marktstruktur.md › BOS (Rollenwechsel).
// EUR: dieselbe M5-Fixture wie structure2InternExtremBruch.test.js; GBP: forex_candles 08.–11.12. (M5 + 1H).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { breakRetests } from '../src/chartTechnik/index.ts';
import { replayKerzen } from './helpers/replay.js';
import { GBPUSD_H1_2026_12_02, GBPUSD_M5_2026_12_07 } from '../src/chartTechnik/caseCandles/breakRetestTiefe.js';
import { GBPUSD_M5_2026_12_04, GBPUSD_M5_2026_12_01 } from '../src/chartTechnik/caseCandles/breakRetestFehlausbruch.js';

const lade = f => JSON.parse(fs.readFileSync(new URL(`./fixtures/${f}`, import.meta.url)));
const eur = lade('structure2/eurusd-2026-12-03.json'), gbp = lade('breakRetest/gbpusd-2026-12-11.json'), gbpNov = lade('breakRetest/gbpusd-1h-2026-11-13.json');
const B = s => Date.parse(`${s}+01:00`) / 1000;
const br = (d, bar, sec, T, levelZeit) => breakRetests(replayKerzen(d[bar], T, bar), { sec, instrument: d.instrument, asOf: T })
  .find(x => x.level.zeit === B(levelZeit));
const kurz = x => x && { richtung: x.richtung, level: x.level.zeit, break: x.break.zeit, retest: x.retest.zeit, target: x.target.zeit, engulfing: x.engulfing?.zeit, status: x.status };
// Status nach Philips Entscheidung „bei B&R reicht eine engulfing“: 'haelt' (Engulfing ab Retest, früher 'laeuft'), 'target' (früher 'gehalten').

describe('Philips B&R-Beispiele', () => {
  // Wackelkandidat (Negativfall unter Beobachtung): Philip nannte „Break des Levels von 09:00, Retest um 13:05“; mit „nur BOS Level“ ist 09:00
  // kein Level („ah madig, da ist tatsächlich kein BOS dran“). Ob B&R ohne BOS gebraucht wird, entscheidet später ein Statistik-Lauf.
  it('EUR 30.11., Tief 09:00: kein Swing-BOS, kein B&R (Wackelkandidat)', () => {
    expect(br(eur, '5m', 300, B('2026-11-30T18:00'), '2026-11-30T09:00')).toBeUndefined();
  });

  // Philip nannte „Break des Levels von 11:05, Retest um 15:40“; nach seiner Entscheidung „Lass mal mit Toleranz 0 anfangen“
  // („Toleranz ist 0 und der algo soll diesen parameter verwenden“) zählt 15:40 nicht: knapp verfehlt zählt nicht.
  it('EUR 27.11., Level 11:05 (1,09549): 15:40 fehlen 0,1 Pip, kein Retest bei Toleranz 0', () => {
    expect(br(eur, '5m', 300, B('2026-11-27T18:00'), '2026-11-27T11:05')).toBeUndefined();
    const T = B('2026-11-27T18:00');
    const knapp = breakRetests(replayKerzen(eur['5m'], T, '5m'), { sec: 300, instrument: 'EURUSD', asOf: T, mitVerworfenen: true })
      .find(x => x.level.zeit === B('2026-11-27T11:05') && x.kandidat?.zeit === B('2026-11-27T15:40'));
    expect(knapp).toMatchObject({ status: 'verworfen', grund: 'retest_knapp_verfehlt', kandidat: { preis: 1.09548 } });
    expect(knapp.fehltPreis).toBeCloseTo(0.00001, 8);
  });

  it('EUR 27.11.: „Break des Levels von 08:35, Retest um 13:15“ (09:15 berührt direkt nach dem Bruch, ist aber kein Retest)', () => {
    expect(kurz(br(eur, '5m', 300, B('2026-11-27T18:00'), '2026-11-27T08:35'))).toMatchObject(
      { richtung: 'short', break: B('2026-11-27T09:10'), retest: B('2026-11-27T13:15'), engulfing: B('2026-11-27T13:50'), status: 'target' });
  });

  // Philip: „Replay 11.12. 23:00: Das BOS-1-Level vom 09.12. 20:00 wird nach unten gebrochen, dann retestet, und das Level hält.
  // Nächstes Target ist das downtrend.low, das Tief vom 11.12. um 05:00.“ Das Level ist das 1H-BOS-1 (H1 Analyse).
  it('GBP Replay 11.12. 23:00, 1H: Level 09.12. 20:00 hält, Target Tief 11.12. 05:00', () => {
    expect(kurz(br(gbp, '1h', 3600, B('2026-12-11T23:00'), '2026-12-09T20:00'))).toMatchObject(
      { richtung: 'short', break: B('2026-12-10T15:00'), target: B('2026-12-11T05:00'), engulfing: B('2026-12-11T14:00'), status: 'haelt' });
  });

  it('GBP Replay 11.12. 23:00, M5: dasselbe Level (Pivot 20:15) läuft, Target-Preis = Tief des 11.12. 05:00-1H', () => {
    const x = br(gbp, '5m', 300, B('2026-12-11T23:00'), '2026-12-09T20:15');
    expect(x).toMatchObject({ richtung: 'short', status: 'haelt' });
    expect(x.target.preis).toBeCloseTo(1.28967, 5);
  });

  // Philip: „GBP 1h TF · BOS-4 12.11. 04:00 · B&R mit candles 13.11. 14:00, 13.11. 15:00“ und zur Lib-Doku „warum gilt die 13.11. 14:00 nicht
  // schon als Retest Berührung?“; Regel seitdem „erste Berührung nach dem Target-Extrem“ („passt“). Die Engulfing 16:00 erreicht zugleich das Target.
  it('GBP 1H: BOS-4-Level 12.11. 04:00, Retest 13.11. 14:00 (Berührung), Engulfing 16:00, Target erreicht', () => {
    expect(kurz(br(gbpNov, '1h', 3600, B('2026-11-14T00:00'), '2026-11-12T04:00'))).toMatchObject(
      { richtung: 'short', break: B('2026-11-12T15:00'), retest: B('2026-11-13T14:00'), target: B('2026-11-13T13:00'), engulfing: B('2026-11-13T16:00'), status: 'target' });
  });

  // Kausal: nur bis T geschlossene Kerzen. 09:15 berührt direkt nach dem Bruch (der Kurs war noch nicht weg), also kein Retest; nach der
  // Berührung 13:15 wartet der B&R, mit der Engulfing 13:50 hält er.
  it('EUR 27.11., Level 08:35 im Replay: 09:25 kein B&R, 13:20 Retest 13:15 wartet, 13:55 hält', () => {
    expect(br(eur, '5m', 300, B('2026-11-27T09:25'), '2026-11-27T08:35')).toBeUndefined();
    expect(kurz(br(eur, '5m', 300, B('2026-11-27T13:20'), '2026-11-27T08:35'))).toMatchObject({ retest: B('2026-11-27T13:15'), status: 'wartet' });
    expect(kurz(br(eur, '5m', 300, B('2026-11-27T13:55'), '2026-11-27T08:35'))).toMatchObject({ retest: B('2026-11-27T13:15'), engulfing: B('2026-11-27T13:50'), status: 'haelt' });
  });

  it('GBP 1H 11.12.: „11:00 safe“ ist der Retest', () => {
    expect(br(gbp, '1h', 3600, B('2026-12-11T23:00'), '2026-12-09T20:00').retest.zeit).toBe(B('2026-12-11T11:00'));
  });
});

// Erledigte Levels: kein B&R, kein zweiter Break (Philip: „nein man“). grund aus mitVerworfenen.
describe('Philips Negativfälle: Level für B&R erledigt', () => {
  const erledigt = (candles, sec, levelZeit) => {
    const l = breakRetests(candles, { sec, instrument: 'GBPUSD', mitVerworfenen: true }).filter(x => x.level.zeit === B(levelZeit));
    return { breakRetest: l.some(x => x.status !== 'verworfen'), grund: l.find(x => x.status === 'verworfen')?.grund ?? null };
  };
  it('Retest zu tief: „zu tief heißt erledigt. ist einfach kein B&R“ (GBP 1H 04.12. 14:00, M5 07.12. 14:30 und 12:15)', () => {
    expect(erledigt(GBPUSD_H1_2026_12_02, 3600, '2026-12-02T17:00')).toEqual({ breakRetest: false, grund: 'retest_zu_tief' });
    expect(erledigt(GBPUSD_M5_2026_12_07, 300, '2026-12-07T11:00')).toEqual({ breakRetest: false, grund: 'retest_zu_tief' });
    expect(erledigt(GBPUSD_M5_2026_12_07, 300, '2026-12-07T10:20')).toEqual({ breakRetest: false, grund: 'retest_zu_tief' });
  });
  it('Fehlausbruch: „das Level 04.12. 14:35 wird nicht erfolgreich nach oben gebrochen“ (GBP M5 07.12. 09:35)', () => {
    expect(erledigt(GBPUSD_M5_2026_12_04, 300, '2026-12-04T14:35')).toEqual({ breakRetest: false, grund: 'fehlausbruch' });
  });
  it('Fehlausbruch GBP M5 01.12. 15:00: auch der echte Bruch 16:00 ergibt kein B&R mehr', () => {
    expect(erledigt(GBPUSD_M5_2026_12_01, 300, '2026-12-01T14:45')).toEqual({ breakRetest: false, grund: 'fehlausbruch' });
  });
  // „muss der break schon impulsiv durch das level gehen. also minimum müsste eine FVG noch nach dem Level entstehen. Beispiel wäre GBPUSD · 1H ·
  // Di, 08.12.26 00:00–Fr, 11.12.26 22:00“: FVG 14:00/15:00/16:00 mit der Break-Kerze als Mitte, das Level 1,29706 liegt in der Lücke.
  it('Impulsiver Break: Philips Beispiel GBP 1H 10.12. 15:00 bleibt ein B&R', () => {
    expect(br(gbp, '1h', 3600, B('2026-12-11T23:00'), '2026-12-09T20:00').break.zeit).toBe(B('2026-12-10T15:00'));
  });
});
