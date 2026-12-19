// H4-Analyse-Objekte pinnbar über die Chartobjekt-Registry (kind='chart_object'). renderH4Analyse hängt jedem Primitive sein
// Objekt an (primitive.h4Pin) und sortiert es in die Liste seines Typs; dieselben Listen sind die Registry-Quellen.
import { registerChartObjectType } from "./chartObjectRegistry.js";
import { fmtPrice, pricePrecisionForInstrument } from "./format.js";

// algoVersion hochzählen, sobald h4Analyse/h4Poi/h4Targets anders erkennen. H4, H1 und M5 haben eigene Typen (h4_analyse_*, h1_analyse_*, m5_analyse_*),
// damit sich ihre Pins nicht mischen.
const PIN_PREFIX = { "4H": "h4", "1H": "h1", M5: "m5" };
export const pinTyp = (tf, art) => `${PIN_PREFIX[tf]}_analyse_${art}`;
const preis = (p, instrument) => fmtPrice(p, pricePrecisionForInstrument(instrument));

// Linien: obj = { label, dir (1 = Hoch/Long), price, from, to|null, styleKey, asOf, key, ... }; to = wo die Linie wirklich endet, null = offen.
const linie = (name, algoVersion) => ({
  name, algoVersion,
  key: (o) => o.key,
  snapshot: ({ key, ...o }) => o,
  time: (s) => s.from,
  line: (s) => ({ price: s.price, dir: s.dir, from: s.from, to: s.to, styleKey: s.styleKey }),
  label: (s, instrument) => `${s.label} ${preis(s.price, instrument)}`,
});

// Boxen: obj = { label, dir (OB-Richtung), top, bottom, startTime, retestTime|null, gold, styleKey, asOf, key }.
// Preis und Linie = Kante, an der der Kurs ankommt.
const kante = (s) => (s.dir === 1 ? s.top : s.bottom);
const pinTypen = (tf) => {
  const p = PIN_PREFIX[tf], algoVersion = `${p}-analyse-v2`, name = `${p.toUpperCase()} Analyse`;
  return {
  [`${p}_analyse_ob`]: {
    name: `${name}: OB`, algoVersion,
    key: (o) => o.key,
    snapshot: ({ key, ...o }) => ({ ...o, price: kante(o) }),
    time: (s) => s.startTime,
    line: (s) => ({ price: kante(s), dir: s.dir === 1 ? -1 : 1, from: s.startTime, to: s.retestTime, styleKey: s.styleKey }),
    label: (s, instrument) => `${s.label} ${preis(s.bottom, instrument)}–${preis(s.top, instrument)}${s.gold ? " (gold)" : ""}`,
    direction: (s) => (s.dir === 1 ? "long" : "short"),
  },
  [`${p}_analyse_ls`]: linie(`${name}: ${tf}-LS`, algoVersion),
  [`${p}_analyse_range`]: linie(`${name}: Trend-Range`, algoVersion),
  [`${p}_analyse_protected`]: linie(`${name}: Protected/CHoCH`, algoVersion),
  [`${p}_analyse_bos`]: linie(`${name}: BOS`, algoVersion),
  [`${p}_analyse_target`]: {
    ...linie(`${name}: Target/POI`, algoVersion),
    label: (s, instrument) => `${s.label} ${preis(s.price, instrument)}${s.wahrscheinlichkeit && s.wahrscheinlichkeit !== "neutral" ? ` (${s.wahrscheinlichkeit})` : ""}`,
  },
  };
};
const PIN_TYPEN = Object.fromEntries(Object.keys(PIN_PREFIX).map((tf) => [tf, pinTypen(tf)]));
for (const typen of Object.values(PIN_TYPEN)) for (const [type, def] of Object.entries(typen)) registerChartObjectType(type, def);

export const createH4PinListen = (tf = "4H") => Object.fromEntries(Object.keys(PIN_TYPEN[tf]).map((type) => [type, []]));

// flaeche: Boxen treffen auf ganzer Fläche; der Rollen-Klick prüft sie erst nach Linien und OB-Zonen, sonst verdeckt eine große Box jeden OB darin.
export const h4PinQuellen = (listen) => Object.entries(listen)
  .map(([type, primitives]) => ({ type, primitives, objectOf: (p) => p.h4Pin, flaeche: type.endsWith("_analyse_ob") }));
