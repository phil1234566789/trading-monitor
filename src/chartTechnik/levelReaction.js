// Reaktion vom Level, für jedes Level (LS, B&R, OB-Kante …): ab der ersten Berührung die erste Engulfing-Kerze in Reaktionsrichtung.
// Philip: „prüft ob ab berührung des Levels eine ENGULFING Candle entstand“; test/levelReaction.test.js.
import { isEngulfing } from './candlePatterns.js';
import { candleTouchesOrderBlock, candleInvalidatesOrderBlock } from './orderBlockDetection.js';
import { strategyDistance } from '../instrumentConfig.js';

// Berührung eines Preis-Levels: der Docht erreicht das Level, mindestens Gleichstand. Toleranz in Forex-Pips (XAU über strategyDistance),
// ein Wert für B&R-Retest und Reaktion, alle TFs. Philip: „Lass mal mit Toleranz 0 anfangen.“ Startwert; Beispiel in levelReaction.cases.js.
export const LEVEL_TOLERANZ_PIPS = 0;
export const levelToleranz = instrument => strategyDistance(LEVEL_TOLERANZ_PIPS * 0.0001, instrument);
const EPS = 1e-9;

// Wann ein Level gebrochen ist (Abbruch der Reaktionssuche), je Art: Zone nach der OB-Kanten-Regel (Docht an der fernen Kante); Preis-Level
// mit grenze (B&R: Extrem der Retest-Kerze) erst, wenn ein Docht die Grenze überbietet, Gleichstand nicht (Philip: „die 07:00 candle schafft
// es nicht einen Preis höher zu drücken als die 06:55 candle, also wüsste ich nciht wo das Problem ist“); sonst (LS) ein Schluss jenseits.
export function levelGebrochen(level, candle, dir) {
  const d = dir === 'bear' ? 1 : -1;
  if (level.top != null) return candleInvalidatesOrderBlock(candle, { top: level.top, bottom: level.bottom, dir: -d });
  if (level.grenze != null) return ((d > 0 ? candle.high : candle.low) - level.grenze) * d > EPS;
  return (candle.close - level.preis) * d > EPS;
}

// level: Preis-Level { preis } (LS, B&R) oder Zone { top, bottom } (OB; Philip: „hasReactionFromLevel(input-egal-welches-level-LS-B&R-oder-OB)“);
// candles: geschlossene Kerzen ab dem Zeitpunkt, ab dem gesucht wird; dir: 'bear' (von unten berührt) | 'bull'.
// Ergebnis { zeit, beruehrung } der ersten Engulfing-Kerze ab der Berührung, null ohne Berührung oder wenn vorher das Level bricht:
// gebrochen nach levelGebrochen; Berührung der Zone wie beim OB.
export function hasReactionFromLevel(level, candles, dir, { instrument }) {
  const d = dir === 'bear' ? 1 : -1, tol = levelToleranz(instrument);
  const zone = level.top != null ? { top: level.top, bottom: level.bottom, dir: -d } : null;
  const beruehrt = zone ? c => candleTouchesOrderBlock(c, zone) : c => ((d > 0 ? c.high : c.low) - level.preis) * d >= -tol - EPS;
  const gebrochen = c => levelGebrochen(level, c, dir);
  const i = candles.findIndex(beruehrt);
  if (i < 0) return null;
  for (let j = i; j < candles.length; j++) {
    if (gebrochen(candles[j])) return null;
    if (j > 0 && isEngulfing(candles[j - 1], candles[j], dir)) return { zeit: candles[j].time, beruehrung: candles[i].time };
  }
  return null;
}
