import { createSeriesMarkers } from "lightweight-charts";
import { LiquidityLinePrimitive } from "../liquidity.js";
import { cssColor } from "../chartColors.js";
import { breakRetests, breakRetestLinie } from "../chartTechnik/index.ts";

const STATUS = { wartet: "B&R wartet", haelt: "B&R hält", target: "B&R Target erreicht", nicht_gehalten: "B&R nicht gehalten" };

// Welche B&R-Ebenen ein Chart-TF zeigt: H1 bis zum H1-Chart, M5 im M5- und im H1-Chart; 4H keine (Tiefen-Schwelle dort ungemessen).
// Fremde Ebene: eigene Kerzen, asOf = Replay-Zeit bzw. jetzt, damit die laufende Kerze der Ebene nicht zählt (Lib filtert per asOf).
export function breakRetestEbenen({ bar, candles, h1Candles, m5Candles, replayUntil, nowSec, show }) {
  const asOf = replayUntil ?? nowSec, eigen = (tf, sec) => ({ tf, sec, candles, asOf: Infinity });
  const ebenen = [];
  if (show.h1) {
    if (bar === "1h") ebenen.push(eigen("H1", 3600));
    else if (["1m", "5m", "15m"].includes(bar) && h1Candles?.length) ebenen.push({ tf: "H1", sec: 3600, candles: h1Candles, asOf });
  }
  if (show.m5) {
    if (bar === "5m") ebenen.push(eigen("M5", 300));
    else if (bar === "1h" && m5Candles?.length) ebenen.push({ tf: "M5", sec: 300, candles: m5Candles, asOf });
  }
  return ebenen;
}

// Geteilter Label-Formatter: Linien beider Ebenen am selben Preis bekommen EIN gemeinsames Label statt zwei übereinander.
export function breakRetestLabels(eintraege) {
  const proPreis = new Map();
  for (const e of eintraege) (proPreis.get(e.preis) ?? proPreis.set(e.preis, []).get(e.preis)).push(e);
  return eintraege.map((e) => {
    const gruppe = proPreis.get(e.preis);
    return gruppe[0] === e ? gruppe.map((g) => `${g.tf} ${STATUS[g.status]}`).join(" · ") : "";
  });
}

// Indikator „Break & Retest“ (Indikatoren-Menü): Level-Linie bis zur Entscheidung, Break-/Retest-/Engulfing-Marker, Target solange offen.
// Erkennung und Status kommen ganz aus der Lib (breakRetests); hier wird nur gezeichnet.
export function usePriceChartBreakRetest() {
  let primitives = [], series = null, markers = null;
  function clear() {
    primitives.forEach((p) => series?.detachPrimitive(p));
    primitives = [];
    markers?.setMarkers([]);
  }
  // anzeige: Sub-Toggles (fehlender Schlüssel = an), gelten für beide Ebenen; nichtGehalten aus blendet solche B&R ganz aus, die übrigen nur ihren Marker.
  function render(target, { bar, barSeconds, candles, h1Candles, m5Candles, replayUntil, instrument, show, anzeige = {} }) {
    if (series !== target) { clear(); markers?.detach(); markers = null; series = target; }
    clear();
    if (!target || !candles?.length || !barSeconds) return;
    const ebenen = breakRetestEbenen({ bar, candles, h1Candles, m5Candles, replayUntil, nowSec: Math.floor(Date.now() / 1000), show });
    if (!ebenen.length) return;
    markers ??= createSeriesMarkers(target, []);
    const letzte = candles.at(-1).time, list = [], linien = [];
    const an = (k) => anzeige[k] !== false;
    // M5-Zeiten im H1-Chart auf die enthaltende Chart-Kerze; Linien snappt chartObjectCoordinate selbst.
    const zeit = (t) => Math.floor(t / barSeconds) * barSeconds;
    for (const e of ebenen) {
      for (const b of breakRetests(e.candles, { sec: e.sec, instrument, asOf: e.asOf })) {
        if (b.status === "nicht_gehalten" && !an("nichtGehalten")) continue;
        const short = b.richtung === "short", color = cssColor(short ? "h4AnalyseShort" : "h4AnalyseLong"), pos = short ? "aboveBar" : "belowBar";
        // Start wie im Lib-Fallbild (breakRetestLinie: Pivot → Retest); die Linie läuft weiter bis zur Entscheidung, Retest-Marker am Linienpunkt.
        const l = breakRetestLinie(b);
        linien.push({ tf: e.tf, status: b.status, preis: l.preis, zeit: l.von, typ: b.level.typ, bis: b.ende ?? letzte, color, dashed: false });
        if (b.ende == null) linien.push({ tf: e.tf, preis: b.target.preis, zeit: b.retest.zeit, typ: b.level.typ, bis: letzte, color, dashed: true, label: `${e.tf} B&R-Target` });
        if (an("break")) list.push({ time: zeit(b.break.zeit), position: pos, shape: short ? "arrowDown" : "arrowUp", color, text: `${e.tf} Break` });
        if (an("retest")) list.push({ time: zeit(b.retest.zeit), position: pos, shape: "circle", color, text: `${e.tf} Retest` });
        if (b.engulfing && an("engulfing")) list.push({ time: zeit(b.engulfing.zeit), position: pos, shape: "square", color, text: `${e.tf} Engulfing` });
      }
    }
    const levels = linien.filter((x) => !x.label), labels = breakRetestLabels(levels);
    levels.forEach((x, i) => { x.label = labels[i]; });
    for (const x of linien) {
      const p = new LiquidityLinePrimitive({ price: x.preis, pivotTime: x.zeit, endTime: x.bis },
        { color: x.color, lineWidth: 1, dashed: x.dashed, label: x.label, forceLabel: !!x.label, labelSide: x.typ === "high" ? "end-above" : "end-below" }, candles);
      target.attachPrimitive(p);
      primitives.push(p);
    }
    markers.setMarkers(list.sort((a, b) => a.time - b.time));
  }
  return { render, clear };
}
