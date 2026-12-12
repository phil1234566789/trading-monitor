// Reaktion vom Level, für jedes Level (LS, B&R, OB-Kante …): ab der ersten Berührung die erste Engulfing-Kerze in Reaktionsrichtung.
// Philip: „prüft ob ab berührung des Levels eine ENGULFING Candle entstand“; test/levelReaction.test.js.
import { isEngulfing } from './candlePatterns.js';
import { strategyDistance } from '../instrumentConfig.js';

// Berührung eines Levels: Docht bis so viele Forex-Pips davor zählt (XAU über strategyDistance). Gilt für B&R-Retest und Reaktion.
// EUR M5 27.11. 15:40 (0,1 Pip vor dem Level) ist Philips Retest, 30.11. 12:50 (0,9) nicht.
export const LEVEL_TOLERANZ_PIPS = 0.5;
export const levelToleranz = instrument => strategyDistance(LEVEL_TOLERANZ_PIPS * 0.0001, instrument);
const EPS = 1e-9;

// level: { preis }; candles: geschlossene Kerzen ab dem Zeitpunkt, ab dem gesucht wird; dir: 'bear' (Widerstand von unten berührt) | 'bull'.
// Ergebnis { zeit, beruehrung } der ersten Engulfing-Kerze ab der Berührung, null ohne Berührung oder wenn vorher ein Schluss jenseits
// des Levels kommt (das Level hat nicht gehalten).
export function hasReactionFromLevel(level, candles, dir, { instrument }) {
  const d = dir === 'bear' ? 1 : -1, tol = levelToleranz(instrument);
  const i = candles.findIndex(c => ((d > 0 ? c.high : c.low) - level.preis) * d >= -tol - EPS);
  if (i < 0) return null;
  for (let j = i; j < candles.length; j++) {
    if ((candles[j].close - level.preis) * d > EPS) return null;
    if (j > 0 && isEngulfing(candles[j - 1], candles[j], dir)) return { zeit: candles[j].time, beruehrung: candles[i].time };
  }
  return null;
}
