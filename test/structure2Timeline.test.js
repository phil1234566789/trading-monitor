// Phasen-Pane-Daten Struktur 2.0: Intervalle und Zickzack stimmen mit phaseAt überein und sind as-of.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, phaseAt } from '../src/structure2/structure2.js';
import { phaseIntervals, zigzag } from '../src/structure2/timeline.js';

const d = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-10-16.json', import.meta.url)));
const B = s => Date.parse(s) / 1000;
const ch = analyzeChain(d, { pivots1D: d.pivots1D });

describe('Struktur 2.0 Timeline', () => {
  for (const tf of ['D1', '4H', '1H', 'M5']) {
    it(`${tf}: jedes Intervall trägt die Phase, die phaseAt mitten darin liefert`, () => {
      const asOf = B('2026-10-16T14:38+02:00');
      const iv = phaseIntervals(ch.levels[tf], { asOf, from: B('2026-10-14T00:00+02:00'), to: asOf });
      expect(iv.length).toBeGreaterThan(0);
      for (const x of iv) {
        const mid = Math.floor((x.von + Math.min(x.bis, asOf)) / 2);
        expect(phaseAt(ch.levels[tf], mid, { asOf }).phase).toBe(x.phase);
      }
    });
  }

  it('1H im Replay 11:40: Korrektur ab der Live-Kante, später unbekannte Umfärbung fehlt', () => {
    const asOf = B('2026-10-16T11:40+02:00');
    const iv = phaseIntervals(ch.levels['1H'], { asOf, from: B('2026-10-16T08:00+02:00'), to: asOf });
    expect(iv.at(-1).phase).toBe('korrektur');
    expect(iv.some(x => x.phase === 'unbestaetigt')).toBe(false);
  });

  it('Zickzack wechselt Hoch/Tief und kennt nur bis asOf bestätigte Pivots', () => {
    const asOf = B('2026-10-16T12:00+02:00');
    const z = zigzag(ch.levels['1H'], { asOf });
    for (let i = 1; i < z.length; i++) expect(z[i].typ).not.toBe(z[i - 1].typ);
    // Das H1-Tief 15:00 (4.154,68) steht erst um 18:00 fest.
    expect(z.some(p => p.zeit === B('2026-10-16T15:00+02:00'))).toBe(false);
    expect(zigzag(ch.levels['1H']).some(p => p.zeit === B('2026-10-16T15:00+02:00'))).toBe(true);
  });
});

// Regression (Philip, 01.12.): Pane zeigte XAU D1 März/April als Abwärts, weil 4H nur 700 Kerzen lud
// (ab 18.06.) und D1 ohne Kind-Ebene die Korrektur nicht sehen konnte.
import { buildPaneRows, PANE_LOAD } from '../src/structure2/timeline.js';
describe('Struktur 2.0 Pane-Ladeplan', () => {
  const d1 = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-d1-2026.json', import.meta.url)));
  const asOf = B('2026-11-27T00:00+01:00');
  const bars = plan => ({ instrument: 'XAUUSD', ...Object.fromEntries(plan.map(([bar, n]) => [bar, (d1[bar] ?? []).slice(-n)])) });
  const row = (plan, tf) => buildPaneRows(analyzeChain(bars(plan), { pivots1D: d1.pivots1D }), { asOf, from: B('2026-03-01T00:00+01:00') }).find(r => r.tf === tf);
  const at = (r, s) => r.intervals.find(v => v.von <= B(s) && B(s) < v.bis)?.phase;

  it('D1 05.04. ist Korrektur mit dem Ladeplan des Panes (4H ganzes Jahr)', () => {
    const r = row(PANE_LOAD, 'D1');
    expect(at(r, '2026-04-05T12:00+02:00')).toBe('korrektur');
    expect(r.ohneKindBis).toBeLessThanOrEqual(B('2026-03-01T00:00+01:00'));
  });

  it('D1-Korrektur läuft vom LL 23.03. bis zum LH 17.04. (Befund 1, Regeln a–c)', () => {
    const r = row(PANE_LOAD, 'D1');
    const seg = r.intervals.find(v => v.von <= B('2026-04-05T12:00+02:00') && B('2026-04-05T12:00+02:00') < v.bis);
    const tag = t => new Date(t * 1000).toLocaleDateString('de-DE', { timeZone: 'Europe/Berlin' });
    expect(seg.phase).toBe('korrektur');
    expect(tag(seg.von)).toBe('23.3.2026');
    expect(tag(seg.bis)).toBe('17.4.2026');
  });

  it('Gegenprobe alter Plan (4H 700 Kerzen): ohne Kind-Daten gekennzeichnet statt still Abwärts', () => {
    const alt = PANE_LOAD.map(([bar, n]) => [bar, bar === '4h' ? 700 : n]);
    const r = row(alt, 'D1');
    expect(r.ohneKindBis).toBeGreaterThan(B('2026-04-05T12:00+02:00'));
  });

  it('Ebene ganz ohne Kind-Kerzen ist über den ganzen Bereich gekennzeichnet', () => {
    expect(row(PANE_LOAD, '4H').ohneKindBis).toBe(Infinity);
    expect(row(PANE_LOAD, 'M5').ohneKindBis).toBeNull();
  });
});

// Regression (Philip, 01.12.): Replay 06.03. 17:44 zeigte D1 „Korrektur“ von 22.02. 23:00 (Kind-Zeit einer
// 4H-Korrektur) bis 04.03. 11:00. Soll: Korrektur ab dem HH 02.03. live bis zur Replay-Zeit.
describe('Struktur 2.0 Pane XAU D1 Replay 06.03. 17:44', () => {
  const d1 = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-d1-2026.json', import.meta.url)));
  const asOf = B('2026-03-06T17:44+01:00');
  const cut = { instrument: 'XAUUSD', '1D': d1['1D'].filter(c => c.time + 86400 <= asOf), '4h': d1['4h'].filter(c => c.time + 14400 <= asOf) };
  const ch = analyzeChain(cut, { pivots1D: d1.pivots1D });
  const d1Row = buildPaneRows(ch, { asOf, from: B('2026-02-01T00:00+01:00'), rows: ['D1'] })[0];
  const hh = ch.levels['4H'].pivots.find(p => p.typ === 'high' && p.preis === 5419);

  it('D1 am 05.03. = Korrektur, Segment beginnt am HH 02.03. (5.419) und reicht bis zur Replay-Zeit', () => {
    const seg = d1Row.intervals.find(v => v.von <= B('2026-03-05T12:00+01:00') && B('2026-03-05T12:00+01:00') < v.bis);
    expect(seg.phase).toBe('korrektur');
    expect(seg.von).toBe(hh.zeit);
    expect(hh.zeit).toBe(B('2026-03-02T07:00+01:00'));
    expect(seg.bis).toBeGreaterThanOrEqual(asOf);
  });

  it('kein D1-Segment beginnt an einer Kind-Zeit ohne Struktur (22.02. 23:00)', () => {
    expect(d1Row.intervals.some(v => v.von === B('2026-02-22T23:00+01:00'))).toBe(false);
    const auf = d1Row.intervals.find(v => v.von <= B('2026-02-24T12:00+01:00') && B('2026-02-24T12:00+01:00') < v.bis);
    expect(auf.phase).toBe('up');
  });
});

// 4H-Pivots auf dem Hauptchart (Philip, 01.12.): dieselben Pivots wie analyzeLevel, as-of, auf der Extrem-Kerze.
import { chartPivots } from '../src/structure2/timeline.js';
describe('Struktur 2.0 4H-Pivots fürs Chart', () => {
  const lvl = ch.levels['4H'];
  const asOf = B('2026-10-16T14:38+02:00');

  it('genau die bis asOf bestätigten Pivots der Ebene', () => {
    const m = chartPivots(lvl, { asOf });
    expect(m.length).toBeGreaterThan(0);
    expect(m.length).toBe(lvl.pivots.filter(p => p.knownAt <= asOf).length);
    // Das letzte Pivot ist eine Sekunde vor seinem knownAt noch unbekannt.
    const last = lvl.pivots.at(-1);
    expect(chartPivots(lvl, { asOf: last.knownAt - 1 }).some(x => x.pivotTime === last.zeit && x.price === last.preis)).toBe(false);
    expect(chartPivots(lvl, { asOf: last.knownAt }).some(x => x.pivotTime === last.zeit && x.price === last.preis)).toBe(true);
  });

  it('auf M5 sitzt der Marker auf der Kerze mit dem Extrem, nicht am 4H-Open', () => {
    const m5 = d['5m'];
    for (const m of chartPivots(lvl, { asOf, candles: m5 })) {
      const c = m5.find(x => x.time === m.structureStartTime);
      if (!c) continue; // Pivot vor dem M5-Fenster
      expect(m.structureStartTime - m.pivotTime).toBeLessThan(14400);
      expect(m.dir > 0 ? c.high : c.low).toBe(m.price);
    }
  });
});
