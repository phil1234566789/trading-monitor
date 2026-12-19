// H4-Analyse-Objekte über die Chartobjekt-Registry pinnbar: alles Gezeichnete, eindeutige Schlüssel, Snapshot, Menü, Filter, Halo, TSC-Rollen.
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import { analyse, kette, ladeKerzen } from "./h4AbnahmeStand.js";
import { replayKerzen } from "./helpers/replay.js";
import { renderH4Analyse } from "../src/h4AnalyseRendering.js";
import { createH4PinListen, h4PinQuellen } from "../src/h4AnalysePins.js";
import { applyChartObjectHighlights, chartObjectId, chartObjectItem, chartObjectLabel, chartObjectLine, chartObjectPinCandidates, chartObjectPinKey, chartObjectRoleTarget } from "../src/chartObjectRegistry.js";
import { findNearbyPinCandidates } from "../src/priceChartHitTest.js";
import { filterPins, pinTypeKey, pinTypeName } from "../src/pinListFilter.js";

const kerzen = ladeKerzen();
const ctx = { symbol: "GBPUSD", currentBar: "4h" };
const B = (s) => Date.parse(`${s}+01:00`) / 1000;
const emptyBag = { tradePrimitives: [], orderBlockPrimitives: [], liquidityPrimitives: [], tradeSetupLinkPrimitives: [],
  tradeConfirmationLinkPrimitives: [], divergencePrimitives: [], tscSetupPrimitives: [] };

// Zeichnet den Replay-Stand wie der Chart; pins und quellen sind die echten Registry-Quellen. Replay T zeigt nur bis T geschlossene Kerzen (helpers/replay.js); Fälle aus dem Replay, der die Kerze T schon zeigte, stehen bei T + 4h.
function zeichne(replay, state = { primitives: [], pins: createH4PinListen() }) {
  const asOf = B(replay);
  renderH4Analyse({ attachPrimitive() {}, detachPrimitive() {} }, analyse(kette(kerzen, asOf), asOf).a, state, replayKerzen(kerzen["4h"], asOf, "4h"), 14400);
  return { state, quellen: h4PinQuellen(state.pins), asOf };
}
const alle = ({ quellen }) => quellen.flatMap((q) => q.primitives.map((p) => ({ type: q.type, p, obj: q.objectOf(p), key: chartObjectPinKey(q.type, "GBPUSD", "4h", q.objectOf(p)) })));
const finde = (z, label) => alle(z).find((o) => o.obj.label === label);

describe("H4 Analyse pinnen", () => {
  it("jedes gezeichnete Objekt ist pinnbar, Schlüssel eindeutig, Linien vollständig", () => {
    for (const replay of ["2026-01-21T11:00", "2026-01-30T15:00", "2026-02-02T19:00", "2026-02-04T11:00", "2026-02-09T19:00"]) {
      const z = zeichne(replay), objekte = alle(z);
      expect(objekte.length).toBe(z.state.primitives.length);
      expect(new Set(objekte.map((o) => `${o.type}:${o.key}`)).size).toBe(objekte.length);
      for (const { type, obj } of objekte) {
        const l = chartObjectLine(type, chartObjectPinCandidates(0, 0, [{ type, primitives: [{ distanceTo: () => 0 }], objectOf: () => obj }], ctx, 1)[0].snapshot);
        expect(Number.isFinite(l.price) && Number.isFinite(l.from) && !!l.styleKey).toBe(true);
      }
    }
  });

  it("alle Arten: 4H-/1H-Retest, POI-OB, LS, Trend-Range, Protected/CHoCH, Targets, POI", () => {
    const labels = new Set(["2026-01-30T15:00", "2026-02-02T19:00", "2026-02-09T19:00"].flatMap((r) => alle(zeichne(r)).map((o) => o.obj.label)));
    for (const l of ["4H-OB Retest", "1H-OB Retest", "4H Medium Inducement", "Uptrend.low", "Uptrend.high", "Protected", "Long-Target", "Short-Target", "Short-POI"]) expect(labels).toContain(l);
    expect([...labels].some((l) => l === "CHoCH" || l.endsWith("· CHoCH"))).toBe(true);
  });

  it("Snapshot trägt Label, Kanten, Zeiten, Richtung, Gold, Wahrscheinlichkeit und asOf", () => {
    const z = zeichne("2026-02-02T07:00");
    const snap = (o) => chartObjectPinCandidates(0, 0, [{ type: o.type, primitives: [{ distanceTo: () => 0 }], objectOf: () => o.obj }], ctx, 1)[0].snapshot;
    const box = snap(finde(z, "4H-OB Retest"));
    expect(box).toMatchObject({ label: "4H-OB Retest", dir: -1, startTime: B("2026-01-30T19:00"), retestTime: B("2026-02-01T23:00"), gold: true, asOf: z.asOf, algoVersion: "h4-analyse-v2" });
    expect([box.bottom, box.top, box.price]).toEqual([expect.closeTo(1.36996, 6), expect.closeTo(1.37573, 6), expect.closeTo(1.36996, 6)]);
    expect(chartObjectLabel("h4_analyse_ob", box, "GBPUSD")).toBe("4H-OB Retest 1,36996–1,37573 (gold)");
    // Wahrscheinlichkeit an 02.02. 15:00: an 03:00 ist sie seit der LS-Kraft ohne Fib neutral, und neutral steht nicht im Label.
    const z2 = zeichne("2026-02-02T19:00"), ziel = snap(finde(z2, "Long-Target"));
    expect(ziel).toMatchObject({ seite: "long", art: "target", wahrscheinlichkeit: "wahrscheinlich", asOf: z2.asOf, from: z2.asOf, to: null });
    expect(chartObjectLabel("h4_analyse_target", ziel, "GBPUSD")).toBe("Long-Target 1,37873 (wahrscheinlich)");
  });

  it("POI nur als Box pinnbar; die Schlüssel der Boxen bleiben wie bei älteren Pins", () => {
    const z = zeichne("2026-02-02T07:00"), poi = finde(z, "4H-OB Retest");
    expect([poi.type, poi.obj.key]).toEqual(["h4_analyse_ob", `POI-OB|-1|${B("2026-01-30T19:00")}|${z.asOf}`]);
    expect(alle(z).filter((o) => o.type === "h4_analyse_target").map((o) => o.obj.art)).toEqual(["target", "target"]);
    const retest = finde(zeichne("2026-02-10T19:00"), "4H-OB Retest");
    expect(retest.obj.key).toBe(`4H-OB Retest|-1|${retest.obj.startTime}|${retest.obj.retestTime}`);
  });

  it("derselbe Wert zu verschiedenen Ständen gibt eigene Schlüssel bei Target, POI und POI-OB, LS und Range bleiben gleich", () => {
    const a = zeichne("2026-02-03T03:00"), b = zeichne("2026-02-03T07:00");
    for (const l of ["Short-POI", "Short-Target"]) {
      expect(finde(a, l).key).not.toBe(finde(b, l).key);
      expect(finde(a, l).obj.price ?? finde(a, l).obj.top).toBe(finde(b, l).obj.price ?? finde(b, l).obj.top);
    }
    // Die LS-Linie hier ist das Low 26.01. 07:00, beim Sweep 5 Handelstage alt: „4H Major Inducement“.
    for (const l of ["4H Major Inducement", "Uptrend.low"]) expect(finde(a, l).key).toBe(finde(b, l).key);
  });

  it("Pin-Menü: nächstes Objekt zuerst, Filter und Typname greifen", () => {
    const z = zeichne("2026-02-02T19:00");
    const quellen = z.quellen.map((q) => ({ ...q, primitives: q.primitives.map((p) => ({ h4Pin: p.h4Pin, distanceTo: () => (p.h4Pin.label === "Short-Target" ? 1 : p.h4Pin.label === "Short-POI" ? 5 : 30) })) }));
    const kandidaten = findNearbyPinCandidates(0, 0, { ...emptyBag, chartObjectSources: quellen }, ctx);
    expect(kandidaten.slice(0, 2).map((c) => c.snapshot.label)).toEqual(["Short-Target", "Short-POI"]);
    const entry = { kind: "chart_object", chartObject: { type: kandidaten[0].type, key: kandidaten[0].key, instrument: "GBPUSD", timeframe: "4h", snapshot: kandidaten[0].snapshot } };
    expect(pinTypeName(pinTypeKey(entry))).toBe("H4 Analyse: Target/POI");
    expect(filterPins([entry], { instruments: ["GBPUSD"], types: ["chart_object:h4_analyse_target"], from: z.asOf, to: z.asOf })).toEqual([entry]);
    expect(filterPins([entry], { types: ["chart_object:h4_analyse_ob"] })).toEqual([]);
  });

  it("Halo auf der Box, Neuzeichnen hält die Quellen in-place aktuell", () => {
    const z = zeichne("2026-02-01T23:00"), box = finde(z, "Short-POI");
    applyChartObjectHighlights(z.quellen, ctx, new Set([chartObjectId(box.type, box.key)]), null);
    expect(box.p._options).toMatchObject({ inPinContext: true, isSelectedPin: false });
    expect(box.p._options.pinColor).toBeTruthy();
    zeichne("2026-02-04T11:00", z.state);
    expect(finde(z, "4H-OB Retest").p).not.toBe(box.p);
    expect(alle(z).length).toBe(z.state.primitives.length);
    renderH4Analyse({ attachPrimitive() {}, detachPrimitive() {} }, null, z.state, [], 14400);
    expect(alle(z)).toEqual([]);
  });

  it("TSC-Rollen: Linien wählbar mit Preis und Zeit, Boxen als Fläche erst nach den OB-Zonen (chartObjectRoleHit)", () => {
    const z = zeichne("2026-02-02T07:00"), target = finde(z, "Short-Target");
    const rollen = z.quellen.filter((q) => !q.flaeche);
    expect(z.quellen.filter((q) => q.flaeche).map((q) => q.type)).toEqual(["h4_analyse_ob"]);
    const quelle = rollen.filter((q) => q.type === target.type).map((q) => ({ ...q, primitives: [{ h4Pin: target.obj, distanceTo: () => 2 }] }));
    expect(chartObjectRoleTarget(0, 0, quelle, ctx, 6)).toMatchObject({ kind: "chart_object", price: expect.closeTo(1.36425, 6), sourceTime: z.asOf, touchedTime: null });
    const ls = finde(z, "4H Medium Inducement");
    expect(chartObjectItem({ type: ls.type, snapshot: ls.obj, timeframe: "4h" }).touchedTime).toBe(ls.obj.to);
  });

  it("PriceChart hängt die Quellen ein und aktualisiert die Pins nach jedem H4-Refresh", () => {
    const src = fs.readFileSync(new URL("../src/components/PriceChart.vue", import.meta.url), "utf8");
    expect(src).toMatch(/chartObjectPinSources = \[\.\.\.liquidityPinSources, \.\.\.priceChartStructure2\.pinSources\]/);
    const fn = src.slice(src.indexOf("function refreshStructure2Internal()"), src.indexOf("function refreshRsiDivergenceInternal()"));
    expect(fn).toContain("refreshPinnedChartObjects();");
    expect(src).toMatch(/chartObjectRoleSources=\[\.\.\.chartObjectPinSources,/);
  });
});
