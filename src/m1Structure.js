import { computeRangesPivots } from './marketStructureAnalysis';
import { buildStructureWithPhases } from './trendPhases.js';
import { closedChecklistCandles } from './closedCandleTimeBasis.js';
import { M1_STRUCTURE_PERIOD } from './m1StructureSettings.js';

export { M1_STRUCTURE_PERIOD };

export function buildM1Structure(rows, anchor, evaluatedAt) {
  const empty = { state: null, pivotsOuter: [], pivotsInner: [], events: [], status: 'waiting' };
  if (!anchor || anchor.recognizedAt > evaluatedAt) return empty;
  const candles = closedChecklistCandles(rows, '1m', evaluatedAt).filter(c => !c.ignored);
  // Vorlauf zählt echte Kerzen, damit ein Wochenende keine Fraktalbestätigung vortäuscht.
  if (candles.filter(c => c.time < anchor.pivotTime).length < M1_STRUCTURE_PERIOD) {
    return { ...empty, status: 'missing' };
  }
  const pivotsOuter = computeRangesPivots(candles, M1_STRUCTURE_PERIOD, anchor.pivotTime);
  // M1-P2 lieferte Fehlsignale: auch Nested/CHoCH/BOS dürfen nur P5 verarbeiten.
  // Leere Inner-Liste nutzt den bestehenden Kern ohne doppelte Pivot-Einspeisung.
  const pivotsInner = [];
  return { ...buildStructureWithPhases(pivotsOuter, pivotsInner, M1_STRUCTURE_PERIOD, M1_STRUCTURE_PERIOD, candles, 60),
    pivotsOuter, pivotsInner, status: 'ready' };
}
