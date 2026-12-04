// Im Replay werden Pins aus der Zukunft ausgeblendet; Pins ohne Chartzeit bleiben.
import { describe, it, expect } from 'vitest';
import { pinVisibleAt } from '../src/pinContext.js';

describe('pinVisibleAt', () => {
  const t = s => Date.parse(s) / 1000;
  it('blendet Pins nach der Replay-Zeit aus', () => {
    const replay = t('2026-09-01T12:00:00Z');
    expect(pinVisibleAt({ obZone: { startTime: '2026-08-30T10:00:00Z' } }, replay)).toBe(true);
    expect(pinVisibleAt({ m5Liquidity: { pivotTime: '2026-10-02T10:00:00Z' } }, replay)).toBe(false);
    expect(pinVisibleAt({ dobContext: { pair: { recognizedAt: replay + 60 } } }, replay)).toBe(false);
    expect(pinVisibleAt({ chartObject: { snapshot: {} } }, replay)).toBe(true);
    expect(pinVisibleAt({ m5Liquidity: { pivotTime: '2026-10-02T10:00:00Z' } }, null)).toBe(true);
  });
});
