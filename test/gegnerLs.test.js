// Gegner-LS der M5 Analyse: LS gegen den angezeigten Trend, eigene Farbe und dicker. H4/H1 bleiben wie sie sind.
import { describe, it, expect } from "vitest";
import { istGegnerLs, strukturAnalyse, analyzeChain } from "../src/chartTechnik/index.ts";
import { LIB_CASES } from "../src/libDocsCases.js";
import { renderH4Analyse } from "../src/h4AnalyseRendering.js";
import { createH4PinListen, h4PinQuellen } from "../src/h4AnalysePins.js";
import { chartObjectLine, chartObjectPinKey, chartObjectRoleTarget } from "../src/chartObjectRegistry.js";
import { cssColor } from "../src/chartColors.js";

const hoch = { typ: "high", zeit: 300, preis: 110, sweepZeit: 1200 }, tief = { typ: "low", zeit: 600, preis: 90, sweepZeit: 1500 };
const kerzen = Array.from({ length: 10 }, (_, i) => ({ time: i * 300, open: 100, high: 105, low: 95, close: 100 }));
const zeichne = (tf, trend, ls = [hoch, tief], sicht = {}, candles = kerzen) => {
  const state = { tf, primitives: [], pins: createH4PinListen(tf) };
  renderH4Analyse({ attachPrimitive() {}, detachPrimitive() {} }, { asOf: candles.at(-1).time + 300, trend, ls, retests: [], targets: [] }, state, candles, 300, sicht);
  return { state, stil: Object.fromEntries(state.primitives.map(p => [p.h4Pin.dir === 1 ? "high" : "low", [p.h4Pin.styleKey, p._options.lineWidth, p._options.color]])) };
};
const GEGNER = ["h4AnalyseGegnerSweep", 2, cssColor("h4AnalyseGegnerSweep")], NORMAL = ["h4AnalyseSweep", 1, cssColor("h4AnalyseSweep")];

describe("istGegnerLs", () => {
  it.each([["down", tief, true], ["up", hoch, true], ["down", hoch, false], ["up", tief, false], [null, hoch, false], [null, tief, false]])(
    "Trend %s, geholtes %o: %s", (trend, ls, soll) => expect(istGegnerLs(ls, trend)).toBe(soll));
});

describe("Zeichnung", () => {
  it("M5: Gegner in eigener Farbe mit Stärke 2, der andere LS wie bisher; mit dem Trend wechselt die Seite, ohne Trend kein Gegner", () => {
    expect(GEGNER[2]).not.toBe(NORMAL[2]);
    expect(zeichne("M5", "down").stil).toEqual({ high: NORMAL, low: GEGNER });
    expect(zeichne("M5", "up").stil).toEqual({ high: GEGNER, low: NORMAL });
    expect(zeichne("M5", null).stil).toEqual({ high: NORMAL, low: NORMAL });
  });
  it.each(["4H", "1H"])("%s: keine Gegner-Farbe", tf => {
    for (const trend of ["down", "up"]) expect(zeichne(tf, trend).stil).toEqual({ high: NORMAL, low: NORMAL });
  });
  it("Schalter LQ-Sweeps extern aus: auch kein Gegner-LS", () => expect(zeichne("M5", "down", [hoch, tief], { lqSweepsExtern: false }).state.primitives).toEqual([]));

  it("echte Stände der Lib-Fälle: gezeichnet wird, was die Lib als Gegner nennt", () => {
    const faelle = LIB_CASES.filter(c => c.fn === "istGegnerLs");
    expect(faelle.some(c => c.expected.gegner)).toBe(true);
    for (const c of faelle) {
      const a = strukturAnalyse(analyzeChain({ instrument: c.source.asset, "5m": c.candles }), { tf: "M5", asOf: c.candles.at(-1).time + 300 });
      const { stil } = zeichne("M5", a.trend, a.ls, {}, c.candles), seite = (a.trend === "up") === c.expected.gegner ? "high" : "low";
      expect(stil[seite], c.name).toEqual(c.expected.gegner ? GEGNER : NORMAL);
    }
  });
});

describe("Pins", () => {
  const quelle = trend => {
    const { state } = zeichne("M5", trend, [tief]);
    return { obj: state.primitives[0].h4Pin, quellen: h4PinQuellen(state.pins) };
  };
  it("Schlüssel, Typ und Label sind als Gegner dieselben wie ohne", () => {
    const g = quelle("down"), n = quelle("up");
    expect([g.obj.styleKey, n.obj.styleKey]).toEqual(["h4AnalyseGegnerSweep", "h4AnalyseSweep"]);
    expect(g.obj.label).toBe("M5-LS");
    expect({ ...g.obj, styleKey: null }).toEqual({ ...n.obj, styleKey: null });
    const typ = q => q.quellen.find(x => x.primitives.length).type;
    expect(typ(g)).toBe(typ(n));
    expect(chartObjectPinKey(typ(g), "XAUUSD", "5m", g.obj)).toBe(chartObjectPinKey(typ(n), "XAUUSD", "5m", n.obj));
    // Alter Pin: sein Snapshot behält den alten Farbschlüssel und bleibt zeichenbar.
    expect(chartObjectLine(typ(n), n.obj)).toMatchObject({ price: 90, from: 600, to: 1500, styleKey: "h4AnalyseSweep" });
  });
  it("im Trade-Setup-Cockpit wählbar", () => {
    const q = quelle("down").quellen.filter(x => x.primitives.length).map(x => ({ ...x, primitives: x.primitives.map(p => ({ h4Pin: p.h4Pin, distanceTo: () => 0 })) }));
    expect(chartObjectRoleTarget(0, 0, q, { symbol: "XAUUSD", currentBar: "5m" }, 5)).toMatchObject({ kind: "chart_object", price: 90, sourceTime: 600 });
  });
});
