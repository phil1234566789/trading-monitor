// Eingabe der LS-Reaktion (evaluateLiquiditySweepReaction) mit einem Stand: clean = Kerzen der Ebene bis zum Stand ohne Spread Hour,
// obs = bis dahin bekannte OBs, alle = P2-Pivots der Ebene (detectLiquidityLevels). Ein Pivot zählt erst, wenn seine Bestätigungskerzen
// geschlossen sind. Geteilt von der M5 Analyse (h4Analyse.js) und der Docht-Drehung im internen Zickzack (internerZickzack.js).
import { LS_REACTION_EXTREME_PERIOD } from '../liquiditySweepReaction.js';
import { firstAfter } from './pivots.js';

export function lsReaktionStand(clean, obs, alle) {
  const bis = clean.at(-1 - LS_REACTION_EXTREME_PERIOD)?.time ?? -Infinity;
  const bekannt = rows => rows.slice(0, firstAfter(rows.map(p => ({ time: p.pivotTime })), bis));
  return { obs, candles: clean, pivots: { highs: bekannt(alle.highs), lows: bekannt(alle.lows) } };
}
