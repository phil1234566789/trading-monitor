// Im Replay dürfen Pivot-Marker nach der letzten Chartkerze nicht an den rechten Rand geklemmt werden.
import { describe, it, expect } from 'vitest';
import { renderDailyPivotMarkers } from '../src/dailyPivotMarkers.js';

describe('renderDailyPivotMarkers im Replay', () => {
  it('zeichnet nur Pivots bis zur letzten Kerze', () => {
    const attached = [];
    const series = { attachPrimitive: p => attached.push(p), detachPrimitive: () => {} };
    const candles = [{ time: 100 }, { time: 200 }];
    renderDailyPivotMarkers(series, [{ dir: 1, price: 1, pivotTime: 150 }, { dir: -1, price: 2, pivotTime: 300 }], [], candles);
    expect(attached[0]._pivots.map(p => p.pivotTime)).toEqual([150]);
  });
});
