import { describe, expect, it } from 'vitest';
import * as lib from '../src/chartTechnik/index.ts';
import { LIB_CASES, LIB_DOCS, LIB_SUITES, runCase } from '../src/libDocsCases.js';

// Fall-Dateien als Spezifikation: je Lib-Funktion src/chartTechnik/<modul>.cases.js mit
//   export default { docs: { <fn>: { text, link? } }, cases: [{ fn, name, description?, source?: { asset, tf }, candles?, run(candles), expected, overlay?(result, candles), chart?: { barSpacing, pricePerPx } }] }
// source nur bei echten Kerzen (Asset/TF, Zeit zeigt die Seite in Berlin-Zeit); link relativ zum trading-Repo.
// overlay(result, candles) liefert { markers, zones, levels, divergences } NUR aus dem Ergebnis (die Seite zeichnet damit bei rotem
// Fall IST = overlay(expected) gestrichelt über SOLL = overlay(Lib-Ergebnis)); chart überschreibt die feste Kerzengröße (src/libCaseChartGeometry.js). Fälle nie aufweichen, nur ergänzen.
describe('Lib-Fälle', () => {
  // offen: Philips Erwartung steht, die Regel dazu fehlt noch; it.fails meldet, sobald die Lib sie erfüllt (dann offen streichen).
  for (const c of LIB_CASES) (c.offen ? it.fails : it)(`${c.fn}: ${c.name}`, () => expect(runCase(c)).toEqual(c.expected));
});

const PUBLIC = Object.keys(lib).filter((name) => typeof lib[name] === 'function');

// Öffentliche Funktionen ohne Fall, je mit Grund. Bekommt eine einen Fall, fliegt sie hier raus (Test unten).
const NOCH_KEIN_FALL = 'Stufe 1 deckt nur die Kernfunktionen ab; Fall folgt';
const BAUSTEIN = 'interner Baustein einer Funktion mit Fällen, wird über deren Fälle mitgeprüft';
const STRUKTUR_BAUSTEIN = 'Baustein der Struktur 1.0, Fälle kommen mit buildMarketStructureState';
const KEIN_FACHBEGRIFF = 'Hilfsfunktion ohne eigene Fachdefinition (Zeit-/Kerzen-Werkzeug, Formatierung oder Zustand)';
const STRUKTUR2 = 'Struktur 2.0, von den H4-Abnahme-Ständen nicht durchlaufen (M5, Kontext, Pane); prüfen test/structure2Faelle, structure2Katalog, structure2Timeline, structure2Bos';
const MESSSTAND_TS3 = 'Option im Messstand (Trade-Setup 3.0), Standard aus; Spezifikation test/structure2RetestPivotTod.test.js, Galerie folgt mit der Entscheidung zum Standard';
const TS3_KETTE = 'Trade-Setup 3.0 braucht je Fall eine volle Struktur-2.0-Kette (4H/1H/M5 über Monate), zu groß für die Galerie; Spezifikation test/tradeSetup3.test.js, test/tradeSetup3LqSweep.test.js';
const DOB_UMZUG = 'DOB-Erkennung mit Reaktion, Hold, Ausgang und Live-Fenster, aus src/ in die Lib gezogen; Spezifikation test/doubleOrderBlocks*.test.js, test/dobVerlauf.test.js, Galerie folgt';
const CASE_ALLOWLIST = Object.fromEntries(Object.entries({
  [DOB_UMZUG]: ['closedCandleEnd', 'createClosedCandlePrefix', 'checklistEvaluationTime', 'closedReplayEvaluationTime', 'closedChecklistCandles', 'dobGridInputAt', 'dobLiveWindowStart', 'dobDataAsOf', 'dobLiveWindowInput', 'dobVerlauf', 'evaluateDoubleOrderBlockOutcome', 'evaluateDoubleOrderBlockPriceGap', 'evaluateDoubleOrderBlockRetestDay', 'firstRetestHoldAnchor', 'firstRetestHoldAnchorOf', 'firstRetestHoldHistory', 'reactionOptionsFor', 'dobM5OrderBlocks', 'detectDoubleOrderBlocks', 'doubleOrderBlockDisplay', 'formatRiskPips', 'entryRiskScale', 'entryRiskSpec', 'isGoldInstrument', 'goldChartSelection', 'goldWeekendGapCovered', 'goldM1ClosureCovered', 'forexM1ClosureCovered', 'm1GapCovered', 'm1FvgEntryCandidates', 'matchM1FvgEntryCandidate', 'm1FvgCardPrefill', 'm1FvgEntryPrefill', 'priceRoundingTolerance', 'm1FvgFullyFilled', 'm1FvgEntrySequence', 'advanceM1FvgEntrySequence', 'm1FvgSequenceResult', 'evaluateM1FvgRetestSequence', 'orderBlockMitigationFvg', 'evaluateOrderBlockMitigation', 'orderBlockPenetration', 'measureOrderBlockPenetration', 'measureOrderBlockPriceGeometry', 'insideEntryWindow', 'ReactionDataError', 'measureReactionContact', 'withinTouchTolerance', 'reactionBreaksOrderBlock', 'createOrderBlockReactionContext', 'openAt', 'evaluateReactionStop', 'exactRetestAnchor', 'evaluateOrderBlockReaction', 'internalFvgOpenAt', 'internalOrderBlockFvgs', 'firstIndex', 'reactionOrSkip', 'reactionVerdict', 'orderBlockRetestHoldHistory', 'orderBlockRetestHoldAt', 'candleTouchesPrice', 'firstTouchAfter'],
  [TS3_KETTE]: ['tradeSetup3', 'tradeSetup3ObBos', 'tradeSetup3LqSweep', 'tradeSetup3LqKraftquelle'],
  [MESSSTAND_TS3]: ['retestPivotTod'],
  ['Target-Extrem des Trends, in der Galerie als Target-Linie der H4 Analyse zu sehen; Spezifikation test/structure2TargetErreicht.test.js']: ['trendExtrem'],
  [STRUKTUR2]: ['m5Zonen', 'structureContext', 'zielErreicht', 'messFelder', 'buildPaneRows', 'chartPivots', 'phaseIntervals', 'strukturBos', 'internRanges', 'swingRanges', 'internBos'],
  [NOCH_KEIN_FALL]: ['hasUninterruptedSweepReaction', 'm5Suchrichtung', 'pivotBeforeRangeOrigin', 'wilderAtrValues', 'closesPastLevel', 'computeEma', 'detectOrderBlockLiquidityLevels', 'filterRelevantLevels', 'selectRelevantHtfLevels', 'm1FvgBounds', 'confirmedM1Fvg', 'isUntouchedAsOf', 'computeRangesPivots', 'buildMarketStructureState', 'deriveTrendReaction', 'c1EdgeCandidate', 'applyPendingEdge', 'detectOrderBlocksWithEdge', 'isBoxInvalidated', 'orderBlockRecognitionTimes', 'orderBlockFollowsSweep', 'computeRsi', 'rsiZone', 'detectRsiDivergenceHistory', 'classifyDivergenceOutcome', 'summarizeDivergenceOutcomes', 'sessionOccurrences', 'markIgnoredCandles', 'markSessionExtremes', 'htfObCandles', 'contextForPivot', 'bonusLabelForPivot'],
  [BAUSTEIN]: ['isMarketClose', 'dobPreviousSessionStart', 'nextTradingDayChange', 'sweepExtremeBrokenAt', 'lqLevelGueltig', 'levelToleranz', 'levelGebrochen', 'fvgRelevant', 'rangeOriginTime', 'businessSecondsBetween', 'confirmedLiquidityLevels', 'advanceLiquidityTouches', 'orderBlockState', 'advanceOrderBlocks', 'orderBlockSnapshot'],
  [STRUKTUR_BAUSTEIN]: ['initMarketStructureState', 'applyMarketStructurePivot', 'applyInnerMarketStructurePivot'],
  [KEIN_FACHBEGRIFF]: ['aggregateCandles', 'candleBarSeconds', 'closedHourAtrResolver', 'candlesInWindow', 'withCandleCloseWindow', 'pivotTimeOf', 'collectNestedChain', 'innermostStructureStart', 'pivotForDisplay', 'summarizeMarketStructureState', 'daysOrAll', 'sessionFromRow', 'buildSessionContextLookup', 'kettenVerlauf', 'kettenKerzen'],
}).flatMap(([reason, names]) => names.map((name) => [name, reason])));

it('jede öffentliche Lib-Funktion hat einen Fall oder steht mit Grund in der Allowlist', () => {
  const covered = new Set([...LIB_CASES.map((c) => c.fn), ...LIB_SUITES.flatMap((s) => s.fns)]);
  expect(PUBLIC.filter((name) => !covered.has(name) && !CASE_ALLOWLIST[name])).toEqual([]);
  expect(Object.keys(CASE_ALLOWLIST).filter((name) => covered.has(name) || !PUBLIC.includes(name))).toEqual([]);
});

it('Fälle nennen nur öffentliche Funktionen, jede mit Fachbeschreibung', () => {
  expect(LIB_CASES.filter((c) => !PUBLIC.includes(c.fn) || !LIB_DOCS[c.fn]?.text).map((c) => c.id)).toEqual([]);
  expect(LIB_CASES.filter((c) => c.source && !c.candles?.length).map((c) => c.id)).toEqual([]);
  expect(LIB_SUITES.filter((s) => s.fns.some((name) => !PUBLIC.includes(name))).map((s) => s.id)).toEqual([]);
});

// Philips Kommentare hängen an fn + Fallname (lib_case_comments); ein doppelter Name würde zwei Fälle verkoppeln.
it('Fallnamen sind je Funktion eindeutig', () => {
  const keys = LIB_CASES.map((c) => c.key);
  expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([]);
});

// Die Seite lädt die Fall-Reihen per import statt fs; der volle IST/SOLL-Lauf steht in test/structure2H4Abnahme.test.js.
it('Fall-Reihen laden über denselben Weg wie die Seite', async () => {
  for (const suite of LIB_SUITES) {
    const daten = await suite.load();
    expect(daten.staende.length).toBeGreaterThan(0);
    expect(daten.soll(daten.staende[0]).abweichungen).toEqual([]);
  }
});
