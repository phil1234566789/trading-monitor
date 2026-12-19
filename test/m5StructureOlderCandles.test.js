// M5-Struktur: liegt der Anker (Start der innersten 1h-Ebene bzw. 1h-Outer-Start) vor der ältesten
// geladenen M5-Kerze, lädt der Composable die Lücke einmalig nach (loadOlderM5).
import { describe, expect, it, vi } from "vitest";
vi.mock('../src/chartStructureWorkerClient.js', () => import('./helpers/inlineChartStructureWorker.js'));
vi.mock('../src/candleCache.js', () => ({ fetchCandlesCached: (fetch, ...args) => fetch(...args.slice(0,4)) }));

vi.mock("../src/forexCandles.js", () => ({ fetchInitialCandles: vi.fn(async () => []) }));

const { fetchInitialCandles } = await import("../src/forexCandles.js");
const { usePriceChartMarketStructure } = await import("../src/composables/usePriceChartMarketStructure.js");

const m5 = (from, n) => Array.from({ length: n }, (_, i) => ({ time: from + i * 300, open: 1, high: 1.001, low: 0.999, close: 1 }));

describe("M5-Struktur lädt fehlende Kerzen bis zum Anker nach", () => {
  it("fragt genau die Lücke zwischen Anker und ältester geladener Kerze an, nur einmal", async () => {
    const ms = usePriceChartMarketStructure();
    ms.create();
    const anchor = 1_000_000;
    // setzt outerCutoff = anchor (fixer Start), ohne 1h-Kerzen gibt es keinen State -> Fallback greift
    ms.computeH1Pivots(m5(anchor, 30), { replayUntil: anchor + 90000, structureStartTime: anchor });
    const loaded = m5(anchor + 300 * 1000, 50); // beginnt 1000 Kerzen nach dem Anker
    const args = { m5CandlesClipped: loaded, symbol: "GBPUSD", replayUntil: null };
    await Promise.all([ms.refreshM5Structure(args), ms.refreshM5Structure(args)]);
    expect(fetchInitialCandles).toHaveBeenCalledTimes(1);
    expect(fetchInitialCandles).toHaveBeenCalledWith("GBPUSD", "5m", 1020, loaded[0].time * 1000);
    ms.dispose();
  });
});
