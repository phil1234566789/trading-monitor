import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dobCounterImpulse } from '../src/dobCounterImpulse.js';

const { cases } = JSON.parse(readFileSync(new URL('./fixtures/xauusd-m5-dob-counter-impulse.json', import.meta.url), 'utf8'));
const byName = prefix => cases.find(c => c.name.startsWith(prefix));
const bar = (i, open, close) => ({ time: i * 300, open, close, high: Math.max(open, close) + 0.1, low: Math.min(open, close) - 0.1 });

describe('dobCounterImpulse (Spec, Philip)', () => {
  it('XAU Long 16.10. 18:14: Abstieg ≥ 2 H1-ATR vom P5-Hoch ohne Zwischen-P5 = impulsiv', () => {
    const r = dobCounterImpulse(byName('XAU Long 16.10.'));
    expect(r.extremePrice).toBe(4199.03);
    expect(r.distH1Atr).toBeGreaterThanOrEqual(2);
    expect(r.lastP5H1Atr).toBeGreaterThanOrEqual(2);
    expect(r.intermediatePivotsP5).toBe(0);
  });
  it('Mustertrade XAU Short 12.10. 15:34 bleibt unter 2 H1-ATR', () => {
    const r = dobCounterImpulse(byName('XAU Short 12.10.'));
    expect(r.distH1Atr).toBeLessThan(2);
    expect(r.lastP5H1Atr).toBeLessThan(2);
  });
});

describe('dobCounterImpulse', () => {
  const flat = Array.from({ length: 12 }, (_, i) => bar(i, 10, 10)), top = [bar(12, 10, 12), bar(13, 12, 11)];
  const args = m5 => ({ m5, direction: 'long', ob2Start: 0, entryTime: 22 * 300, entryPrice: 3, h1Atr: 1 });
  it('Treppe abwärts: keine Zwischen-Pivots, ER 1', () => {
    const r = dobCounterImpulse(args([...flat, ...top, ...[11, 10, 9, 8, 7, 6, 5, 4].map((o, i) => bar(14 + i, o, o - 1))]));
    expect(r.intermediatePivotsP2).toBe(0);
    expect(r.er).toBeGreaterThan(0.9);
  });
  it('Zickzack: Zwischen-Pivot-Hoch P2', () => {
    const r = dobCounterImpulse(args([...flat, ...top, bar(14, 11, 8), bar(15, 8, 7), bar(16, 7, 6.5), bar(17, 6.5, 9), bar(18, 8.9, 7), bar(19, 7, 6), bar(20, 6, 5), bar(21, 5, 4)]));
    expect(r.intermediatePivotsP2).toBe(1);
  });
  it('ignored-Kerzen zählen nicht fürs Extrem', () => {
    const m5 = [...flat, { ...bar(12, 10, 10), high: 50, ignored: true }, ...[10, 9, 8].map((o, i) => bar(13 + i, o, o - 1))];
    expect(dobCounterImpulse({ ...args(m5), entryTime: 16 * 300, entryPrice: 7 }).extremePrice).toBe(10.1);
  });
  it('kein Extrem jenseits des Entry → null', () => {
    expect(dobCounterImpulse({ ...args([bar(0, 1, 2)]), entryTime: 300, entryPrice: 5 })).toBeNull();
  });
});
