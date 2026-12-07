// 1H-Forex-Minimum 2 Pip, Philip: „H4 bei 3 pips bleiben, H1 dann auf 2 pips“. Die 1,3-Pip-FVG vom 20.11. bleibt ohne OB, die
// 2,3-Pip-FVG vom 30.11. bildet einen. Alle drei Kopien, damit sie nicht auseinanderlaufen.
import { expect, it } from "vitest";
import { detectOrderBlocks as frontend } from "../src/chartTechnik/index.ts";
import { detectOrderBlocks as backend } from "../supabase/functions/_shared/orderBlocks.ts";
import { detectOrderBlocks as mcp } from "../src/chartTechnik/index.ts";

const t = (iso) => Date.parse(iso) / 1000;
// EURUSD 1H 20.11.2026: bullische FVG 05:00-Hoch 1,09810 bis 07:00-Tief 1,09823 = 1,3 Pip.
const candles = [ // fxcm_candles EURUSD 1h, Zeiten UTC (Berlin +1)
  { time: t("2026-11-20T03:00:00Z"), open: 1.09705, high: 1.09769, low: 1.09686, close: 1.09755 },
  { time: t("2026-11-20T04:00:00Z"), open: 1.09755, high: 1.09799, low: 1.09737, close: 1.09799 },
  { time: t("2026-11-20T05:00:00Z"), open: 1.09799, high: 1.0981, low: 1.09751, close: 1.09779 },
  { time: t("2026-11-20T06:00:00Z"), open: 1.09779, high: 1.09886, low: 1.09776, close: 1.09847 },
  { time: t("2026-11-20T07:00:00Z"), open: 1.09847, high: 1.09896, low: 1.09823, close: 1.09836 },
];
// EURUSD 1H 30.11.2026: bärische FVG 09:00-Berlin-Tief 1,09098 bis 11:00-Berlin-Hoch 1,09075 = 2,3 Pip, OB-Kerze 10:00 Berlin.
const eur3011 = [ // fxcm_candles EURUSD 1h, Zeiten UTC (Berlin +1)
  { time: t("2026-11-30T06:00:00Z"), open: 1.09187, high: 1.09191, low: 1.09116, close: 1.09137 },
  { time: t("2026-11-30T07:00:00Z"), open: 1.09137, high: 1.09205, low: 1.09117, close: 1.09148 },
  { time: t("2026-11-30T08:00:00Z"), open: 1.09148, high: 1.09229, low: 1.09098, close: 1.09172 },
  { time: t("2026-11-30T09:00:00Z"), open: 1.09172, high: 1.0925, low: 1.08969, close: 1.09018 },
  { time: t("2026-11-30T10:00:00Z"), open: 1.09018, high: 1.09075, low: 1.08966, close: 1.09035 },
];

const copies = [["frontend", frontend], ["backend", backend], ["mcp", mcp]];
it.each(copies)("%s: 1,3-Pip-FVG bildet auf 1H Forex keinen OB (Minimum 2 Pip)", (_, detect) => {
  expect(detect(candles, "1H", true)).toEqual([]);
});
it.each(copies)("%s: 1,9-Pip-FVG bildet auf 1H Forex keinen OB", (_, detect) => {
  const narrow = candles.map((c, i) => (i === 4 ? { ...c, low: 1.09829 } : c));
  expect(detect(narrow, "1H", true)).toEqual([]);
});
it.each(copies)("%s: EURUSD 30.11. 10:00 Berlin, 2,3-Pip-FVG bildet einen Short-OB 1,09098–1,0925", (_, detect) => {
  const zones = detect(eur3011, "1H", true);
  expect(zones).toHaveLength(1);
  expect(zones[0]).toMatchObject({ dir: -1, top: 1.0925, bottom: 1.09098, startTime: t("2026-11-30T09:00:00Z") });
  expect(zones[0].fvg).toBeCloseTo(0.00023, 9);
});
