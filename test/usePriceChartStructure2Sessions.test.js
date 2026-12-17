// Struktur-2.0-Pane: geänderte Sessions beim selben Stand holen eine neu markierte Sicht aus dem Worker (Ladeschlüssel mit Sessions).
import { expect, it, vi } from 'vitest';

const run = vi.fn(async () => ({ levels: {}, analyse: {}, bos: {}, internBos: {}, internRanges: {}, rows: [] }));
vi.mock('../src/chartStructureWorkerClient.js', () => ({ createChartStructureWorker: () => ({ run, dispose: vi.fn() }) }));
vi.mock('../src/dailyPivotMarkers.js', () => ({ renderDailyPivotMarkers: vi.fn() }));
vi.mock('../src/h4AnalyseRendering.js', () => ({ renderH4Analyse: vi.fn() }));
vi.mock('../src/h4AnalyseZigzag.js', () => ({ renderH4Zigzag: vi.fn() }));
const { sessions } = await import('../src/sessions.js');
const { usePriceChartStructure2 } = await import('../src/composables/usePriceChartStructure2.js');

it('Sessions-Wechsel beim selben Stand lädt neu, gleicher Stand ohne Wechsel nicht', async () => {
  const pane = usePriceChartStructure2();
  pane.create({}, () => {}, {});
  const an = { M5: { on: true, sicht: {} } }, args = { show: false, analysen: an, symbol: 'XAUUSD', candles: [{ time: 1_797_000_000, open: 1, high: 1, low: 1, close: 1 }], barSeconds: 300, asOf: 1_797_200_000 };
  pane.refresh(args); await vi.waitFor(() => expect(run).toHaveBeenCalledTimes(1));
  pane.refresh(args); await Promise.resolve();
  expect(run).toHaveBeenCalledTimes(1);
  sessions.push({ id: 'test', instrument: 'XAUUSD', label: 'Spread Hour', fromMinutes: 1380, toMinutes: 0, days: [1, 2, 3, 4, 5], ignoreLiquidity: true });
  pane.refresh(args); await vi.waitFor(() => expect(run).toHaveBeenCalledTimes(2));
  expect(run.mock.calls[1][0].sessions.some(s => s.id === 'test')).toBe(true);
  sessions.pop();
});
