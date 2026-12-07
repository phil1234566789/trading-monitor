// Zeichnung der 4H-LS: höchstens ein bärischer und ein bullischer, jeweils der jüngste Sweep.
import { describe, it, expect } from 'vitest';
import { gezeichneteLs, renderH4Analyse } from '../src/h4AnalyseRendering.js';
import { analyse, kette, ladeKerzen } from './h4AbnahmeStand.js';
import { replayKerzen } from './helpers/replay.js';

const ls = (typ, zeit, preis, sweepZeit) => ({ typ, zeit, preis, sweepZeit });
const kerzen = ladeKerzen();
// Die LS-Linie heißt nach ihrer Inducement-Stufe (trading/liquidität.md).
const LS_LABELS = ['4H Minor Inducement', '4H Medium Inducement', '4H Major Inducement'];
const B = s => Date.parse(`${s}+01:00`) / 1000;
const linien = asOf => {
  const out = [], { a } = analyse(kette(kerzen, asOf), asOf);
  renderH4Analyse({ attachPrimitive: p => out.push(p), detachPrimitive() {} }, a, { primitives: [] }, replayKerzen(kerzen['4h'], asOf, '4h'), 14400);
  return { ls: a.ls, gezeichnet: out.filter(p => LS_LABELS.includes(p._options.label)).map(p => p._level) };
};

describe('gezeichneteLs', () => {
  it('je Seite einer, der jüngste Sweep; der ältere verschwindet', () => {
    const a = ls('high', 1, 100, 10), b = ls('high', 2, 90, 20), c = ls('low', 3, 50, 15), d = ls('low', 4, 60, 5);
    expect(gezeichneteLs([a, b, c, d])).toEqual([b, c]);
    expect(gezeichneteLs([a, d])).toEqual([a, d]);
    expect(gezeichneteLs([a, b])).toEqual([b]);
    expect(gezeichneteLs([])).toEqual([]);
  });
  it('mehrere auf derselben Kerze: das äußerste Level, unabhängig von der Reihenfolge', () => {
    const h = [ls('high', 1, 100, 10), ls('high', 2, 105, 10), ls('high', 3, 102, 10)], t = [ls('low', 4, 50, 10), ls('low', 5, 45, 10), ls('low', 6, 48, 10)];
    for (const x of [[...h, ...t], [...h, ...t].reverse()]) expect(gezeichneteLs(x)).toEqual([h[1], t[1]]);
  });
});

describe('Zeichnung am GBP-Replay', () => {
  it('as-of: vor dem Sweep 21.01. 07:00 der ältere Stand, ab seinem Schluss der neue; ls selbst bleibt vollständig', () => {
    const vor = linien(B('2026-01-21T07:00')), nach = linien(B('2026-01-21T11:00')), spaet = linien(B('2026-02-03T03:00'));
    expect(vor.gezeichnet.some(l => l.pivotTime === B('2026-01-19T23:00'))).toBe(false);
    expect(nach.gezeichnet.some(l => l.pivotTime === B('2026-01-19T23:00'))).toBe(true);
    // Später sweept ein jüngeres Tief, die Linie vom 19.01. räumt sich weg, in ls bleibt sie.
    expect(spaet.gezeichnet.some(l => l.pivotTime === B('2026-01-19T23:00'))).toBe(false);
    expect(spaet.ls.some(l => l.zeit === B('2026-01-19T23:00'))).toBe(true);
    for (const s of [vor, nach, spaet]) {
      expect(s.gezeichnet.length).toBeLessThanOrEqual(2);
      expect(s.gezeichnet.length).toBe(new Set(s.ls.map(l => l.typ)).size);
    }
  });
});
