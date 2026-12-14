// Entry d) „Engulfing ab M5 OB Retest“ (Philip): ab dem ersten M1-Retest eines M5-OB die erste M1-Engulfing in Trade-Richtung.
// Entry = Schluss der Engulfing, SL = ferne Kante des M5-OB. Retest, Engulfing und Abbruch kommen unverändert aus hasReactionFromLevel;
// der Abbruch (Docht an der fernen Kante) läuft dort auf den M1-Kerzen, das deckt jeden M5-Bruch ab, nur minutengenau.
import { hasReactionFromLevel } from './levelReaction.js';
import { candleTouchesOrderBlock } from './orderBlockDetection.js';

// orderBlock { top, bottom, recognizedAt }; m1Candles: geschlossene M1-Kerzen aufsteigend; direction 'long' | 'short'.
export function m5ObEngulfingEntry({ orderBlock, direction, m1Candles, instrument }) {
  const { top, bottom, recognizedAt } = orderBlock, dir = direction === 'long' ? 'bull' : 'bear';
  if (!m1Candles.length || m1Candles[0].time > recognizedAt) return { status: 'unknown', reason: 'M1-Historie reicht nicht bis zur Erkennung des M5-OB zurück.' };
  const from = m1Candles.findIndex(c => c.time >= recognizedAt);
  if (from < 0) return { status: 'none', reason: 'Noch keine M1-Kerze nach der Erkennung des M5-OB.' };
  // Mit Vorkerze, damit schon die erste Kerze nach der Erkennung als Engulfing zählen kann; eine Berührung davor gilt nicht als Retest.
  let hit = hasReactionFromLevel({ top, bottom }, m1Candles.slice(from - (from > 0 ? 1 : 0)), dir, { instrument });
  if (hit && hit.beruehrung < recognizedAt) hit = hasReactionFromLevel({ top, bottom }, m1Candles.slice(from), dir, { instrument });
  if (!hit) {
    const touched = m1Candles.slice(from).some(c => candleTouchesOrderBlock(c, { top, bottom }));
    return { status: 'none', reason: touched ? 'Nach dem Retest keine M1-Engulfing in Trade-Richtung, bevor der OB brach oder die Suche endete.' : 'Kein M1-Retest des M5-OB.' };
  }
  const engulfing = m1Candles.find(c => c.time === hit.zeit);
  return { status: 'ready', retestTime: hit.beruehrung, engulfingTime: hit.zeit, entryTime: hit.zeit + 60,
    entryPrice: engulfing.close, stopLoss: dir === 'bull' ? bottom : top };
}
