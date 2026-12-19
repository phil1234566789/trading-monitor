// Die Fraktal-/Trend-Logik selbst ist woanders getestet (marketStructureAnalysis-Tests, setup1ParityGuard). Hier nur die Orchestrierung:
// Fenster der H1-Pivots (Strukturstart bzw. rollierend), feste Alarm-Perioden, leere Kerzen.
import { describe, expect, it, vi } from "vitest";
const runs = vi.hoisted(() => []);
vi.mock("../src/chartStructureWorkerClient.js", () => ({
  createChartStructureWorker: () => ({ run: async (input) => { runs.push(input); return null; }, dispose() {}, cancel() {} }),
}));
import { usePriceChartMarketStructure } from "../src/composables/usePriceChartMarketStructure.js";
import { SETUP1_H1_STRUCTURE } from "../src/setup1Detection.js";
import h1 from "./fixtures/gbpusd-h1-2026-07-08-long-setup.json";

const NOW = h1[h1.length - 1].time + 3600;
async function h1Job(candles, structureStartTime) {
  const api = usePriceChartMarketStructure();
  api.create();
  api.computeH1Pivots(candles, { symbol: "GBPUSD", replayUntil: NOW, structureStartTime });
  await api.refreshMarketStructure({ h1CandlesClipped: candles, symbol: "GBPUSD" });
  api.dispose();
  return runs.at(-1);
}
const earliest = (job) => Math.min(...[...job.pivotsOuter, ...job.pivotsInner].map((p) => p.pivotTime));

describe("H1-Pivots der Struktur im Chart", () => {
  it("rechnet mit den Perioden des Alarms", async () => {
    const job = await h1Job(h1, h1[0].time);
    expect([job.periodOuter, job.periodInner]).toEqual([SETUP1_H1_STRUCTURE.periodOuter, SETUP1_H1_STRUCTURE.periodInner]);
  });

  it("zählt ab dem Strukturstart, ohne Strukturstart nur das rollierende Fenster des Alarms", async () => {
    const rollingCutoff = NOW - SETUP1_H1_STRUCTURE.lookbackHours * 3600;
    const rolling = earliest(await h1Job(h1, null));
    const fixed = earliest(await h1Job(h1, h1[0].time));
    expect(rolling).toBeGreaterThanOrEqual(rollingCutoff);
    expect(fixed).toBeGreaterThanOrEqual(h1[0].time);
    expect(fixed).toBeLessThan(rollingCutoff);
  });

  it("ohne Kerzen keine Pivots", async () => {
    const job = await h1Job([], h1[0].time);
    expect([job.pivotsOuter, job.pivotsInner]).toEqual([null, null]);
  });

  it("frische Instanz: keine H1-Kerzen, keine Fib-Level", () => {
    const { getRangesH1Candles, getCurrentFibLevels } = usePriceChartMarketStructure();
    expect(getRangesH1Candles()).toEqual([]);
    expect(getCurrentFibLevels()).toEqual([]);
  });
});
