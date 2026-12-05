// Fälle der Anti-Confluence-Suche (find_anti_confluences). Format: test/chartTechnikCases.test.js. Randfälle: test/antiConfluence.test.js.
import {
  antiConfluenceCandidates, findAntiConfluenceDivergenceCandidates, findAntiConfluenceObCandidates,
  findAntiConfluenceSweepCandidates, findInvalidationObCandidates, isFreshCounterInducement,
} from './index.ts';

const STEP6 = '00-trading-steps/06-dealing-range-validieren/06-dealing-range-validieren.md';
// EURUSD-Short, Dienstag 22.09.2026: Analyse 17:31, 1H-Tief 1,14339 um 10:00 gesweept, Pivot vom 30.07. (major).
const NOW = 1_790_091_102, SWEPT = 1_790_064_000, PIVOT = 1_785_394_800;
const SHORT = { direction: 'short', zoneLow: 1.35, zoneHigh: 1.365, currentPrice: 1.365, nowSec: NOW };
const zone = (o) => ({ top: 1.36, bottom: 1.358, dir: 1, touched: false, invalidated: false, endTime: NOW, timeframe: '1H', ...o });

export default {
  docs: {
    findAntiConfluenceObCandidates: { text: 'Gegenläufige OBs (bullisch gegen Short), deren nahe Kante zwischen aktuellem Preis und fernstem Target liegt. Gehalten zählt HTF 14 Tage, M5 nur am selben Handelstag.', link: STEP6 },
    findAntiConfluenceSweepCandidates: { text: 'Gesweepte Gegen-Level (Tief gegen Short) in der Zone, dazu zonenfrei die Inducements von heute.', link: STEP6 },
    isFreshCounterInducement: { text: '1H/4H-Level, heute gesweept und beim Sweep mindestens medium alt: gilt als Anti-Confluence, auch außerhalb der Zone.', link: 'liquidität.md#regel--kein-trade-gegen-einen-kraftvollen-major-inducement' },
    findAntiConfluenceDivergenceCandidates: { text: 'Gegenläufige RSI-Divergenz, deren jüngerer Schwungpunkt heute in der Zone liegt.', link: STEP6 },
    findInvalidationObCandidates: { text: 'Unberührte Gegen-OB höchstens 10 Pips (Gold skaliert) hinter der Invalidierung: Magnet gegen den Trade.', link: STEP6 },
    antiConfluenceCandidates: { text: 'Alle vier Kandidatenlisten für eine Dealing Range: Zone aus fernstem Target und aktuellem Preis.', link: STEP6 },
  },
  cases: [
    { fn: 'findAntiConfluenceObCandidates', name: 'Short: bullische OB in der Zone zählt, jenseits des Targets nicht',
      run: () => findAntiConfluenceObCandidates([zone(), zone({ top: 1.349, bottom: 1.347 })], SHORT).map((z) => z.edgePrice), expected: [1.36] },
    { fn: 'findAntiConfluenceObCandidates', name: 'Gehaltene M5-OB von gestern zählt nicht mehr',
      run: () => findAntiConfluenceObCandidates([zone({ timeframe: '5M', touched: true, endTime: SWEPT - 86400 })], SHORT), expected: [] },
    { fn: 'findAntiConfluenceSweepCandidates', name: 'Major-Inducement von heute zählt auch unter der Zone',
      description: 'EURUSD 22.09.: das Tief lag 4 Pips unter der Zonenuntergrenze, weil der Preis schon tiefer war als das Ziel.',
      run: () => findAntiConfluenceSweepCandidates([{ price: 1.34, dir: -1, touched: true, timeframe: '1H', pivotTime: PIVOT, touchedTime: SWEPT }], SHORT).map((l) => l.price), expected: [1.34] },
    { fn: 'isFreshCounterInducement', name: 'Minor oder M5 ist kein Inducement',
      run: () => [isFreshCounterInducement({ timeframe: '1H', pivotTime: SWEPT - 3 * 3600, touchedTime: SWEPT }, NOW), isFreshCounterInducement({ timeframe: '5M', pivotTime: PIVOT, touchedTime: SWEPT }, NOW)], expected: [false, false] },
    { fn: 'findAntiConfluenceDivergenceCandidates', name: 'Bullische Divergenz von heute in der Zone zählt gegen Short',
      run: () => findAntiConfluenceDivergenceCandidates([{ type: 'bullish', toPrice: 1.36, toTime: SWEPT }, { type: 'bullish', toPrice: 1.36, toTime: SWEPT - 86400 }], SHORT).length, expected: 1 },
    { fn: 'findInvalidationObCandidates', name: 'Gold: 10 Pips skalieren mit strategyScale',
      run: () => findInvalidationObCandidates([{ top: 4210, bottom: 4205, dir: -1, touched: false, invalidated: false }], { direction: 'short', invalidation: 4200, instrument: 'XAUUSD' }).map((z) => z.edgePrice), expected: [4205] },
    { fn: 'antiConfluenceCandidates', name: 'Short-Zone aus fernstem Target und aktuellem Preis',
      run: () => Object.values(antiConfluenceCandidates({ direction: 'short', zoneBoundPrice: 1.35, currentPrice: 1.365, invalidation: 1.37, obZones: [zone()], liquidityLevels: [], candles: [], nowSec: NOW, instrument: 'EURUSD' })).map((l) => l.length), expected: [1, 0, 0, 0] },
  ],
};
