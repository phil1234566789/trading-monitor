// Ein Stand von „LQ-Sweep + DOB“ aus einem Fixture unter test/fixtures/top-down-wurzel: Kette und OB-Liste mit Stand T, wie die Suche
// (src/tradeSetup3LqSweep.js) sie der Lib reicht.
import { readFileSync } from 'node:fs';
import { analyzeChain, tradeSetup3LqSweep, detectOrderBlocks, orderBlockRecognitionTimes } from '../../src/chartTechnik/index.ts';
import { obMinimum } from '../../src/instrumentConfig.js';
import { replayDaten } from './replay.js';

export function lqSweepFall(datei, T, direction, entryPrice, entryOb, pair) {
  const { asOf, instrument, ...roh } = JSON.parse(readFileSync(new URL(`../fixtures/top-down-wurzel/${datei}.json`, import.meta.url), 'utf8'));
  const bars = replayDaten(roh, T), erkannt = orderBlockRecognitionTimes(bars['5m'], '5m'), dir = direction === 'long' ? 1 : -1;
  const obs = detectOrderBlocks(bars['5m'], '5m', true, obMinimum('XAUUSD', '5m')).filter(o => o.dir === dir && erkannt.get(o.startTime) <= T)
    .map(o => ({ startTime: o.startTime, top: o.top, bottom: o.bottom, recognizedAt: erkannt.get(o.startTime) }));
  return tradeSetup3LqSweep(analyzeChain(bars, { internEbenen: ['4H', '1H', 'M5'], stand: T }), { asOf: T, direction, entryPrice, obs, entryOb, pair });
}
