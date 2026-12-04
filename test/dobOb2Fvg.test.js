import { describe, expect, it } from 'vitest';
import { dobOb2OpenFvg, dobFvgFillAfter } from '../src/dobOb2Fvg.js';

// XAUUSD Short 25.03.2026 (CET, UTC+1): FVG-Kerze 13:15 Berlin, OB2-Start 13:20, Entry 14:19 bei 4559.18, SL 4583.44.
// Nur die für das Beispiel tragenden Hochs/Tiefs sind echte Werte, der Rest ist neutral gefüllt.
const at = hhmm => { const [h, m] = hhmm.split(':').map(Number); return Date.UTC(2026, 2, 25, h - 1, m) / 1000; };
const bar = (hhmm, high, low) => ({ time: at(hhmm), open: (high + low) / 2, high, low, close: (high + low) / 2 });
const m5 = [
  bar('13:05', 4582, 4578), bar('13:10', 4583, 4577.29), bar('13:15', 4578, 4566), bar('13:20', 4568.23, 4560),
  bar('13:25', 4562, 4552), bar('13:30', 4556, 4548), bar('13:35', 4560, 4550), bar('13:40', 4565, 4556),
  bar('13:45', 4566, 4558), bar('13:50', 4567, 4559), bar('13:55', 4568, 4560), bar('14:00', 4571.15, 4562),
  bar('14:05', 4566, 4558), bar('14:10', 4563, 4556),
];
const m1 = ['14:15', '14:16', '14:17', '14:18'].map(t => bar(t, 4561, 4557));
const input = { m5, m1, direction: 'short', ob2Start: at('13:20'), entryTime: at('14:19'), entryPrice: 4559.18 };

describe('dobOb2OpenFvg', () => {
  it('findet die Impuls-FVG vor OB2 und ihren am Entry offenen Teil (25.03.2026)', () => {
    const f = dobOb2OpenFvg(input);
    expect(f).toMatchObject({ bottom: 4568.23, top: 4577.29, near: 4571.15, far: 4577.29, candleTime: at('13:15'), fullyOpen: false, entryInside: false });
    expect(f.size).toBeCloseTo(6.14, 6);
  });

  it('sieht nichts nach dem Entry: ein späteres Hoch ändert den offenen Teil nicht', () => {
    const later = [...m5, bar('14:20', 4576.34, 4558)];
    expect(dobOb2OpenFvg({ ...input, m5: later, m1: [...m1, bar('14:19', 4590, 4550)] }).near).toBe(4571.15);
  });

  it('zählt die M1 der angebrochenen M5 vor der Entry-Minute mit', () => {
    expect(dobOb2OpenFvg({ ...input, m1: [...m1.slice(0, 3), bar('14:18', 4573, 4557)] }).near).toBe(4573);
  });

  it('keine Kandidat-FVG, wenn ein Fenster eine Spread-Hour-Kerze enthält', () => {
    expect(dobOb2OpenFvg({ ...input, m5: m5.map(c => c.time === at('13:15') ? { ...c, ignored: true } : c) })?.candleTime).not.toBe(at('13:15'));
  });
});

describe('dobFvgFillAfter', () => {
  it('Berührung 14:30, Schluss 15:50 wie im Beispiel', () => {
    const after = [bar('14:19', 4561, 4557), bar('14:30', 4576.34, 4565), bar('15:00', 4570, 4560), bar('15:50', 4579.13, 4570)];
    expect(dobFvgFillAfter({ m1: after, direction: 'short', near: 4571.15, far: 4577.29, from: at('14:19'), to: at('20:11') }))
      .toEqual({ touchedAt: at('14:30'), closedAt: at('15:50') });
    expect(dobFvgFillAfter({ m1: after, direction: 'short', near: 4571.15, far: 4577.29, from: at('14:19'), to: at('15:50') }))
      .toEqual({ touchedAt: at('14:30'), closedAt: null });
  });
});
