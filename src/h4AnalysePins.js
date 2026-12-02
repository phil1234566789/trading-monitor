// H4-Analyse-Objekte pinnbar über die Chartobjekt-Registry (kind='chart_object'). renderH4Analyse hängt jedem Primitive sein
// Objekt an (primitive.h4Pin) und sortiert es in die Liste seines Typs; dieselben Listen sind die Registry-Quellen.
import { registerChartObjectType } from "./chartObjectRegistry.js";
import { fmtPrice, pricePrecisionForInstrument } from "./format.js";

// algoVersion hochzählen, sobald h4Analyse/h4Poi/h4Targets anders erkennen.
const ALGO_VERSION = "h4-analyse-v1";
const preis = (p, instrument) => fmtPrice(p, pricePrecisionForInstrument(instrument));

// Linien: obj = { label, dir (1 = Hoch/Long), price, from, to|null, styleKey, asOf, key, ... }; to = wo die Linie wirklich endet, null = offen.
const linie = (name) => ({
  name, algoVersion: ALGO_VERSION,
  key: (o) => o.key,
  snapshot: ({ key, ...o }) => o,
  time: (s) => s.from,
  line: (s) => ({ price: s.price, dir: s.dir, from: s.from, to: s.to, styleKey: s.styleKey }),
  label: (s, instrument) => `${s.label} ${preis(s.price, instrument)}`,
});

// Boxen: obj = { label, dir (OB-Richtung), top, bottom, startTime, retestTime|null, gold, styleKey, asOf, key }.
// Preis und Linie = Kante, an der der Kurs ankommt.
const kante = (s) => (s.dir === 1 ? s.top : s.bottom);
const H4_PIN_TYPEN = {
  h4_analyse_ob: {
    name: "H4 Analyse: OB", algoVersion: ALGO_VERSION,
    key: (o) => o.key,
    snapshot: ({ key, ...o }) => ({ ...o, price: kante(o) }),
    time: (s) => s.startTime,
    line: (s) => ({ price: kante(s), dir: s.dir === 1 ? -1 : 1, from: s.startTime, to: s.retestTime, styleKey: s.styleKey }),
    label: (s, instrument) => `${s.label} ${preis(s.bottom, instrument)}–${preis(s.top, instrument)}${s.gold ? " (gold)" : ""}`,
  },
  h4_analyse_ls: linie("H4 Analyse: 4H-LS"),
  h4_analyse_range: linie("H4 Analyse: Trend-Range"),
  h4_analyse_protected: linie("H4 Analyse: Protected/CHoCH"),
  h4_analyse_target: {
    ...linie("H4 Analyse: Target/POI"),
    label: (s, instrument) => `${s.label} ${preis(s.price, instrument)}${s.wahrscheinlichkeit && s.wahrscheinlichkeit !== "neutral" ? ` (${s.wahrscheinlichkeit})` : ""}`,
  },
};
for (const [type, def] of Object.entries(H4_PIN_TYPEN)) registerChartObjectType(type, def);

export const createH4PinListen = () => Object.fromEntries(Object.keys(H4_PIN_TYPEN).map((type) => [type, []]));

// Boxen nicht als TSC-Rollen-Ziel: Rollen-Klicks prüfen Registry-Objekte vor den OB-Zonen, eine große H4-Box würde jeden OB darin verdecken.
export const h4PinQuellen = (listen) => Object.entries(listen)
  .map(([type, primitives]) => ({ type, primitives, objectOf: (p) => p.h4Pin, rolle: type !== "h4_analyse_ob" }));
