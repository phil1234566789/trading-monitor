// Variante „jeder BOS bestätigt den Trend“ (Experiment, Test-Branch). Philip: „alles was ich wollte war, dass ein BOS,
// welcher vorher ein fachlich guter BOS war den Trend bestätigt.“ Die BOS-Menge bleibt die der Ebene (Trend-BOS und BOS im
// Gegenschenkel, level.js); nur die Phasen werden daraus neu geschrieben. Andere Brüche ändern den Trend nicht.
import { NAME } from './level.js';

// Ein Wechsel gilt rückwirkend ab dem Kurs-Extrem des alten Trends seit seinem letzten BOS (Bruchkerze eingeschlossen):
// So liegt kein BOS des alten Trends im neuen, und ein Gleich-Hoch ohne Fraktal zählt mit (EUR 24.11. 15:35).
export function jederBos(level) {
  const { candles, pivots } = level;
  const bos = [...level.events.filter(e => e.typ === 'bos' && e.level), ...(level.schenkelBos ?? [])]
    .sort((a, b) => a.knownAt - b.knownAt || a.zeit - b.zeit);
  const segments = [];
  let trend = 0, trendVon = null, seit = null;
  for (const e of bos) {
    const b = e.richtung === 'up' ? 1 : -1;
    const typ = b > 0 ? 'low' : 'high';
    const prot = pivots.filter(p => p.typ === typ && p.knownAt <= e.knownAt && p.zeit < e.zeit).at(-1);
    const protectedPv = prot ? { zeit: prot.zeit, preis: prot.preis } : null;
    if (b !== trend) {
      const ab = seit ?? e.level.zeit;
      let origin = null;
      for (const c of candles) {
        if (c.time < ab || c.time > e.zeit) continue;
        const v = b > 0 ? c.low : c.high;
        if (!origin || (b > 0 ? v < origin.preis : v > origin.preis)) origin = { zeit: c.time, preis: v };
      }
      trend = b; trendVon = origin.zeit;
      segments.push({ von: origin.zeit, phase: NAME[b], richtung: NAME[b], status: 'rueckwirkend', knownAt: e.knownAt, protected: protectedPv, choch: null, trendVon });
    } else {
      segments.push({ von: e.zeit, phase: NAME[b], richtung: NAME[b], status: 'bestaetigt', knownAt: e.knownAt, protected: protectedPv, choch: null, trendVon });
    }
    // Nummerierung der BOS-Linien je Trend der Variante (h4Analyse.js, strukturBos).
    e.von = trendVon;
    seit = e.zeit;
  }
  return { ...level, segments, jederBos: true };
}
