// Zeichnung „H4/H1 Analyse“ (src/chartTechnik/structure2/h4Analyse.js, Ebene aus state.tf, Standard 4H): retestete 4H-/1H-OBs als Box bis zum Retest,
// je Seite der jüngste gültige 4H-LS als Strecke vom Pivot bis zur Sweep-Kerze, jedes Protected Pivot bis es nachrückt („Protected“) oder bricht („CHoCH“). Targets rechts der letzten Kerze, je Seite der POI-OB als Box bis zum Ende der Target-Strecke (gold nach dem Retest). Ersetzt bei jedem Aufruf die vorige Zeichnung.
import { OrderBlockPrimitive } from "./orderBlocks.js";
import { LiquidityLinePrimitive } from "./liquidity.js";
import { cssColor, cssColorScaled } from "./chartColors.js";
import { lineWidth } from "./chartLineWidths.js";
import { lsInducementTier, istGegnerLs, KIND_TF } from "./chartTechnik/index.ts";
import { pinTyp } from "./h4AnalysePins.js";
import { TRADE_SETUP_OB_FILL_RATIO, TRADE_SETUP_OB_BORDER_RATIO } from "./priceChartConstants.js";

// Länge der Target-Strecke und Überstand der POI-Box in Chart-Kerzen, beginnend eine Kerze rechts der letzten.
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

// 4H/1H-LS heißt nach seiner Inducement-Stufe (trading/liquidität.md), mit Ebene davor, weil H4 und H1 Analyse gleichzeitig laufen.
// M5 kennt laut Handbuch kein Inducement und bleibt „M5-LS“.
const STUFE = { minor: "Minor", medium: "Medium", major: "Major" };
const lsLabel = (p, tf) => (tf === "M5" ? "M5-LS" : `${tf} ${STUFE[lsInducementTier(p.zeit, p.sweepZeit)]} Inducement`) + (p.intern ? " intern" : "");

// sicht: Unter-Toggles für die Beschriftung von Protected, CHoCH und Trend-Start/-Extrem, für die Swing-/Intern-BOS-Strecken und (H1/M5) die externen und internen LQ-Sweeps; fehlt ein Schlüssel, wird gezeichnet, nur interne LQ-Sweeps nicht.
export function renderH4Analyse(series, analyse, state, candles, barSeconds, sicht = {}) {
  const zeig = { protected: true, choch: true, trend: true, bos: true, internBos: true, ...sicht };
  for (const p of state.primitives) series.detachPrimitive(p);
  state.primitives = [];
  for (const liste of Object.values(state.pins ?? {})) liste.length = 0; // in-place: die Listen sind Registry-Quellen
  if (!analyse || !candles.length) return;
  const { asOf } = analyse, tf = state.tf ?? "4H", typ = art => pinTyp(tf, art), retestLabel = `${tf}-OB Retest`;
  // ob1H: Feldname der h4Analyse (Abnahme-Fixture), strukturAnalyse liefert obKind.
  const obKind = analyse.obKind ?? analyse.ob1H;
  // Halo-Farben je Refresh; die Registry kippt nur inPinContext/isSelectedPin (chartObjectRegistry.js).
  const halo = { pinColor: cssColor("pin"), hoverColor: cssColor("tradeHover") };
  const zeichne = (primitive, type, obj) => {
    primitive.h4Pin = { ...obj, asOf };
    series.attachPrimitive(primitive);
    state.primitives.push(primitive);
    state.pins?.[type].push(primitive);
  };
  // key: Pin-Schlüssel; das Label steht immer da (je Seite ein POI und ein Retest, das müllt den Chart nicht voll).
  const box = ({ top, bottom, startTime, endTime, dir, retestZeit = null }, color, label, key, gold = false, options = {}) => {
    const primitive = new OrderBlockPrimitive(
      { top, bottom, startTime, endTime, touched: true },
      { fillColor: cssColorScaled(color, TRADE_SETUP_OB_FILL_RATIO), borderColor: cssColorScaled(color, TRADE_SETUP_OB_BORDER_RATIO),
        borderWidth: 1, textColor: "rgba(255, 255, 255, 0.9)", label, forceLabel: true, ...halo, ...options },
      candles,
    );
    zeichne(primitive, typ("ob"), { label, dir, top, bottom, startTime, retestTime: retestZeit, gold, styleKey: color, key });
  };
  const retestKey = (label, ob) => `${label}|${ob.dir}|${ob.startTime}|${ob.retestZeit}`;
  // Ist der goldene POI der Trend-Seite derselbe OB wie der 4H-Retest, gibt es nur die POI-Box (mit dem Pin-Schlüssel des Retests).
  const tp = analyse.trendPoi;
  const tpRetest = barSeconds && tp?.gold ? analyse.retests.find(ob => ob.startTime === tp.ob.startTime && ob.dir === tp.ob.dir) : null, tpIstRetest = !!tpRetest;
  const retest4H = analyse.retests.filter(ob => !(tpIstRetest && ob.startTime === tp.ob.startTime && ob.dir === tp.ob.dir));
  for (const [ob, label] of [...retest4H.map(ob => [ob, retestLabel]), [obKind, `${KIND_TF[tf]}-OB Retest`]]) {
    if (ob) box({ ...ob, endTime: ob.retestZeit }, "h4AnalyseOb", label, retestKey(label, ob));
  }
  // pin: { type, key, to (Ende der Linie, null = offen), label, ... }
  const strecke = (p, bis, styleKey, label, pin, options = {}) => {
    const ls = new LiquidityLinePrimitive({ price: p.preis, pivotTime: p.zeit, endTime: bis },
      { color: cssColor(styleKey), lineWidth: 1, dashed: true, label, forceLabel: true, labelSide: p.typ === "high" ? "end-above" : "end-below", ...halo, ...options }, candles);
    const { type, ...rest } = pin;
    zeichne(ls, typ(type), { label, dir: p.typ === "high" ? 1 : -1, price: p.preis, from: p.zeit, styleKey, ...rest });
  };
  // Intern und extern wählen getrennt den jüngsten Sweep je Seite: sonst verschwände ein externer LS, sobald die internen an sind.
  for (const p of [...(sicht.lqSweepsExtern === false ? [] : gezeichneteLs(analyse.ls)), ...(sicht.lqSweepsIntern ? gezeichneteLs(analyse.lsIntern ?? []) : [])]) {
    const gegner = tf === "M5" && !p.intern && istGegnerLs(p, analyse.trend);
    const styleKey = p.intern ? "h4AnalyseInternSweep" : gegner ? "h4AnalyseGegnerSweep" : "h4AnalyseSweep";
    strecke(p, p.sweepZeit, styleKey, lsLabel(p, tf), { type: "ls", key: `${p.typ}|${p.zeit}|${p.sweepZeit}`, to: p.sweepZeit }, gegner ? { lineWidth: lineWidth(styleKey) } : {});
  }
  // Start und Extrem je Trend; ein Protected auf dem Trend-Start steckt schon in der Range, sein Bruch steht an deren Label.
  for (const t of analyse.ranges ?? []) {
    const name = t.richtung === "up" ? "Uptrend" : "Downtrend";
    const bruch = (analyse.protected ?? []).find(p => p.ursprung && p.choch && p.typ === t.start.typ && p.zeit === t.start.zeit);
    const pin = (p, zusatz = "") => ({ type: "range", key: `${name}|${p.typ}|${p.zeit}${zusatz}`, to: p.bis < asOf ? p.bis : null });
    // Die Sicht-Toggles blenden nur Beschriftungen aus; Linie und Pin-Label bleiben.
    const text = [zeig.trend && `${name}.${t.start.typ}`, bruch && zeig.choch && "CHoCH"].filter(Boolean).join(" · ");
    strecke(t.start, bruch?.bis ?? t.start.bis, "h4AnalyseChoch", `${name}.${t.start.typ}${bruch ? " · CHoCH" : ""}`, pin(bruch ? { ...t.start, bis: bruch.bis } : t.start, bruch ? "|choch" : ""), { label: text });
    if (t.ende) strecke(t.ende, t.ende.bis, "h4AnalyseChoch", `${name}.${t.ende.typ}`, pin(t.ende), { label: zeig.trend ? `${name}.${t.ende.typ}` : "" });
  }
  for (const p of analyse.protected ?? []) if (!p.ursprung) {
    strecke(p, p.bis, "h4AnalyseChoch", p.choch ? "CHoCH" : "Protected",
      { type: "protected", key: `${p.typ}|${p.zeit}|${p.knownAt}${p.choch ? "|choch" : ""}`, to: p.bis < asOf ? p.bis : null, choch: p.choch },
      (p.choch ? zeig.choch : zeig.protected) ? {} : { label: "" });
  }
  // BOS kommt neu dazu und blendet deshalb ganz aus (die anderen Toggles nur ihr Label, ihre Linien gab es schon vorher).
  if (zeig.bos) for (const b of analyse.bos ?? []) strecke(b, b.bis, "h4AnalyseBos", `BOS-${b.nr}`, { type: "bos", key: `${b.typ}|${b.zeit}|${b.bis}`, to: b.bis });
  // Interne BOS (internBos, internerZickzack.js): gebrochenes Pivot bis zur Bruchkerze, nr je internem Schenkel.
  if (zeig.internBos) for (const b of analyse.internBos ?? []) {
    const p = { typ: b.richtung === "up" ? "high" : "low", zeit: b.level.zeit, preis: b.level.preis };
    strecke(p, b.zeit, "h4AnalyseInternBos", `BOS-${b.nr}`, { type: "bos", key: `intern|${p.typ}|${p.zeit}|${b.zeit}`, to: b.zeit });
  }
  if (!barSeconds) return;
  // Long oben, Short unten beschriftet: ein Target liegt auf einer Kante der POI-Box, deren Label liegt auf der anderen Seite (labelEdge).
  const letzte = candles.at(-1).time, ende = letzte + (1 + TARGET_BARS) * barSeconds;
  for (const t of analyse.targets) if (t.art === "target") {
    const lang = t.seite === "long";
    const { text, ...stil } = TARGET_STIL[t.wahrscheinlichkeit], name = `${lang ? "Long" : "Short"}-Target`;
    strecke({ typ: lang ? "high" : "low", zeit: letzte + barSeconds, preis: t.preis }, ende, lang ? "h4AnalyseLong" : "h4AnalyseShort", text(name),
      { type: "target", key: `${t.seite}|${t.art}|${t.preis}|${asOf}`, from: asOf, to: null, label: name, art: t.art, seite: t.seite,
        wahrscheinlichkeit: t.wahrscheinlichkeit, gold: null, obStartTime: null },
      { dashed: false, ...stil, futureBarSeconds: barSeconds });
  }
  // Unberührt „Short-/Long-POI“ in Seitenfarbe, nach dem Retest gold und „4H-OB Retest“; POI bleibt er bis Target oder Bruch (h4Poi.js).
  for (const t of [...analyse.targets.filter(x => x.art === "poi"), ...(tp ? [tp] : [])]) {
    const lang = t.seite === "long", retest = t === tp && tpIstRetest;
    box({ ...t.ob, endTime: ende, retestZeit: retest ? tpRetest.retestZeit : t.retestZeit }, t.gold ? "dobPoi" : lang ? "h4AnalyseLong" : "h4AnalyseShort",
      t.gold ? retestLabel : `${lang ? "Long" : "Short"}-POI`,
      retest ? retestKey(retestLabel, tpRetest) : `POI-OB|${t.ob.dir}|${t.ob.startTime}|${asOf}`, t.gold,
      { futureBarSeconds: barSeconds, labelEdge: lang ? "bottom" : "top" });
  }
}
