// Phasen-Pane-Daten Struktur 2.0: Intervalle und Zickzack stimmen mit phaseAt überein und sind as-of.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, phaseAt } from '../src/structure2/structure2.js';
import { phaseIntervals, zigzag } from '../src/structure2/timeline.js';

const d = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-10-16.json', import.meta.url)));
const B = s => Date.parse(s) / 1000;
const ch = analyzeChain(d);

describe('Struktur 2.0 Timeline', () => {
  for (const tf of ['4H', '1H', 'M5']) {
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

// Pane-Ladeplan und Replay an XAU 2026, 4H als oberste Ebene mit 1H als Kind-Ebene. Die 4H-Erwartungen
// stammen aus der 4H-Rechnung (Kette ohne D1, 01.12.) und warten noch auf Philips Abnahme am Chart.
import { buildPaneRows, PANE_LOAD } from '../src/structure2/timeline.js';
const jahr = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026.json', import.meta.url)));
const SEC = { '4h': 14400, '1h': 3600 };
const jahrBars = (plan, asOf) => ({ instrument: 'XAUUSD',
  ...Object.fromEntries(plan.map(([bar, n]) => [bar, (jahr[bar] ?? []).filter(c => c.time + (SEC[bar] ?? 0) <= asOf).slice(-n)])) });
const segAt = (r, t) => r.intervals.find(v => v.von <= t && t < v.bis);

describe('Struktur 2.0 Pane-Ladeplan', () => {
  const asOf = B('2026-11-27T00:00+01:00');
  const row = (plan, tf) => buildPaneRows(analyzeChain(jahrBars(plan, asOf)), { asOf, from: B('2026-03-01T00:00+01:00') }).find(r => r.tf === tf);

  // Protected High 02.03. 07:00 hält: April ist 4H-Korrektur des Abwärtstrends (Philip 01.12.).
  it('4H 14.04. ist Korrektur mit dem Ladeplan des Panes (1H ganzes Jahr)', () => {
    const r = row(PANE_LOAD, '4H');
    expect(segAt(r, B('2026-04-14T12:00+02:00')).phase).toBe('korrektur');
    expect(r.ohneKindBis).toBeLessThanOrEqual(B('2026-03-01T00:00+01:00'));
  });

  it('4H-Korrektur beginnt am LL 23.03., der Abwärtstrend läuft ab dem LH 17.04. weiter', () => {
    const r = row(PANE_LOAD, '4H');
    const piv = (typ, s) => r.zigzag.find(p => p.typ === typ && p.zeit === B(s));
    const auf = segAt(r, B('2026-03-25T12:00+01:00')), ab = segAt(r, B('2026-04-20T12:00+02:00'));
    expect(auf.phase).toBe('korrektur');
    expect(piv('low', '2026-03-23T06:00+01:00')).toBeTruthy();
    expect(auf.von).toBe(B('2026-03-23T06:00+01:00'));
    expect(ab.phase).toBe('down');
    expect(piv('high', '2026-04-17T15:00+02:00')).toBeTruthy();
    expect(ab.von).toBe(B('2026-04-17T15:00+02:00'));
  });

  it('Gegenprobe zu wenig 1H (700 Kerzen): ohne Kind-Daten gekennzeichnet statt still Korrektur', () => {
    const alt = PANE_LOAD.map(([bar, n]) => [bar, bar === '1h' ? 700 : n]);
    expect(row(alt, '4H').ohneKindBis).toBeGreaterThan(B('2026-04-14T12:00+02:00'));
  });

  it('M5 als unterste Ebene hat keine Kind-Kennzeichnung', () => {
    expect(row(PANE_LOAD, 'M5').ohneKindBis).toBeNull();
  });
});

describe('Struktur 2.0 Pane XAU 4H Replay 06.03. 17:44', () => {
  const asOf = B('2026-03-06T17:44+01:00');
  const ch = analyzeChain(jahrBars(PANE_LOAD, asOf));
  const r = buildPaneRows(ch, { asOf, from: B('2026-02-15T00:00+01:00'), rows: ['4H'] })[0];
  const hh = ch.levels['4H'].pivots.find(p => p.typ === 'high' && p.preis === 5419);

  it('4H am 03.03. = Abwärts, beginnt am HH 02.03. (5.419), zur Replay-Zeit Abwärts bis zur Kante', () => {
    expect(hh.zeit).toBe(B('2026-03-02T07:00+01:00'));
    const seg = segAt(r, B('2026-03-03T12:00+01:00'));
    expect(seg.phase).toBe('down');
    // Beginn = 1H-Kerze des Extrems innerhalb der 4H-Hochkerze.
    expect(seg.von).toBeGreaterThanOrEqual(hh.zeit);
    expect(seg.von).toBeLessThan(hh.zeit + 14400);
    expect(ch.levels['1H'].pivots.some(p => p.typ === 'high' && p.zeit === seg.von && p.preis === 5419)).toBe(true);
    expect(r.intervals.at(-1).phase).toBe('down');
    expect(r.intervals.at(-1).bis).toBeGreaterThanOrEqual(asOf);
  });

  it('kein 4H-Segment beginnt an einer Kind-Zeit ohne Struktur', () => {
    const t4 = new Set(ch.levels['4H'].candles.map(c => c.time)), p1 = new Set(ch.levels['1H'].pivots.map(p => p.zeit));
    for (const v of r.intervals.slice(1)) expect(t4.has(v.von) || p1.has(v.von), `Start ${v.von}`).toBe(true);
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
