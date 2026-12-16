// fetchCandleRangeCached: Kerzen ab festem Start über den IndexedDB-Cache, nur fehlende Stücke werden geholt (Struktur-2.0-Pane).
import { afterEach, expect, it, vi } from 'vitest';
import { fakeIndexedDb } from './helpers/fakeIndexedDb.js';

afterEach(() => vi.unstubAllGlobals());

const H = 3600, START = 1_000_000 * H, ARCHIV_AB = START + 100 * H, JETZT = START + 400 * H;
const kerze = time => ({ time, open: 1, high: 1, low: 1, close: 1 });
const archiv = Array.from({ length: 300 }, (_, i) => kerze(ARCHIV_AB + i * H)); // letzte Kerze JETZT - 1 H, um JETZT geschlossen
const ladeBereich = vi.fn(async (_s, _b, von, bis) => archiv.filter(c => c.time >= von && c.time <= bis));

it('holt nur, was die Coverage nicht deckt; vor dem Archivbeginn wird nicht erneut gefragt', async () => {
  vi.stubGlobal('indexedDB', fakeIndexedDb());
  const { fetchCandleRangeCached } = await import('../src/candleCache.js');
  const erst = await fetchCandleRangeCached(ladeBereich, 'XAUUSD', '1h', START, START + 250 * H, JETZT);
  expect(erst).toEqual(archiv.filter(c => c.time <= START + 250 * H));
  expect(ladeBereich).toHaveBeenCalledTimes(1);

  // Gleicher Bereich: kein Abruf, obwohl die erste Kerze nach dem Start liegt.
  expect(await fetchCandleRangeCached(ladeBereich, 'XAUUSD', '1h', START, START + 250 * H, JETZT)).toEqual(erst);
  expect(ladeBereich).toHaveBeenCalledTimes(1);

  // Später: nur der Rest ab dem gedeckten Ende.
  const bis = await fetchCandleRangeCached(ladeBereich, 'XAUUSD', '1h', START, JETZT, JETZT);
  expect(bis).toEqual(archiv);
  expect(ladeBereich).toHaveBeenLastCalledWith('XAUUSD', '1h', START + 250 * H + 1, JETZT);

  // Nach der letzten geschlossenen Kerze (eine offene läge dort) fragt der nächste Abruf neu, nicht die Historie.
  await fetchCandleRangeCached(ladeBereich, 'XAUUSD', '1h', START, JETZT, JETZT);
  expect(ladeBereich).toHaveBeenLastCalledWith('XAUUSD', '1h', JETZT - H + 1, JETZT);
});

it('hängt das Archiv grob hinterher, gilt nur bis zur letzten gelieferten Kerze als gedeckt (kein vergifteter Cache)', async () => {
  vi.stubGlobal('indexedDB', fakeIndexedDb());
  vi.resetModules();
  const { fetchCandleRangeCached } = await import('../src/candleCache.js');
  const steht = archiv.slice(0, 150), letzte = steht.at(-1).time; // Archiv steht ~6 Tage vor JETZT
  const holen = vi.fn(async (_s, _b, von, bis) => steht.filter(c => c.time >= von && c.time <= bis));
  await fetchCandleRangeCached(holen, 'GBPUSD', '1h', START, JETZT, JETZT);
  await fetchCandleRangeCached(holen, 'GBPUSD', '1h', START, JETZT, JETZT);
  expect(holen).toHaveBeenLastCalledWith('GBPUSD', '1h', letzte + 1, JETZT);
});
