import { expect, it } from 'vitest';
import { caseChartGeometry, PRICE_PER_PX } from '../src/libCaseChartGeometry.js';

const bars = (n, lo, hi) => Array.from({ length: n }, (_, i) => ({ time: i, low: lo, high: hi }));

it('gleicher Preis pro Pixel: doppelte Spanne gibt doppelte Plothöhe, Breite folgt der Kerzenzahl', () => {
  const a = caseChartGeometry(bars(20, 100, 110), [], 'XAUUSD'), b = caseChartGeometry(bars(30, 100, 120), [], 'XAUUSD');
  expect(b.height - a.height).toBe(10 / PRICE_PER_PX.XAUUSD);
  expect(b.width - a.width).toBe(10 * 16);
  expect((a.priceRange.maxValue - a.priceRange.minValue) / (a.height - 28)).toBeCloseTo(PRICE_PER_PX.XAUUSD);
});

it('kleine Spanne bleibt im Maßstab statt aufgeblasen, große wird gedeckelt', () => {
  const small = caseChartGeometry(bars(3, 100, 100.5), [], 'XAUUSD');
  expect(small.height).toBe(120 + 28);
  expect(small.priceRange.maxValue - small.priceRange.minValue).toBeCloseTo(120 * PRICE_PER_PX.XAUUSD);
  const big = caseChartGeometry(bars(3, 100, 300), [], 'XAUUSD');
  expect(big.height).toBe(560 + 28);
  expect(big.priceRange.minValue).toBeLessThan(100);
});

it('Overlay-Preise zählen zur Spanne, ein Fall kann den Maßstab überschreiben', () => {
  expect(caseChartGeometry(bars(3, 100, 101), [130], 'XAUUSD').priceRange.maxValue).toBeGreaterThan(130);
  expect(caseChartGeometry(bars(3, 100, 101), [], 'XAUUSD', { barSpacing: 20 }).barSpacing).toBe(20);
});

it('wenige Kerzen stehen mittig, viele mit kleinem Rand rechts', () => {
  const few = caseChartGeometry(bars(3, 100, 101), [], 'XAUUSD');
  expect(few.rightOffset * 2 + 3).toBeCloseTo((few.width - 80) / few.barSpacing);
  expect(caseChartGeometry(bars(80, 100, 101), [], 'XAUUSD').rightOffset).toBe(2);
});

it('Marker-Texte an Nachbarkerzen ziehen die Kerzen auseinander, mit Lücke weniger', () => {
  const candles = bars(5, 100, 101), text = 'x'.repeat(10);
  const m = (i, position = 'aboveBar') => ({ time: i, text, position });
  expect(caseChartGeometry(candles, [], 'XAUUSD', {}, [m(0), m(1)]).barSpacing).toBe(77);
  expect(caseChartGeometry(candles, [], 'XAUUSD', {}, [m(0), m(2)]).barSpacing).toBe(39);
  expect(caseChartGeometry(candles, [], 'XAUUSD', {}, [m(0), m(1, 'belowBar')]).barSpacing).toBe(16);
});
