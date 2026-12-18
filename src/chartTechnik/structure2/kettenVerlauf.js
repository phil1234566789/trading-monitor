// Struktur-2.0-Kette fortgeschrieben statt je Stand neu gebaut: zu(asOf) liefert dieselbe Kette wie analyzeChain mit stand asOf auf den bis
// dahin geschlossenen Kerzen (ganze Historie, Spec test/kettenVerlauf.test.js). Geht, weil jede Ebene kausal rechnet (alles trägt knownAt);
// nur die Top-down-Wurzel hängt am Stand. Der Verlauf lebt im Speicher des Aufrufers, keine Tabelle, kein Cache auf Platte (Philip, 16.12.).
import { analyzeChain, wurzel, leseAb, WURZEL_VORLAUF_SEC } from './chain.js';
import { markIgnoredCandles, htfObCandles } from '../sessionOccurrences.js';
import { firstAfter, BAR_SEC, BAR_KEY } from './pivots.js';
import { dobVerlauf } from '../dob/dobVerlauf.js';
import { strukturTrend } from './h4Analyse.js';

// M5 wird je Wurzel einmal gebaut, bis Stand + Puffer; danach neu (kostet wie ein Aufbau, der Puffer spart nur Wiederholungen).
const PUFFER_SEC = 3 * 86400;
const MAX_JE_CACHE = 8;
const merke = (map, key, wert) => { map.delete(key); map.set(key, wert); if (map.size > MAX_JE_CACHE) map.delete(map.keys().next().value); return wert; };

// Markierung der Ketten-Kerzen wie das Pane: alle mit Session-Ignorieren, 4h/1h/15m zusätzlich mit Session-Kante für HTF-OBs.
export const kettenKerzen = (bar, rows, sessions, offset) => (m => (bar === '5m' ? m : htfObCandles(m, sessions, offset)))(markIgnoredCandles(rows, sessions, offset));

// candles: { '4h', '1h', '15m', '5m', '1m'? } roh, aufsteigend; sessions/offset wie markIgnoredCandles. Markiert wird einmal.
// Mit M1 trägt der Verlauf die DOB-Ereignisse der M5-Analyse (dob, dobEreignisse; dob/dobVerlauf.js). m1Markiert: dieselben M1, vom Aufrufer
// schon mit markIgnoredCandles markiert (spart die zweite Markierung). dobVorher: dobFortsetzung() eines Verlaufs derselben Reihen mit weniger
// Kerzen am Ende (gleiche Sessions, gleicher M1-Start); der DOB-Verlauf rechnet dann nur die neuen Schlüsse (dobVerlauf, vorher) und die
// Trends der alten DOBs bleiben gemerkt.
export function kettenVerlauf({ instrument, candles, sessions, offset, internEbenen, m1Markiert, dobVorher }) {
  const bars = { instrument };
  for (const b of ['4h', '1h', '15m', '5m']) bars[b] = kettenKerzen(b, candles[b] ?? [], sessions, offset);
  const opt = internEbenen ? { internEbenen } : {};
  const basis = analyzeChain(bars, { ...opt, chain: ['4H', '1H'] });
  const M5 = bars['5m'], ketten = new Map(), ansichten = new Map();

  // key null = M5 über alle Kerzen (keine 1H-Wurzel), sonst ab Wurzel minus Vorlauf.
  function kette(key, asOf) {
    const k = ketten.get(key);
    if (k && (key == null || asOf <= k.bis)) return merke(ketten, key, k).chain;
    const bis = key == null ? Infinity : asOf + PUFFER_SEC;
    const rows = key == null ? M5 : M5.slice(firstAfter(M5, key - WURZEL_VORLAUF_SEC.M5 - 1), firstAfter(M5, bis));
    return merke(ketten, key, { bis, chain: analyzeChain({ ...bars, '5m': rows }, { ...opt, zones: basis.zones }) }).chain;
  }

  // Ansicht je (Kette, Wurzeln): flache Kopien mit wurzel, damit die Memos in h4Analyse.js je Ansicht gelten (imFenster liest nur eigene Felder).
  function zu(asOf) {
    const w1 = wurzel('1H', basis.levels, bars, asOf), w5 = wurzel('M5', basis.levels, bars, asOf);
    const ch = kette(w5, asOf);
    const l1 = w1 == null ? undefined : leseAb(ch.levels['1H'], w1, asOf), l5 = w5 == null ? undefined : leseAb(ch.levels.M5, w5, asOf);
    const key = `${w5}|${l1}|${l5}`;
    const v = ansichten.get(key);
    if (v?.ch === ch) return merke(ansichten, key, v).sicht;
    const mit = (L, w) => (w == null ? L : { ...L, wurzel: w, ...(L.intern ? { intern: { ...L.intern, wurzel: w } } : {}) });
    return merke(ansichten, key, { ch, sicht: { ...ch, levels: { ...ch.levels, '1H': mit(ch.levels['1H'], l1), M5: mit(ch.levels.M5, l5) } } }).sicht;
  }
  // DOB-Verlauf erst bei Bedarf: Aufrufer, die nur die Kette lesen, markieren die M1 nicht.
  let dobs;
  const d = () => (dobs ??= dobVerlauf({ instrument, m5: M5, m1: m1Markiert ?? markIgnoredCandles(candles['1m'], sessions, offset), vorher: dobVorher }));
  // Menüpunkt DOBs der M5 Analyse: nur DOBs, die zum M5-Swing-Trend gehören, Trend beim Erkennen wie m5Swing der Setups,
  // „kein Trend“ fällt weg. Der Trend je Erkennungszeit ändert sich nicht (kausal), darum gemerkt. dobStand bleibt ungefiltert (Läufe, Indikator).
  // Aus dobVorher nur, solange keiner gelesenen Reihe eine geschlossene Kerze fehlen kann (vor dem Schluss der nächsten): kam die 1H-Kerze
  // verspätet, war der Trend ohne sie gelesen.
  const datenEnde = Math.min(...['4H', '1H', 'M5'].map(tf => (bars[BAR_KEY[tf]].at(-1)?.time ?? -Infinity) + 2 * BAR_SEC[tf]));
  const trendBei = new Map([...(dobVorher?.trendBei ?? [])].filter(([at]) => at < dobVorher.datenEnde));
  const imTrend = e => (trendBei.has(e.erkanntBei) ? trendBei : trendBei.set(e.erkanntBei, strukturTrend(zu(e.erkanntBei), { tf: 'M5', asOf: e.erkanntBei })))
    .get(e.erkanntBei) === (e.pair.direction === 'long' ? 'up' : 'down');
  // Beginn der DOBs der M5 Analyse: der M5-Start (Wurzel, ab der die Ebene gelesen wird), nie vor von (Ausschnitt des Charts).
  const dobAb = (asOf, von = -Infinity) => Math.max(zu(asOf).levels.M5.wurzel ?? -Infinity, von);
  return { zu, dobAb, ...(candles['1m'] ? { dob: asOf => d().dob(asOf), dobEreignisse: bis => d().dobEreignisse(bis), dobStand: bis => d().dobStand(bis),
    dobStandImTrend: (bis, { von } = {}) => d().dobStand(bis, dobAb(bis, von)).filter(imTrend),
    dobFortsetzung: () => dobs && { ...dobs, trendBei, datenEnde } } : {}) };
}
