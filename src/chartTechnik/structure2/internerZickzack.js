// intern-zickzack (Experiment, Test-Branch): reine Anzeige neben der Swing-Linie, liest nichts zurück in Bias, POI oder Targets.
// Interner BOS = Schluss hinter das letzte bestätigte Pivot, unabhängig vom Swing-Trend (dob-setup.md › Korrektur bestätigt:
// „Schlusskurs hinter dem letzten Tief bzw. Hoch der inneren Struktur“). Philip: „ich möchte den internen schenkel … haben“.
// Auch ein älteres, tieferes Tief (Hoch) des laufenden Schenkels zählt, wenn danach nur ein flacheres kam; nur in Schenkel-Richtung
// (test/structure2InternAelteresPivot.test.js).
// Jeder BOS gegen die interne Richtung dreht die Linie; nr zählt je Schenkel (Gegen-BOS = wieder 1), für eine spätere Entry-Freigabe.
// Sonderregel: bricht ein Docht das Ursprungs-Extrem des laufenden Schenkels, dreht die Linie ebenfalls, ab dem Extrem des alten
// Schenkels; ohne BOS zählt der nächste BOS wieder ab 1 (test/structure2InternExtremBruch.test.js).
// Ist dieser Docht-Bruch ein LS (LS-Reaktion IN mit den OBs derselben Ebene), beginnt am Sweep-Extrem ein neuer Schenkel in die alte
// Richtung, fest ab IN (dob-setup.md › Korrektur bestätigt; test/structure2InternDochtLs.test.js). obs: OBs der Ebene mit knownAt;
// ohne obs keine LS-Prüfung.
import { NAME } from './level.js';
import { evaluateLiquiditySweepReaction, LS_REACTION_EXTREME_PERIOD } from '../liquiditySweepReaction.js';
import { lsReaktionStand } from './lsReaktionStand.js';
import { detectLiquidityLevels } from '../liquidityDetection.js';

export function internerZickzack(level, { obs = null } = {}) {
  const { candles, pivots, sec } = level;
  const lsPivots = obs && detectLiquidityLevels(candles, LS_REACTION_EXTREME_PERIOD), clean = [];
  let offen = null;
  // LS-Reaktion des offenen Docht-Bruchs mit Stand T (nur bis dahin Bekanntes).
  const lsReaktion = T => evaluateLiquiditySweepReaction({ dir: offen.dir, ls: { price: offen.preis, touchedTime: offen.zeit } },
    lsReaktionStand(clean, obs.filter(o => o.knownAt <= T), lsPivots));
  const queue = pivots.filter(p => p.knownAt < Infinity).sort((a, b) => a.knownAt - b.knownAt || a.zeit - b.zeit);
  const letztes = { high: null, low: null }, gebrochen = new Set(), bekannt = { high: [], low: [] };
  const bos = [], segments = [];
  let qi = 0, trend = 0, seit = null, nr = 0, start = null;
  // Kurs-Extrem in Richtung b (high bei b > 0) über die Kerzen von ab bis bis, beide eingeschlossen.
  const extrem = (b, ab, bis) => {
    let e = null;
    for (const k of candles) {
      if (k.time < ab || k.time > bis) continue;
      const v = b > 0 ? k.high : k.low;
      if (!e || (b > 0 ? v > e.preis : v < e.preis)) e = { zeit: k.time, preis: v };
    }
    return e;
  };
  for (const c of candles) {
    const T = c.time + sec;
    // Nur offene Pivots ab dem Schenkel-Start (der rückt nie zurück): hält die Suche je Kerze kurz.
    if (start) for (const typ of ['high', 'low']) if (bekannt[typ].length) bekannt[typ] = bekannt[typ].filter(q => q.zeit >= start.zeit && !gebrochen.has(q));
    if (!c.ignored) clean.push(c);
    for (; qi < queue.length && queue[qi].knownAt <= T; qi++) {
      const p = queue[qi];
      bekannt[p.typ].push(p);
      if (!letztes[p.typ] || p.zeit > letztes[p.typ].zeit) letztes[p.typ] = p;
    }
    for (const [typ, b] of [['high', 1], ['low', -1]]) {
      const jung = letztes[typ];
      // Schluss jenseits eines ungebrochenen Pivots, im laufenden Schenkel auch eines älteren.
      const durch = q => !gebrochen.has(q) && q.zeit < c.time && (b > 0 ? c.close > q.preis : c.close < q.preis);
      const alle = bekannt[typ].filter(durch);
      // Das jüngste Pivot geht vor. Ein älteres zählt nur, wenn es extremer ist als das jüngste.
      const p = !jung ? null : durch(jung) ? jung : b !== trend || !start ? null
        : alle.filter(q => q.zeit >= start.zeit && (q.preis - jung.preis) * b > 0).reduce((a, q) => (!a || q.zeit > a.zeit ? q : a), null);
      if (!p) continue;
      // Eine Kerze durch mehrere Pivots ist ein BOS: alle überschrittenen sind damit verbraucht.
      for (const q of [p, ...alle]) gebrochen.add(q);
      const gegen = letztes[b > 0 ? 'low' : 'high'];
      const protectedPv = gegen ? { zeit: gegen.zeit, preis: gegen.preis } : null;
      if (b !== trend) {
        // Wechsel rückwirkend ab dem Kurs-Extrem des alten Schenkels seit seinem letzten BOS (Bruchkerze eingeschlossen).
        const origin = extrem(-b, seit ?? p.zeit, c.time);
        trend = b; nr = 1; start = origin;
        // start: Startpunkt des internen Schenkels (Kurs-Extrem), liest level.js für die Schenkel-Wende des Swing-Trends.
        segments.push({ von: origin.zeit, phase: NAME[b], richtung: NAME[b], status: 'rueckwirkend', knownAt: T, protected: protectedPv, choch: null, trendVon: origin.zeit, start: origin });
      } else {
        nr++;
        segments.push({ von: c.time, phase: NAME[b], richtung: NAME[b], status: 'bestaetigt', knownAt: T, protected: protectedPv, choch: null, trendVon: segments.at(-1).trendVon });
      }
      bos.push({ richtung: NAME[b], zeit: c.time, knownAt: T, preis: c.close, level: { zeit: p.zeit, preis: p.preis }, nr });
      // Ein BOS vor dem IN bestätigt die Docht-Drehung per Schluss: kein neuer Schenkel mehr (sonst läge der BOS rückwirkend im
      // Gegenschenkel, test/structure2JederBruch1711.test.js).
      offen = null;
      seit = c.time;
    }
    if (start && c.time > start.zeit && (trend > 0 ? c.low < start.preis : c.high > start.preis)) {
      const origin = extrem(trend, start.zeit, c.time);
      offen = obs && { dir: -trend, preis: start.preis, zeit: c.time };
      trend = -trend; nr = 0; start = origin; seit = c.time;
      segments.push({ von: origin.zeit, phase: NAME[trend], richtung: NAME[trend], status: 'rueckwirkend', knownAt: T, protected: null, choch: null, trendVon: origin.zeit, start: origin });
    }
    if (offen) {
      const r = lsReaktion(T);
      if (r.status === 'out') offen = null;
      else if (r.status === 'in' && r.extreme) {
        const sx = { zeit: r.extreme.time, preis: r.extreme.price };
        trend = -trend; nr = 0; start = sx; seit = sx.zeit; offen = null;
        segments.push({ von: sx.zeit, phase: NAME[trend], richtung: NAME[trend], status: 'rueckwirkend', knownAt: T, protected: null, choch: null, trendVon: sx.zeit, start: sx });
      }
    }
  }
  return { ...level, segments, bos };
}
