import { describe, it, expect } from 'vitest';
import { counterMoveMetrics, counterMovePivots } from '../src/counterMove.js';

const bar = (i, open, close) => ({ time: i * 300, open, close, high: Math.max(open, close) + 0.1, low: Math.min(open, close) - 0.1 });

describe('counterMoveMetrics', () => {
  it('Treppe abwärts ist impulsiv, Zickzack abwärts korrektiv', () => {
    const impulse = [bar(0, 9, 10), ...[10, 9, 8, 7, 6].map((o, i) => bar(i + 1, o, o - 1))];
    const zigzag = [bar(0, 9, 10), bar(1, 10, 8), bar(2, 8, 9.5), bar(3, 9.5, 7), bar(4, 7, 8.5), bar(5, 8.5, 5)];
    const args = m5 => ({ m5, direction: 'long', ob2Start: 0, entryTime: 6 * 300, entryPrice: 5, h1Atr: 5 });
    const a = counterMoveMetrics(args(impulse)), b = counterMoveMetrics(args(zigzag));
    expect(a.er).toBeCloseTo(5.1 / 5.1);
    expect(a.pullbackShare).toBe(0);
    expect(a.maxRun).toBe(5);
    expect(b.er).toBeLessThan(0.6);
    expect(b.pullbackShare).toBe(0.5);
  });
  it('kein Extrem über dem Entry → keine Gegenbewegung', () => {
    expect(counterMoveMetrics({ m5: [bar(0, 1, 2)], direction: 'long', ob2Start: 0, entryTime: 300, entryPrice: 5, h1Atr: 1 })).toBeNull();
  });
});

describe('counterMovePivots', () => {
  it('Zickzack hat Zwischen-Pivot-Hochs, Treppe keine', () => {
    const flat = Array.from({ length: 12 }, (_, i) => bar(i, 10, 10));
    const top = [bar(12, 10, 12), bar(13, 12, 11)];
    const stairs = [...flat, ...top, ...[11, 10, 9, 8, 7, 6, 5, 4].map((o, i) => bar(14 + i, o, o - 1))];
    const zig = [...flat, ...top, bar(14, 11, 8), bar(15, 8, 7), bar(16, 7, 6.5), bar(17, 6.5, 9), bar(18, 8.9, 7), bar(19, 7, 6), bar(20, 6, 5), bar(21, 5, 4)];
    const args = m5 => ({ m5, direction: 'long', entryTime: 22 * 300, entryPrice: 3, extremeTime: 13 * 300, h1Atr: 1 });
    expect(counterMovePivots(args(stairs)).p2.inner).toBe(0);
    expect(counterMovePivots(args(zig)).p2.inner).toBe(1);
  });
});
