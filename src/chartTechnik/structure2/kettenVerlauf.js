// Struktur-2.0-Kette fortgeschrieben statt je Stand neu gebaut: zu(asOf) liefert dieselbe Kette wie analyzeChain mit stand asOf auf den bis
// dahin geschlossenen Kerzen (ganze Historie, Spec test/kettenVerlauf.test.js). Geht, weil jede Ebene kausal rechnet (alles trägt knownAt);
// nur die Top-down-Wurzel hängt am Stand. Der Verlauf lebt im Speicher des Aufrufers, keine Tabelle, kein Cache auf Platte (Philip, 16.12.).
import { analyzeChain, wurzel, leseAb, eigenerTrend, WURZEL_VORLAUF_SEC } from './chain.js';
import { markIgnoredCandles, htfObCandles } from '../sessionOccurrences.js';

// M5 wird je Wurzel einmal gebaut, bis Stand + Puffer; danach neu (kostet wie ein Aufbau, der Puffer spart nur Wiederholungen).
const PUFFER_SEC = 3 * 86400;
const MAX_KETTEN = 8;
const ab = (rows, t) => { let lo = 0, hi = rows.length; while (lo < hi) { const m = (lo + hi) >> 1; if (rows[m].time < t) lo = m + 1; else hi = m; } return lo; };
const merke = (map, key, wert) => { map.delete(key); map.set(key, wert); if (map.size > MAX_KETTEN) map.delete(map.keys().next().value); return wert; };

// candles: { '4h', '1h', '15m', '5m' } roh, aufsteigend; sessions/offset wie markIgnoredCandles. Markiert wird einmal, wie dobStructure2Chain.
export function kettenVerlauf({ instrument, candles, sessions, offset, internEbenen }) {
  const bars = { instrument };
  for (const b of ['4h', '1h', '15m', '5m']) {
    const m = markIgnoredCandles(candles[b] ?? [], sessions, offset);
    bars[b] = b === '5m' ? m : htfObCandles(m, sessions, offset);
  }
  const opt = internEbenen ? { internEbenen } : {};
  const basis = analyzeChain(bars, { ...opt, chain: ['4H', '1H'] });
  const M5 = bars['5m'], ketten = new Map(), ansichten = new Map();

  // key null = M5 über alle Kerzen (keine 1H-Wurzel oder kein eigener M5-Trend ab der Wurzel), sonst ab Wurzel minus Vorlauf.
  function kette(key, asOf) {
    const k = ketten.get(key);
    if (k && (key == null || asOf <= k.bis)) return merke(ketten, key, k).chain;
    const bis = key == null ? Infinity : asOf + PUFFER_SEC;
    const rows = key == null ? M5 : M5.slice(ab(M5, key - WURZEL_VORLAUF_SEC.M5), ab(M5, bis + 1));
    return merke(ketten, key, { bis, chain: analyzeChain({ ...bars, '5m': rows }, opt) }).chain;
  }

  // Ansicht je (Kette, Wurzeln): flache Kopien mit wurzel, damit die Memos in h4Analyse.js je Ansicht gelten (imFenster liest nur eigene Felder).
  function zu(asOf) {
    const w1 = wurzel('1H', basis.levels, bars, asOf), w5 = wurzel('M5', basis.levels, bars, asOf);
    let ch = kette(w5, asOf);
    if (w5 != null && !eigenerTrend(ch.levels.M5, w5, asOf)) ch = kette(null, asOf);
    const l1 = w1 == null ? undefined : leseAb(ch.levels['1H'], w1, asOf), l5 = w5 == null ? undefined : leseAb(ch.levels.M5, w5, asOf);
    const key = `${w5}|${l1}|${l5}`;
    const v = ansichten.get(key);
    if (v?.ch === ch) return merke(ansichten, key, v).sicht;
    const mit = (L, w) => (w == null ? L : { ...L, wurzel: w, ...(L.intern ? { intern: { ...L.intern, wurzel: w } } : {}) });
    return merke(ansichten, key, { ch, sicht: { ...ch, levels: { ...ch.levels, '1H': mit(ch.levels['1H'], l1), M5: mit(ch.levels.M5, l5) } } }).sicht;
  }
  return { zu };
}
