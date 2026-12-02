// H4 Analyse: nächste Targets und POIs rechts der aktuellen Kerze (Brain-Task „H4 Analyse: nächste POIs/Ziele zeigen“).
// Uptrend, Downtrend gespiegelt: Long-Target = hintere Kante der nächsten bärischen Verteidigung, sonst das Uptrend.high;
// Short-POI = deren Unterkante; Short-Target = das Nächste aus bullischer Verteidigung, LQ-Level und Protected.
// Verteidigung = ungetouchter 4H-OB, es zählt der dem Kurs nächste.

// Ein LQ-Level ist erst ab diesem Fib (Trendstart → Extrem zum Stand asOf) ein Target: Wer eine Korrektur tradet, erwartet mindestens 0,382.
// Gilt nicht für OBs und nicht für die LS-Gültigkeit. GBP 01.02.: das Tief 27.01. 07:00 (0,374) zählt nicht, das Protected schon.
export const LQ_TARGET_MIN_FIB = 0.382;

// zonen: ungetouchte 4H-OBs; lqLevel: ungetroffene gültige Pivots gegen den Trend; chartObs: OBs mit Star-/Session-Kante, nur für die hintere Kante.
export function h4Targets({ trend, kurs, range, protectedLevel, lqLevel, zonen, chartObs = [] }) {
  const d = trend === 'up' ? 1 : -1;
  const vorne = z => (z.dir > 0 ? z.top : z.bottom);
  const hinten = z => {
    const c = chartObs.find(o => o.dir === z.dir && o.startTime === z.startTime) ?? z;
    return z.dir > 0 ? c.bottom : c.top;
  };
  const naechste = dir => zonen.filter(z => z.dir === dir && (vorne(z) - kurs) * dir < 0)
    .reduce((a, z) => (!a || (vorne(z) - vorne(a)) * dir > 0 ? z : a), null);
  const extrem = range?.ende;
  const fib = preis => (extrem.preis - preis) / (extrem.preis - range.start.preis);

  const gegen = naechste(-d), eigene = naechste(d);
  const mit = d > 0 ? 'long' : 'short', wider = d > 0 ? 'short' : 'long';
  const out = [];
  if (gegen) out.push({ art: 'target', seite: mit, preis: hinten(gegen) }, { art: 'poi', seite: wider, preis: vorne(gegen) });
  else if (extrem && (extrem.preis - kurs) * d > 0) out.push({ art: 'target', seite: mit, preis: extrem.preis });

  const lq = extrem ? lqLevel.filter(p => fib(p.preis) >= LQ_TARGET_MIN_FIB) : [];
  const kandidaten = [eigene && vorne(eigene), protectedLevel?.preis, ...lq.map(p => p.preis)]
    .filter(p => Number.isFinite(p) && (kurs - p) * d > 0);
  if (kandidaten.length) out.push({ art: 'target', seite: wider, preis: kandidaten.reduce((a, p) => (Math.abs(p - kurs) < Math.abs(a - kurs) ? p : a)) });
  return out;
}
