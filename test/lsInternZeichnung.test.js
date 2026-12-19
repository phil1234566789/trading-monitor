// Zeichnung und Pins der internen LQ-Sweeps: Schalter getrennt von extern, eigenes Label und eigene Farbe, pinnbar und im Cockpit wählbar.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderH4Analyse } from "../src/h4AnalyseRendering.js";
import { createH4PinListen, h4PinQuellen } from "../src/h4AnalysePins.js";
import { chartObjectLabel, chartObjectPinCandidates, chartObjectRoleHit } from "../src/chartObjectRegistry.js";
import { cssColor } from "../src/chartColors.js";

const T0 = Date.parse("2026-02-25T12:00:00Z") / 1000;
const ls = (typ, i, preis, sweep, rest = {}) => ({ typ, zeit: T0 + i * 300, preis, sweepZeit: T0 + sweep * 300, ...rest });
const extern = ls("low", 4, 102, 9), intern = ls("low", 1, 100, 10, { intern: true }), internAlt = ls("low", 0, 99, 8, { intern: true });
const candles = Array.from({ length: 12 }, (_, i) => ({ time: T0 + i * 300, open: 103, high: 104, low: 102.5, close: 103 }));
function zeichne(sicht, tf = "M5") {
  const state = { tf, primitives: [], pins: createH4PinListen(tf) };
  renderH4Analyse({ attachPrimitive() {}, detachPrimitive() {} }, { asOf: T0 + 3600, trend: "up", ls: [extern], lsIntern: [internAlt, intern], retests: [], targets: [], ranges: [], protected: [] }, state, candles, 300, sicht);
  return state;
}
const labels = (s) => s.primitives.map((p) => p._options.label);

describe("interne LQ-Sweeps im Chart", () => {
  it("Standard: nur extern; beide Schalter wirken unabhängig", () => {
    expect(labels(zeichne({}))).toEqual(["M5-LS"]);
    expect(labels(zeichne({ lqSweepsIntern: true }))).toEqual(["M5-LS", "M5-LS intern"]);
    expect(labels(zeichne({ lqSweepsExtern: false, lqSweepsIntern: true }))).toEqual(["M5-LS intern"]);
    expect(labels(zeichne({ lqSweepsExtern: false, lqSweepsIntern: false }))).toEqual([]);
  });
  it("je Seite nur der jüngste interne Sweep, eigene Farbe", () => {
    const p = zeichne({ lqSweepsExtern: false, lqSweepsIntern: true }).primitives;
    expect(p.map((x) => x._level.price)).toEqual([intern.preis]);
    expect(p[0]._options.color).toBe(cssColor("h4AnalyseInternSweep"));
    expect(cssColor("h4AnalyseInternSweep")).not.toBe(cssColor("h4AnalyseSweep"));
  });
  it("H1 heißt nach der Inducement-Stufe mit Zusatz intern", () => {
    expect(labels(zeichne({ lqSweepsIntern: true }, "1H")).at(-1)).toBe("1H Minor Inducement intern");
  });
  it("ist pinnbar und im Trade-Setup-Cockpit wählbar, ohne Verwechslung mit dem externen", () => {
    const quellen = h4PinQuellen(zeichne({ lqSweepsIntern: true }).pins).map((q) => ({ ...q, primitives: q.primitives.map((p) => ({ h4Pin: p.h4Pin, distanceTo: () => (p.h4Pin.label.endsWith("intern") ? 0 : 99) })) }));
    const ctx = { symbol: "XAUUSD", currentBar: "5m" }, [pin, ...mehr] = chartObjectPinCandidates(0, 0, quellen, ctx, 5);
    expect(mehr).toEqual([]);
    expect(pin.type).toBe("m5_analyse_ls");
    expect(chartObjectLabel(pin.type, pin.snapshot, "XAUUSD")).toMatch(/^M5-LS intern/);
    expect(chartObjectRoleHit(0, 0, quellen, ctx, 5, () => null)).toMatchObject({ chartObject: { type: "m5_analyse_ls", key: pin.key } });
  });
  it("alte LS-Pins ohne intern und mit Version v1 bleiben lesbar", () => {
    const alt = { label: "1H Medium Inducement", dir: -1, price: 1.31, from: T0, to: T0 + 3600, styleKey: "h4AnalyseSweep", algoVersion: "h1-analyse-v1" };
    expect(chartObjectLabel("h1_analyse_ls", alt, "GBPUSD")).toMatch(/^1H Medium Inducement/);
  });
});

describe("Schalter", () => {
  let store;
  beforeEach(() => {
    store = {}; vi.resetModules();
    vi.stubGlobal("localStorage", { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } });
  });
  const sicht = async (tf) => (await import("../src/composables/useAnalyseToggles.js")).useAnalyseToggles().strukturAnalysen.value[tf].sicht;
  it("Standard: extern an, intern aus, auf M5 und H1; H4 hat keinen der beiden", async () => {
    for (const tf of ["M5", "1H"]) expect(await sicht(tf)).toMatchObject({ lqSweepsExtern: true, lqSweepsIntern: false });
    expect(Object.keys(await sicht("4H")).filter((k) => k.startsWith("lqSweeps"))).toEqual([]);
  });
  it("übernimmt den gespeicherten Stand des früheren Schalters LQ-Sweeps", async () => {
    store["trading-monitor:showM5LqSweeps"] = "false";
    expect((await sicht("M5")).lqSweepsExtern).toBe(false);
    expect(store["trading-monitor:showM5LqSweepsExtern"]).toBe("false");
  });
});
