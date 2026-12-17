// Spezifikation LQ-Sweeps der M5 Analyse: Philips Pin-Urteile zur Gültigkeit eines LQ-Levels (trading/dob-setup.md „LQ-Kandidaten und
// Gültigkeit“), gerechnet auf Struktur 2.0 (lqLevelGueltig.js). Nie aufweichen. Kerzen: dieselben Fixtures wie die TS2.0-Tests der Pins,
// Kette nur aus M5 wie die Lib-Fälle. Zeiten Berlin.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { analyzeChain, strukturAnalyse, lqLevelGueltig } from '../src/chartTechnik/index.ts';
import { replayDaten } from './helpers/replay.js';

const load = p => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const kerzen = rows => rows.map(r => (Array.isArray(r) ? { time: r[0], open: r[1], high: r[2], low: r[3], close: r[4] } : r));
const B = s => Date.parse(s) / 1000;
// Gültige Level der M5 Analyse (samt LS-Reaktion) mit Stand asOf, ungefiltert.
const kandidaten = (m5, asOf, typ) => strukturAnalyse(analyzeChain({ instrument: 'XAUUSD', '5m': kerzen(m5).filter(c => c.time + 300 <= asOf) }),
  { tf: 'M5', asOf, messung: 'kandidaten' }).ls.filter(l => l.typ === typ);
const gold = load('./fixtures/structure2/xauusd-2026-10-22.json');
const kopplung = load('./fixtures/ls-sweep-selection/ls-dob-coupling.json').cases, pins = load('./fixtures/ls-sweep-selection/xau-pins-634-641.json').cases;

describe('LQ-Level-Gültigkeit auf Struktur 2.0: Philips Pins', () => {
  it('Pin 634 (XAU Short 16.10.): Hoch 4.190,77 vom 13.10. ist gültig (Wurzel), Hoch 4.189,70 aus der Gegenbewegung nicht', () => {
    const k = kandidaten(pins.find(c => c.pin === 634).m5, B('2026-10-16T12:55+02:00'), 'high');
    expect(k.find(l => l.preis === 4190.77)).toMatchObject({ zeit: B('2026-10-13T14:30+02:00'), sweepZeit: B('2026-10-16T11:05+02:00'), regel: 'wurzel', reaktion: { status: 'in' } });
    expect(k.some(l => l.preis === 4189.7)).toBe(false);
  });

  it('Pin 844 (XAU Long 19.11.): Low 3.719,76 ist das Low, an dem der Uptrend startet, und damit kein LQ-Level (R6)', () => {
    const k = kandidaten(kopplung.find(c => c.key === 'pin844').m5, B('2026-11-19T04:30+01:00'), 'low');
    expect(k.some(l => l.preis === 3719.76)).toBe(false);
    // Das Higher Low 22:50 an derselben Sweep-Kerze 03:55 bleibt gültig.
    expect(k.find(l => l.preis === 3722.88)).toMatchObject({ sweepZeit: B('2026-11-19T03:55+01:00'), regel: 'trend' });
  });

  // OB-Kanten sind kein LQ-Level (Philip 17.12.2026: „ja weg mit der Regel, dass OB-Kanten auch Sweeps sind“); ersetzt das Urteil zu Pin 632.
  it('Pin 632 (XAU Short 30.10.): OB-Kante 4.004,92 (OB 03:45) ist kein LQ-Level', () => {
    const c = kopplung.find(x => x.key === 'pin632');
    expect(kandidaten(c.m5, c.ob1 + 600, 'high').some(l => l.preis === 4004.92)).toBe(false);
  });

  it('Gold Short 22.10.: LS ist das Pivot-Hoch 4.118,07 (Sweep 04:25), nicht die OB-Kante 4.121,12 (Sweep 04:30)', () => {
    const asOf = B('2026-10-22T05:23+02:00');
    const k = strukturAnalyse(analyzeChain(replayDaten(gold, asOf)), { tf: 'M5', asOf, messung: 'kandidaten' }).ls
      .filter(l => l.typ === 'high' && l.sweepZeit >= B('2026-10-22T00:00+02:00'));
    expect(k.some(l => l.preis === 4121.12)).toBe(false);
    expect(k.at(-1)).toMatchObject({ preis: 4118.07, zeit: B('2026-10-22T03:30+02:00'), sweepZeit: B('2026-10-22T04:25+02:00'), reaktion: { status: 'in' } });
  });

  it('Pin 557 (XAU Short 18.11.): Hoch 07:45 vor dem Range-Low 09:20 ist gültig, Hoch 10:40 aus der Gegenbewegung nicht', () => {
    const m5 = load('./fixtures/ls-reaction-ls-ob/xau-2026-11-18.json').candles.m5;
    expect(kandidaten(m5, B('2026-11-18T11:10+01:00'), 'high').find(l => l.zeit === B('2026-11-18T07:45+01:00')))
      .toMatchObject({ preis: 3783.64, sweepZeit: B('2026-11-18T10:35+01:00'), reaktion: { status: 'in' } });
    expect(kandidaten(m5, B('2026-11-18T13:30+01:00'), 'high').some(l => l.zeit === B('2026-11-18T10:40+01:00'))).toBe(false);
  });
});

describe('lqLevelGueltig: Regeln einzeln (Short, Hoch wird geholt)', () => {
  const ab = { richtung: 'down', start: { zeit: 100, preis: 50 }, ende: { zeit: 200, preis: 10 } }, auf = { richtung: 'up', start: { zeit: 200, preis: 10 }, ende: { zeit: 260, preis: 30 } };
  const hoch = (zeit, preis = 40) => ({ typ: 'high', zeit, preis });
  it('im Trend: vor dem Range-Extrem gültig, danach nur wenn der Trend weiterlief, der Range-Start nie', () => {
    expect(lqLevelGueltig(hoch(150), [ab])).toEqual({ gueltig: true, regel: 'trend' });
    expect(lqLevelGueltig(hoch(220), [ab])).toEqual({ gueltig: false, regel: 'nachRangeExtrem' });
    expect(lqLevelGueltig(hoch(220), [ab], [], () => true)).toEqual({ gueltig: true, regel: 'trend' });
    expect(lqLevelGueltig(hoch(100, 50), [ab])).toEqual({ gueltig: false, regel: 'rangeStart' });
  });
  it('gegen die aktuelle Range: Wurzel bis vor das Extrem einer früheren Range, Range-Grenze oder Protected, nie aus der Gegenbewegung', () => {
    expect(lqLevelGueltig(hoch(150), [ab, auf])).toEqual({ gueltig: true, regel: 'wurzel' });
    expect(lqLevelGueltig(hoch(100, 50), [ab, auf])).toEqual({ gueltig: true, regel: 'wurzel' });
    expect(lqLevelGueltig(hoch(230), [ab, auf])).toEqual({ gueltig: false, regel: 'inGegenbewegung' });
    expect(lqLevelGueltig(hoch(60), [ab, auf])).toEqual({ gueltig: false, regel: 'keineRangeInSetupRichtung' });
    expect(lqLevelGueltig(hoch(60), [ab, auf], [{ typ: 'high', zeit: 60, preis: 40 }])).toEqual({ gueltig: true, regel: 'zugehoerigkeit' });
  });
});
