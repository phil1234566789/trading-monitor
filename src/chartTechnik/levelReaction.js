// Reaktion vom Level, für jedes Level (LS, B&R, OB-Kante …): ab der ersten Berührung die erste Engulfing-Kerze in Reaktionsrichtung.
// Philip: „prüft ob ab berührung des Levels eine ENGULFING Candle entstand“; test/levelReaction.test.js.
import { isEngulfing } from './candlePatterns.js';
import { candleTouchesOrderBlock, candleInvalidatesOrderBlock } from './orderBlockDetection.js';
import { strategyDistance } from '../instrumentConfig.js';

// Berührung eines Levels: Docht bis so viele Forex-Pips davor zählt (XAU über strategyDistance). Gilt für B&R-Retest und Reaktion.
// EUR M5 27.11. 15:40 (0,1 Pip vor dem Level) ist Philips Retest, 30.11. 12:50 (0,9) nicht.
export const LEVEL_TOLERANZ_PIPS = 0.5;
export const levelToleranz = instrument => strategyDistance(LEVEL_TOLERANZ_PIPS * 0.0001, instrument);
const EPS = 1e-9;

// level: Preis-Level { preis } (LS, B&R) oder Zone { top, bottom } (OB; Philip: „hasReactionFromLevel(input-egal-welches-level-LS-B&R-oder-OB)“);
// candles: geschlossene Kerzen ab dem Zeitpunkt, ab dem gesucht wird; dir: 'bear' (von unten berührt) | 'bull'.
// Ergebnis { zeit, beruehrung } der ersten Engulfing-Kerze ab der Berührung, null ohne Berührung oder wenn vorher das Level bricht:
// Preis-Level bei einem Schluss jenseits, Zone nach der OB-Kanten-Regel (Docht an der fernen Kante), Berührung der Zone wie beim OB.
export function hasReactionFromLevel(level, candles, dir, { instrument }) {
  const d = dir === 'bear' ? 1 : -1, tol = levelToleranz(instrument);
  const zone = level.top != null ? { top: level.top, bottom: level.bottom, dir: -d } : null;
  const beruehrt = zone ? c => candleTouchesOrderBlock(c, zone) : c => ((d > 0 ? c.high : c.low) - level.preis) * d >= -tol - EPS;
  const gebrochen = zone ? c => candleInvalidatesOrderBlock(c, zone) : c => (c.close - level.preis) * d > EPS;
  const i = candles.findIndex(beruehrt);
  if (i < 0) return null;
  for (let j = i; j < candles.length; j++) {
    if (gebrochen(candles[j])) return null;
    if (j > 0 && isEngulfing(candles[j - 1], candles[j], dir)) return { zeit: candles[j].time, beruehrung: candles[i].time };
  }
  return null;
}
