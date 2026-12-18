// Struktur-2.0-Pane: geänderte Sessions beim selben Stand holen eine neu markierte Sicht aus dem Worker (Ladeschlüssel mit Sessions).
import { expect, it, vi } from 'vitest';

const run = vi.fn(async () => ({ levels: {}, analyse: {}, bos: {}, internBos: {}, internRanges: {}, swingRanges: {}, rows: [] }));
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

it('live: der Refresh nach der Worker-Antwort (neues asOf = jetzt) fordert keine neue Sicht an', async () => {
  run.mockClear();
  const pane = usePriceChartStructure2();
  let asOf = 1_797_300_000;
  const args = () => ({ show: false, analysen: { M5: { on: true, sicht: {} } }, symbol: 'XAUUSD', candles: [{ time: 1_797_000_000, open: 1, high: 1, low: 1, close: 1 }], barSeconds: 300, asOf });
  pane.create({}, () => { asOf += 1; pane.refresh(args()); }, {}); // wie refreshStructure2Internal: asOf live = jetzt
  pane.refresh(args());
  await vi.waitFor(() => expect(run).toHaveBeenCalledTimes(1));
  await new Promise((r) => setTimeout(r, 20));
  expect(run).toHaveBeenCalledTimes(1);
  asOf += 5; pane.refresh(args()); // nächster Refresh des Charts holt die neue Sicht
  await vi.waitFor(() => expect(run).toHaveBeenCalledTimes(2));
});

it('DOBs: zweite Anfrage nach der Pane-Sicht; Fehler oder Moduswechsel fragt nur die DOBs neu an; fremdes Symbol liefert keine DOBs', async () => {
  run.mockReset();
  const sicht = { levels: {}, analyse: {}, bos: {}, internBos: {}, internRanges: {}, swingRanges: {}, rows: [] };
  run.mockImplementation(async (d) => {
    if (!d.nurDobs) return sicht;
    if (run.mock.calls.filter(([x]) => x.nurDobs).length === 1) throw new Error('offline');
    return { dobs: { asOf: d.asOf, pairs: [{ id: 'p' }] } };
  });
  const pane = usePriceChartStructure2();
  const geladen = vi.fn();
  pane.create({}, geladen, {});
  const args = (symbol = 'XAUUSD') => ({ show: false, analysen: { M5: { on: true, sicht: {} } }, symbol, candles: [{ time: 1_797_000_000, open: 1, high: 1, low: 1, close: 1 }], barSeconds: 300, asOf: 1_797_400_000, dob: true });
  pane.refresh(args());
  await vi.waitFor(() => expect(pane.dobs()).toEqual({ fehler: 'offline' }));
  expect(run.mock.calls.map(([x]) => !!x.nurDobs)).toEqual([false, true]);
  pane.refresh(args());
  await vi.waitFor(() => expect(pane.dobs()?.pairs).toEqual([{ id: 'p' }]));
  // Nur die DOBs neu, keine zweite Pane-Anfrage.
  expect(run.mock.calls.map(([x]) => !!x.nurDobs)).toEqual([false, true, true]);
  // Wechsel DOB-Indikator → nur Menüpunkt DOBs (imTrend): nur die DOBs neu, mit dem Modus an den Worker; gleicher Modus fragt nicht erneut.
  pane.refresh({ ...args(), dob: 'imTrend' });
  expect(pane.dobs()).toBeNull(); // die Liste des alten Modus gilt nicht mehr
  await vi.waitFor(() => expect(run).toHaveBeenCalledTimes(4));
  expect(run.mock.calls.at(-1)[0]).toMatchObject({ nurDobs: true, dob: 'imTrend' });
  await vi.waitFor(() => expect(pane.dobs()?.pairs).toEqual([{ id: 'p' }]));
  pane.refresh({ ...args(), dob: 'imTrend' });
  expect(run).toHaveBeenCalledTimes(4);
  pane.refresh({ ...args('GBPUSD'), dob: false });
  expect(pane.dobs()).toBeNull();
});
