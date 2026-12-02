// Zeichnung „H4 Analyse“ (src/structure2/h4Analyse.js): retestete 4H-/1H-OBs als Box bis zum Retest,
// je Seite der jüngste gültige 4H-LS als Strecke vom Pivot bis zur Sweep-Kerze, jedes Protected Pivot bis es nachrückt („Protected“) oder bricht („CHoCH“). Targets und POIs rechts der letzten Kerze, der POI-OB als Box (gold nach dem Retest). Ersetzt bei jedem Aufruf die vorige Zeichnung.
import { OrderBlockPrimitive } from "./orderBlocks.js";
import { LiquidityLinePrimitive } from "./liquidity.js";
import { cssColor, cssColorScaled } from "./chartColors.js";
import "./h4AnalysePins.js";
import { TRADE_SETUP_OB_FILL_RATIO, TRADE_SETUP_OB_BORDER_RATIO } from "./priceChartConstants.js";

// Länge der Target-/POI-Strecke in Chart-Kerzen, beginnend eine Kerze rechts der letzten.
const TARGET_BARS = 10;
// Wahrscheinliches Target dick und fett, unwahrscheinliches dünn und in Klammern.
const TARGET_STIL = {
  wahrscheinlich: { lineWidth: 4, labelBold: true, text: l => l },
  neutral: { lineWidth: 2, text: l => l },
  unwahrscheinlich: { lineWidth: 1, text: l => `(${l})` },
};

// Höchstens ein bärischer (gesweeptes Hoch) und ein bullischer LS (gesweeptes Tief), jeweils der mit dem jüngsten Sweep, auf derselben
// Kerze das äußerste Level, damit der Chart lesbar bleibt. analyse.ls bleibt vollständig.
export function gezeichneteLs(ls) {
  const bester = (typ, weiter) => ls.filter((p) => p.typ === typ)
    .reduce((a, p) => (!a || p.sweepZeit > a.sweepZeit || (p.sweepZeit === a.sweepZeit && weiter(p.preis, a.preis)) ? p : a), null);
  return [bester("high", (x, y) => x > y), bester("low", (x, y) => x < y)].filter(Boolean);
}

export function renderH4Analyse(series, analyse, state, candles, barSeconds) {
  for (const p of state.primitives) series.detachPrimitive(p);
  state.primitives = [];
  for (const liste of Object.values(state.pins ?? {})) liste.length = 0; // in-place: die Listen sind Registry-Quellen
  if (!analyse || !candles.length) return;
  const { asOf } = analyse;
  // Halo-Farben je Refresh; die Registry kippt nur inPinContext/isSelectedPin (chartObjectRegistry.js).
  const halo = { pinColor: cssColor("pin"), hoverColor: cssColor("tradeHover") };
  const zeichne = (primitive, type, obj) => {
    primitive.h4Pin = { ...obj, asOf };
    series.attachPrimitive(primitive);
    state.primitives.push(primitive);
    state.pins?.[type].push(primitive);
  };
  const box = ({ top, bottom, startTime, endTime, touched, dir, retestZeit = null }, color, label, gold = false) => {
    const primitive = new OrderBlockPrimitive(
      { top, bottom, startTime, endTime, touched },
      { fillColor: cssColorScaled(color, TRADE_SETUP_OB_FILL_RATIO), borderColor: cssColorScaled(color, TRADE_SETUP_OB_BORDER_RATIO),
        borderWidth: 1, textColor: "rgba(255, 255, 255, 0.9)", label, ...halo },
      candles,
    );
    // Der POI-OB hängt am Stand, Retest-Boxen an ihrem Retest.
    zeichne(primitive, "h4_analyse_ob", { label, dir, top, bottom, startTime, retestTime: retestZeit, gold, styleKey: color,
      key: `${label}|${dir}|${startTime}|${label === "POI-OB" ? asOf : retestZeit}` });
  };
  // Ist der goldene POI der Trend-Seite derselbe OB wie der 4H-Retest, bleibt nur dessen Box, in Gold.
  const tp = analyse.trendPoi;
  const tpIstRetest = !!tp?.gold && analyse.ob4H?.startTime === tp.ob.startTime && analyse.ob4H.dir === tp.ob.dir;
  for (const [ob, label] of [[analyse.ob4H, "4H-OB Retest"], [analyse.ob1H, "1H-OB Retest"]]) {
    const gold = tpIstRetest && ob === analyse.ob4H;
    if (ob) box({ ...ob, endTime: ob.retestZeit, touched: true }, gold ? "dobPoi" : "h4AnalyseOb", label, gold);
  }
  // pin: { type, key, to (Ende der Linie, null = offen), label, ... }
  const strecke = (p, bis, styleKey, label, pin, options = {}) => {
    const ls = new LiquidityLinePrimitive({ price: p.preis, pivotTime: p.zeit, endTime: bis },
      { color: cssColor(styleKey), lineWidth: 1, dashed: true, label, forceLabel: true, labelSide: p.typ === "high" ? "end-above" : "end-below", ...halo, ...options }, candles);
    const { type, ...rest } = pin;
    zeichne(ls, type, { label, dir: p.typ === "high" ? 1 : -1, price: p.preis, from: p.zeit, styleKey, ...rest });
  };
  for (const p of gezeichneteLs(analyse.ls)) strecke(p, p.sweepZeit, "h4AnalyseSweep", "4H-LS", { type: "h4_analyse_ls", key: `${p.typ}|${p.zeit}|${p.sweepZeit}`, to: p.sweepZeit });
  // Start und Extrem je Trend; ein Protected auf dem Trend-Start steckt schon in der Range, sein Bruch steht an deren Label.
  for (const t of analyse.ranges ?? []) {
    const name = t.richtung === "up" ? "Uptrend" : "Downtrend";
    const bruch = (analyse.protected ?? []).find(p => p.ursprung && p.choch && p.typ === t.start.typ && p.zeit === t.start.zeit);
    const pin = (p, zusatz = "") => ({ type: "h4_analyse_range", key: `${name}|${p.typ}|${p.zeit}${zusatz}`, to: p.bis < asOf ? p.bis : null });
    strecke(t.start, bruch?.bis ?? t.start.bis, "h4AnalyseChoch", `${name}.${t.start.typ}${bruch ? " · CHoCH" : ""}`, pin(bruch ? { ...t.start, bis: bruch.bis } : t.start, bruch ? "|choch" : ""));
    if (t.ende) strecke(t.ende, t.ende.bis, "h4AnalyseChoch", `${name}.${t.ende.typ}`, pin(t.ende));
  }
  for (const p of analyse.protected ?? []) if (!p.ursprung) {
    strecke(p, p.bis, "h4AnalyseChoch", p.choch ? "CHoCH" : "Protected",
      { type: "h4_analyse_protected", key: `${p.typ}|${p.zeit}|${p.knownAt}${p.choch ? "|choch" : ""}`, to: p.bis < asOf ? p.bis : null, choch: p.choch });
  }
  // Long oben, Short unten beschriftet: Target und POI sind die zwei Kanten desselben OB, die Labels lägen sonst aufeinander.
  const letzte = candles.at(-1).time;
  // POI der Trend-Seite auf dem Preis des Targets der Gegenseite: eine Linie, gemeinsames Label; sonst eigene Linie.
  const tpName = tp && `${tp.seite === "long" ? "Long" : "Short"}-POI`;
  const gemeinsam = tp && analyse.targets.find(t => t.art === "target" && t.seite !== tp.seite && t.preis === tp.preis);
  const eintraege = !tp || gemeinsam ? analyse.targets : [...analyse.targets, { art: "poi", ...tp }];
  const poiBox = (t) => box({ ...t.ob, endTime: letzte, touched: true, retestZeit: t.retestZeit }, t.gold ? "dobPoi" : t.seite === "long" ? "h4AnalyseLong" : "h4AnalyseShort", "POI-OB", t.gold);
  for (const t of barSeconds ? eintraege : []) {
    const zusatz = t === gemeinsam ? ` · ${tpName}` : "", poi = t === gemeinsam ? tp : t;
    const lang = t.seite === "long";
    const { text, ...stil } = TARGET_STIL[t.wahrscheinlichkeit ?? "neutral"], name = `${lang ? "Long" : "Short"}-${t.art === "poi" ? "POI" : "Target"}`;
    strecke({ typ: lang ? "high" : "low", zeit: letzte + barSeconds, preis: t.preis }, letzte + (1 + TARGET_BARS) * barSeconds,
      lang ? "h4AnalyseLong" : "h4AnalyseShort", text(name) + zusatz,
      { type: "h4_analyse_target", key: `${t.seite}|${t.art}|${t.preis}|${asOf}`, from: asOf, to: null, label: name + zusatz, art: t.art, seite: t.seite,
        wahrscheinlichkeit: t.wahrscheinlichkeit ?? null, gold: poi.gold ?? null, obStartTime: poi.ob?.startTime ?? null },
      { dashed: false, ...stil, futureBarSeconds: barSeconds });
    if (poi.ob && !(tpIstRetest && poi.ob === tp.ob)) poiBox(poi);
  }
}
