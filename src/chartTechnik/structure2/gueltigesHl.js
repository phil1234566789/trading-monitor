// Gültiges HL (Short: LH) des laufenden Schenkels einer Ebene mit Stand asOf, für Leser außerhalb der Ebene (Struktur-Check der Trade-Setups).
// Dieselbe Funktion letztesHl beendet in level.js die Korrektur; das Protected Pivot der Ebene bleibt davon unberührt.
import { ownPhaseAt, DIR } from './level.js';
import { firstAfter } from './pivots.js';
import { letztesHl } from './ruecklauf.js';

// Beginn des laufenden Schenkels { d, zeit, preis }: in der Korrektur ihr Trend-Extrem, nach einem unbestätigten CHoCH das Extrem davor, sonst der
// Trendbeginn. null ohne eigenen Trend ab der Wurzel (chain.js, WURZEL_OHNE_ALTTREND): vor die Wurzel geht der Startpunkt nie zurück.
export function laufenderSchenkel(level, { asOf }) {
  const p = ownPhaseAt(level, asOf, asOf);
  if (!p.richtung || p.trendVon == null || p.trendVon < (level.wurzel ?? -Infinity)) return null;
  const gegen = p.phase === 'korrektur' || p.phase === 'unbestaetigt', d = DIR[p.richtung] * (gegen ? -1 : 1);
  // Spätere Einträge (nachgerücktes Protected) beginnen mitten in der Korrektur; ihr Anfang steht im letzten rückwirkenden Eintrag.
  const zeit = p.phase === 'unbestaetigt' ? p.choch.extZeit
    : p.phase === 'korrektur' ? level.segments.findLast(r => r.knownAt <= asOf && r.phase === 'korrektur' && r.status === 'rueckwirkend')?.von ?? p.von
      : p.trendVon;
  const k = level.candles[firstAfter(level.candles, zeit) - 1];
  return { d, zeit, preis: d > 0 ? k.low : k.high };
}

// { zeit, preis, gueltigAb, gebrochen }: gueltigAb = Schluss über dem Hoch davor, frühestens wenn der interne Schenkel ab dem Tief feststeht;
// gebrochen = erster Schluss unter dem HL danach (null = hält); beides der Zeitpunkt, ab dem es bekannt ist. null = kein Tief im Schenkel erreicht 0,382. anker: anderer Startpunkt { d, zeit, preis }.
export function gueltigesHl(level, { asOf, anker = laufenderSchenkel(level, { asOf }) }) {
  if (!anker) return null;
  const { d } = anker, candles = level.candles.slice(0, firstAfter(level.candles, asOf - level.sec));
  const hl = letztesHl(level.innen.segments, candles, { d, anker, stand: asOf });
  if (!hl) return null;
  const bruch = candles.find(c => c.time > hl.schluss && (c.close - hl.preis) * d < 0);
  return { zeit: hl.zeit, preis: hl.preis, gueltigAb: Math.max(hl.schluss + level.sec, hl.knownAt), gebrochen: bruch ? bruch.time + level.sec : null };
}
