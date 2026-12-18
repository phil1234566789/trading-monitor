// H4 Analyse: nächste Targets und POIs rechts der aktuellen Kerze (Brain-Task „H4 Analyse: nächste POIs/Ziele zeigen“).
// Uptrend, Downtrend gespiegelt: Long-Target = hintere Kante der nächsten bärischen Verteidigung, sonst das Uptrend.high;
// Short-POI = deren Unterkante; Short-Target = das Nächste aus bullischer Verteidigung, LQ-Level und Protected.
// Verteidigung = ungetouchter 4H-OB, es zählt der dem Kurs nächste; die POI-Zone kommt mit Verlauf aus h4Poi.js.
// Erreichte Kandidaten fallen weg, auch das Trend-Extrem, sobald der Kurs weiter lief: das neue zählt erst als bestätigtes Pivot, sonst
// „erreicht“ der Kurs ein altes Extrem ein zweites Mal und beendet damit einen laufenden Retest (h4Poi.js).
// Nach erreichtem Protected zählt nur das bestätigte Korrektur-Tief, bis dahin ersatzweise die nächste bullische OB-Kante
// (ersatz: noch keine bestätigte Trendumkehr, nur Korrektur).

// Ein LQ-Level ist erst ab diesem Fib (Trendstart → Extrem zum Stand asOf) ein Target: Wer eine Korrektur tradet, erwartet mindestens 0,382.
// Gilt nicht für OBs und nicht für die LS-Gültigkeit. GBP 01.02.: das Tief 27.01. 07:00 (0,374) zählt nicht, das Protected schon.
export const LQ_TARGET_MIN_FIB = 0.382;

export const zoneVorne = z => (z.dir > 0 ? z.top : z.bottom);
export const zoneHinten = z => (z.dir > 0 ? z.bottom : z.top);
export const fibVon = (range, preis) => (range.ende.preis - preis) / (range.ende.preis - range.start.preis);

// zonen: ungetouchte 4H-OBs; poi: POI-Zone (undefined = nächste Gegen-Zone); lqLevel: ungetroffene gültige Pivots gegen den Trend.
// keinTarget(pivot): Pivot fällt als Target weg, das nächste dahinter zählt (M5: Spread Hour, h4Analyse.js).
export function h4Targets({ trend, kurs, range, protectedLevel, lqLevel, zonen, poi, protectedErreicht = false, extremUeberschritten = false, korrekturTief = null, keinTarget = () => false }) {
  const d = trend === 'up' ? 1 : -1;
  const vorne = zoneVorne;
  const naechste = dir => zonen.filter(z => z.dir === dir && (vorne(z) - kurs) * dir < 0)
    .reduce((a, z) => (!a || (vorne(z) - vorne(a)) * dir > 0 ? z : a), null);
  const extrem = range?.ende && !extremUeberschritten && !keinTarget(range.ende) ? range.ende : null;
  const kt = korrekturTief && !keinTarget(korrekturTief) ? korrekturTief : null;

  const gegen = poi === undefined ? naechste(-d) : poi, eigene = naechste(d);
  const mit = d > 0 ? 'long' : 'short', wider = d > 0 ? 'short' : 'long';
  const out = [];
  if (gegen) out.push({ art: 'target', seite: mit, preis: zoneHinten(gegen) }, { art: 'poi', seite: wider, preis: vorne(gegen) });
  else if (extrem && (extrem.preis - kurs) * d > 0) out.push({ art: 'target', seite: mit, preis: extrem.preis });

  const lq = range?.ende ? lqLevel.filter(p => fibVon(range, p.preis) >= LQ_TARGET_MIN_FIB) : [];
  const jenseits = p => Number.isFinite(p) && (kurs - p) * d > 0;
  const ersatz = protectedErreicht && !jenseits(kt?.preis);
  const kandidaten = (!protectedErreicht ? [eigene && vorne(eigene), protectedLevel && !keinTarget(protectedLevel) ? protectedLevel.preis : null, ...lq.map(p => p.preis)]
    : ersatz ? [eigene && vorne(eigene)] : [kt.preis]).filter(jenseits);
  if (kandidaten.length) out.push({ art: 'target', seite: wider, preis: kandidaten.reduce((a, p) => (Math.abs(p - kurs) < Math.abs(a - kurs) ? p : a)), ...(ersatz ? { ersatz } : {}) });
  return out;
}
