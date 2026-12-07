// intern-zickzack (Experiment, Test-Branch): reine Anzeige neben der Swing-Linie, liest nichts zurück in Bias, POI oder Targets.
// Interner BOS = Schluss hinter das letzte bestätigte Pivot, unabhängig vom Swing-Trend (dob-setup.md › Korrektur bestätigt:
// „Schlusskurs hinter dem letzten Tief bzw. Hoch der inneren Struktur“). Philip: „ich möchte den internen schenkel … haben“.
// Jeder BOS gegen die interne Richtung dreht die Linie; nr zählt je Schenkel (Gegen-BOS = wieder 1), für eine spätere Entry-Freigabe.
import { NAME } from './level.js';

export function internerZickzack(level) {
  const { candles, pivots, sec } = level;
  const queue = pivots.filter(p => p.knownAt < Infinity).sort((a, b) => a.knownAt - b.knownAt || a.zeit - b.zeit);
  const letztes = { high: null, low: null }, gebrochen = new Set();
  const bos = [], segments = [];
  let qi = 0, trend = 0, seit = null, nr = 0;
  for (const c of candles) {
    const T = c.time + sec;
    for (; qi < queue.length && queue[qi].knownAt <= T; qi++) {
      const p = queue[qi];
      if (!letztes[p.typ] || p.zeit > letztes[p.typ].zeit) letztes[p.typ] = p;
    }
    for (const [typ, b] of [['high', 1], ['low', -1]]) {
      const p = letztes[typ];
      if (!p || gebrochen.has(p) || p.zeit >= c.time || !(b > 0 ? c.close > p.preis : c.close < p.preis)) continue;
      gebrochen.add(p);
      const gegen = letztes[b > 0 ? 'low' : 'high'];
      const protectedPv = gegen ? { zeit: gegen.zeit, preis: gegen.preis } : null;
      if (b !== trend) {
        // Wechsel rückwirkend ab dem Kurs-Extrem des alten Schenkels seit seinem letzten BOS (Bruchkerze eingeschlossen).
        const ab = seit ?? p.zeit;
        let origin = null;
        for (const k of candles) {
          if (k.time < ab || k.time > c.time) continue;
          const v = b > 0 ? k.low : k.high;
          if (!origin || (b > 0 ? v < origin.preis : v > origin.preis)) origin = { zeit: k.time, preis: v };
        }
        trend = b; nr = 1;
        segments.push({ von: origin.zeit, phase: NAME[b], richtung: NAME[b], status: 'rueckwirkend', knownAt: T, protected: protectedPv, choch: null, trendVon: origin.zeit });
      } else {
        nr++;
        segments.push({ von: c.time, phase: NAME[b], richtung: NAME[b], status: 'bestaetigt', knownAt: T, protected: protectedPv, choch: null, trendVon: segments.at(-1).trendVon });
      }
      bos.push({ richtung: NAME[b], zeit: c.time, knownAt: T, preis: c.close, level: { zeit: p.zeit, preis: p.preis }, nr });
      seit = c.time;
    }
  }
  return { ...level, segments, bos };
}
