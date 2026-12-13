// Spezifikation: Jeder BOS setzt ein Protected, auch wenn der Trend, zu dem er gehört, erst rückwirkend bestätigt wird
// (marktstruktur.md, Protected High/Low). Philips Fall XAU 1H November 2026, Berlin (MEZ). Nie aufweichen.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, phaseAt } from '../src/chartTechnik/index.ts';

const d = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-11-12-h1.json', import.meta.url)));
const B = s => Date.parse(`${s}+01:00`) / 1000;
const SEC = { '4h': 14400, '1h': 3600 };
const h1At = asOf => analyzeChain({ instrument: 'XAUUSD',
  ...Object.fromEntries(Object.entries(SEC).map(([bar, sec]) => [bar, d[bar].filter(c => c.time + sec <= asOf)])) }).levels['1H'];
const phase = asOf => phaseAt(h1At(asOf), asOf, { asOf });

describe('XAU 1H Protected Lows des Aufwärtstrends ab 30.10. 20:00', () => {
  it('geführt sind die Tiefs 02.11. 09:00 (3.891,10, nachgetragen) und 03.11. 21:00 (3.917,39, Protected des BOS 04.11. 06:00)', () => {
    const L = h1At(B('2026-11-04T08:00'));
    expect(L.events.filter(e => e.typ === 'protected' && e.zeit > B('2026-10-30T20:00') && e.zeit < B('2026-11-04T06:00'))).toEqual([
      expect.objectContaining({ zeit: B('2026-11-02T09:00'), preis: 3891.1, richtung: 'up', nachtrag: true }),
    ]);
    expect(phase(B('2026-11-04T08:00'))).toMatchObject({ richtung: 'up', trendVon: B('2026-10-30T20:00'),
      protected: { zeit: B('2026-11-03T21:00'), preis: 3917.39 } });
  });

  it('nach dem gescheiterten CHoCH vom 06.11. gilt am 09.11. das Tief 03.11. 21:00, nicht der Ursprung 30.10. 20:00', () => {
    expect(phase(B('2026-11-09T03:00'))).toMatchObject({ richtung: 'up', protected: { zeit: B('2026-11-03T21:00'), preis: 3917.39 } });
  });
});
