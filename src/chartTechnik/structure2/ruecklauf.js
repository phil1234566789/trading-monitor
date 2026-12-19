// HL/LH (marktstruktur.md): Ein Gegen-Pivot ist nur dann ein HL, wenn der Rücklauf 0,382 erreicht. Auf 1H und M5 misst er sich am letzten Anstieg
// (voriges HL bis Hoch davor), auf 4H am ganzen Trend (level.js, chochLevel). Short gespiegelt.
import { firstAfter } from './pivots.js';

// Der eine Wert für jede 0,382-Frage der Struktur: HL, 4H-CHoCH-Level, LQ-Targets.
export const RUECKLAUF_MIN_FIB = 0.382;

// Gleichstand zählt.
export function reichtRuecklauf(start, extrem, preis) {
  const level = extrem + (start - extrem) * RUECKLAUF_MIN_FIB;
  return extrem > start ? preis <= level : preis >= level;
}

// Jüngstes gültiges HL eines Schenkels ab anker ({ zeit, preis }, d = +1 aufwärts) mit den Kerzen bis einschließlich bis; null = keins.
// Ein Tief über dem vorigen HL wird zum HL, sobald ein Schluss über dem Hoch davor liegt; ein Docht reicht nicht (sonst wären Gold M5 16.11. auch
// 08:20 HL). Ab dann misst der nächste Rücklauf ab ihm. schluss = die bestätigende Kerze.
// Kandidaten sind nur die Starts interner Schenkel in Richtung d, nicht jedes Pivot: Ein flaches Zwischentief, hinter dem die innere Struktur nicht
// gedreht hat, ist kein HL (sonst sperrten 16:00 am 14.05. und 12:45 am 14.12. die Gold-Mustertrades). legs = level.innen.segments, stand = ihr knownAt.
export function letztesHl(legs, candles, { d, anker, stand, bis = Infinity }) {
  const tiefs = legs.filter(x => x.start && x.richtung === (d > 0 ? 'up' : 'down') && x.knownAt <= stand && x.start.zeit > anker.zeit)
    .map(x => ({ ...x.start, knownAt: x.knownAt })).sort((a, b) => a.zeit - b.zeit || a.knownAt - b.knownAt);
  let hl = null, von = anker, hoch = null, offen = [], j = 0;
  const reicht = t => (t.preis - von.preis) * d > 0 && (t.hoch - von.preis) * d > 0 && reichtRuecklauf(von.preis, t.hoch, t.preis);
  for (let i = firstAfter(candles, anker.zeit); i < candles.length && candles[i].time <= bis; i++) {
    const c = candles[i], v = d > 0 ? c.high : c.low;
    for (; j < tiefs.length && tiefs[j].zeit <= c.time; j++) {
      const t = { ...tiefs[j], hoch };
      if (hoch != null && reicht(t)) offen.push(t);
    }
    if (hoch == null || (v - hoch) * d > 0) hoch = v;
    // Per Schluss gebrochen, bevor es HL war: verfallen (EUR M5 20.10.: das Tief 09:05 brach um 10:50 und war ab 16:20 wieder „HL“).
    offen = offen.filter(t => (c.close - t.preis) * d >= 0);
    const neu = offen.findLast(t => c.time > t.zeit && (c.close - t.hoch) * d > 0);
    if (!neu) continue;
    hl = { ...neu, schluss: c.time };
    von = neu;
    offen = offen.filter(t => t.zeit > neu.zeit && reicht(t));
  }
  return hl;
}
