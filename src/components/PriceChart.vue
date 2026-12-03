<script setup>
import CopyButton from "./ui/CopyButton.vue";
import {lsReactionRequestedBoundary} from '../lsReactionContextLoader.js';
import {closedReplayEvaluationTime} from '../tradeSetupChecklistTimeBasis.js';
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { nextCandlePollDelay } from "../candlePolling.js";
import { usePriceChartM1Structure } from '../composables/usePriceChartM1Structure.js';
import { useTradeSetup2History } from '../composables/useTradeSetup2History.js';
import { isTradeSetup2SnapshotView } from '../tradeSetup2Snapshot.js';
import { snapshotChartCandleCount } from '../tradeSetup2SnapshotIndicators.js';
import TradeSetup2Loading from './TradeSetup2Loading.vue';
import { createSetup2Repository } from '../setup2Repository.js';
import TradeSetup2Controls from './TradeSetup2Controls.vue';
import M1StructureStatus from './M1StructureStatus.vue';
import { useM5CandleClock } from "../composables/useM5CandleClock.js";
import { isGoldInstrument } from '../goldChartPolicy.js';
import { goldWeekendClosed } from '../fxcmGoldCalendar.js';
import { useGoldChartHistory } from '../composables/useGoldChartHistory.js';
import {useDoubleOrderBlockChart} from '../composables/useDoubleOrderBlockChart.js';
import {renderDobTrade,dobTradeFrame} from '../dobTradeRendering.js';
import {usePriceChartDobPositions} from '../composables/usePriceChartDobPositions.js';
import DoubleOrderBlockStatus from './DoubleOrderBlockStatus.vue';
import LsReactionStatus from './LsReactionStatus.vue';
import {tradeSetupSourceDetails,tradeSetupInteractionRows} from '../tradeSetupSourcePresentation.js';
import ChartIndicatorStatusStack from './ChartIndicatorStatusStack.vue';
import { goldNativeZones } from '../priceChartObZones.js';
import { WATCHED_OB_TIMEFRAMES } from '../../supabase/functions/_shared/obTimeframes.js';
import M5CandleClock from "./M5CandleClock.vue";
import { createPriceChart } from "../priceChartSetup.js";
import { historicalEvidenceHint } from "../tradeEvidence";
import { renderPersistedZones, OrderBlockPrimitive, obZoneNaturalKey } from "../orderBlocks.js";
import { applySelectionHalo } from "../chartSelectionHalo.js";
import { applyChartObjectHighlights, chartObjectRoleTarget, hasChartObjectPinCandidate, roleItemHead } from "../chartObjectRegistry.js";
import { usePriceChartPinnedChartObjects } from "../composables/usePriceChartPinnedChartObjects.js";
import {
  firstCandleTouch,
  firstCandleTouchRange,
  obBoxTouchState,
  filterHistorical,
  currentPriceEstimate,
  collectObsZones,
  mergePinnedZones,
} from "../priceChartObZones.js";
import { markIgnored, markHtfObCandles } from "../ignoredCandles.js";
import {
  matchTradeSetup,
  matchLiquidityLevel,
  matchOBZone,
  matchFibLevel,
  matchDivergence,
  findNearbyPinCandidates as findNearbyPinCandidatesPure,
  hasNearbyPinCandidate as hasNearbyPinCandidatePure,
  LIQUIDITY_LINE_CLICK_TOLERANCE_PX,
} from "../priceChartHitTest.js";
import { LiquidityLinePrimitive, liquidityLevelNaturalKey } from "../liquidity.js";
import { findNearestLiquidityTargets, findNearestObTargets } from "../findTargets.js";
import { findAntiConfluenceCandidates } from "../findAntiConfluences.js";
import { usePriceChartLiquidity } from "../composables/usePriceChartLiquidity.js";
import { usePriceChartDailyPivots } from "../composables/usePriceChartDailyPivots.js";
import { sessions } from "../sessions.js";
import { newsEvents, newsCalendar } from "../newsEvents.js";
import { tradingSchedules } from "../tradingSchedules.js";
import { usePriceChartSessionsAndNews } from "../composables/usePriceChartSessionsAndNews.js";
import { summarizeMarketStructureState } from "../chartTechnik/index.ts";
import { computeTrendChain } from "../tradeSetupCockpit";
import { DivergenceLinePrimitive } from "../rsiRendering.js";
import { usePriceChartRsi } from "../composables/usePriceChartRsi.js";
import { usePriceChartStructure2 } from "../composables/usePriceChartStructure2.js";
import { usePriceChartCockpit } from "../composables/usePriceChartCockpit.js";
import { chartColors, cssColor, cssColorScaled } from "../chartColors.js";
import { tintFvgCandles, tintM1FvgCandle } from "../fvgCandleTint.js";
import {createM1FvgChartSelection} from '../m1FvgChartSelection.js';
import {createJournalTpChartSelection} from '../journalTpSelection.js';
import { chartLineWidths, lineWidth } from "../chartLineWidths.js";
import { useTabScopedRef } from "../composables/useTabScopedRef.js";
import {
  RECENT_PAGE_SIZE,
  FOREX_HISTORY_PAGE_SIZE,
  JUMP_TARGET_BUFFER_BARS,
  MAX_JUMP_FETCH_PAGES,
  INITIAL_CANDLE_COUNT,
  LAZY_LOAD_LOGICAL_THRESHOLD,
  TRADE_MARKER_BARS,
  TRADE_SETUP_OB_WIDTH_SEC,
  TRADE_SETUP_OB_FILL_RATIO,
  TRADE_SETUP_OB_BORDER_RATIO,
  COPIED_FEEDBACK_MS,
  DEBUG_AUTOSAVE_INTERVAL_MS,
  TARGET_TIER_WIDTH_RATIO,
  CATEGORY_ICON,
  CATEGORY_COLOR_KEY,
  POLL_RETRY_DELAY_MS,
  POLL_MAX_RETRIES,
  REPLAY_FETCH_DEBOUNCE_MS,
} from "../priceChartConstants.js";
import { buildActiveMetadataSnapshot, hasActiveMetadata as hasActiveMetadataFor, saveDebugMetadataSection } from "../debugMetadata.js";
import { usePriceChartDrawings } from "../composables/usePriceChartDrawings.js";
import {useMmtTargetDrawing} from '../composables/useMmtTargetDrawing.js';
import {useBrokerPositionDrawing} from '../composables/useBrokerPositionDrawing.js';
import {useTradeIdeaDrawing} from '../composables/useTradeIdeaDrawing.js';
import {useDrawings} from '../composables/useDrawings.js';
import { measureDrawing } from "../chartMeasure.js";
import {usePriceChartLsReaction} from '../composables/usePriceChartLsReaction.js';
import { usePriceChartMarketStructure } from "../composables/usePriceChartMarketStructure.js";
import { usePriceChartChecklist } from "../composables/usePriceChartChecklist.js";
import { createChecklistStatisticsStore } from "../tradeSetupChecklistStatistics.js";
import { supabase } from "../supabaseClient.js";
import { usePriceChartTradeSetupDrawing } from "../composables/usePriceChartTradeSetupDrawing.js";
import { renderTradeMarkers } from "../tradeMarkers.js";
import { barSecondsFor, REPLAY_LOOKAHEAD_SEC } from "../timeframes.js";
import { usePriceChartLsReactionLevels } from "../composables/usePriceChartLsReactionLevels.js";
import {
  fetchInitialCandles as fetchInitialForexCandles,
  fetchRecentCandles as fetchRecentForexCandles,
  fetchOlderCandles as fetchOlderForexCandles,
  fetchNextCandle,
} from "../forexCandles.js";
import { fetchCandlesCached, mergeCandles } from "../candleCache.js";
import { nextReplayCandle, isPreparedReplayStep } from "../replayCandleStep.js";
import {
  replayFetchToMs,
  businessSecondsBetween,
  mergeRecent,
  isTimeCovered,
  tradesVisibleForCandles,
} from "../chartTimeUtils.js";
import { loadCandlesAroundTrade, computeJumpViewport } from "../priceChartJumpToTime.js";
import { classifyAge } from "../chartTechnik/index.ts";
import { kindLabel as targetKindLabel } from "../tradeTargets";
import { tradesVisible } from "../tradeVisibility.js";
import { evidenceKindLabel, isOrderBlockEdgeSweep } from "../tradeEvidence";
import { useStatusBar } from "../composables/useStatusBar.js";
import { fmtPrice, fmtDateTime, pricePrecisionForInstrument } from "../format.js";
import MetadataPanel from "./MetadataPanel.vue";
import JsonTree from "./JsonTree.vue";
import RsiDivergenceStatsPanel from "./RsiDivergenceStatsPanel.vue";
import TargetPickerModal from "./TargetPickerModal.vue";
import AntiConfluencePickerModal from "./AntiConfluencePickerModal.vue";

const props = defineProps({
  showTradeSetup2: { type: Boolean, default: false },
  tradeSetup2HistoryCount: { type: Number, default: 5 },
  tradeSetup2Variant: { type: String, default: 'wide' },
  selectedTradeSetup2Id: { type: String, default: null },
  tradeSetup2RunId: { type: String, default: null },
  symbol: { type: String, required: true },
  currentBar: { type: String, required: true },
  trades: { type: Array, default: () => [] },
  // Hover-Hervorhebung (Chat 2026-08-01, Philips Wunsch für bessere Live-Kommunikation mit Lana):
  // trade_positions.id der gerade in TradesTable.vue ODER (seit Chat 2026-08-18) einer
  // PinPanel.vue-Zeile mit kind='trade_position' gehoverten Zeile, null wenn keine — siehe
  // renderTradeMarkers/tradeMarkers.js für die eigentliche Glow-Darstellung. Bewusst NUR eine Id
  // (kein ganzer Trade), analog zu selectedSetupId-artigen Props andernorts in diesem Repo.
  hoveredTradeId: { type: [String, Number], default: null },
  // Pin-Panel-Hover (Chat 2026-08-18, siehe PinPanel.vue: @mouseenter je Zeile) — zusätzlich zum
  // dauerhaften pinObZoneKeys/pinTradeSetupIds/…-Highlight EIN kurzzeitig hervorgehobenes Objekt,
  // damit Philip einer langen Pin-Liste die einzelnen Chart-Highlights zuordnen kann. Analog zu
  // hoveredTradeId, aber EIN Prop pro Pin-Art; kind='trade_position' läuft bewusst über das
  // bestehende hoveredTradeId statt eines eigenen Props (siehe Dashboard.vue: onPinHover).
  hoveredPinObZoneKey: { type: String, default: null },
  hoveredPinTradeSetupId: { type: [String, Number], default: null },
  hoveredPinTradeConfirmationId: { type: [String, Number], default: null },
  // Analog zu hoveredPinTradeConfirmationId, aber für Targets (trade_targets.id) — kein Pin-Panel-
  // Ursprung (Pin kennt keinen eigenen "trade_target"-kind), nur TSC-/TradeEditModal-Zeilen-Hover
  // (Chat 2026-08-30, siehe Dashboard.vue: hoveredTradeTargetId).
  hoveredTradeTargetId: { type: [String, Number], default: null },
  hoveredPinLiquidityLevelKey: { type: String, default: null },
  hoveredPinRsiDivergenceKey: { type: String, default: null },
  // Gepinnte Objekte, direkt aus ihren pin_context-Daten gebaut statt nur als Vergleichsschlüssel
  // gegen eine Live-Neuberechnung genutzt (Task "Pin-Kontext: gepinnte Objekte direkt rendern") —
  // ein Pin, dessen Zeitpunkt außerhalb des aktuell live erkannten Ergebnisses liegt, bekommt so
  // trotzdem ein Chart-Objekt zum Anheften (siehe mergePinnedZones/-Levels in refreshPoiZonesInternal/
  // refreshLiquidityInternal/refreshTradeSetupLinksInternal/refreshRsiDivergenceInternal).
  // touched===null (nur M5-ob_zones-Zeilen/m5_liquidity_level, reiner Snapshot ohne Live-Status,
  // siehe Dashboard.vue: pinnedObZones-Kommentar) wird anhand der geladenen Kerzen self-geheilt.
  pinnedObZones: { type: Array, default: () => [] },
  // Task "Chart-Objekte: OBs auf kanonische ob_zones-ID konsolidieren", Punkt 7 — die von
  // poi-watcher persistierten 1H/4H-Zonen (src/obZones.js: fetchObZones, in Dashboard.vue gepollt),
  // ungefiltert über alle Instrumente, siehe filterDbObZones/collectObsZones unten für die
  // Instrument-/Replay-Filterung. Ersetzt dort den bisherigen Live-Recompute, der auf ein fest
  // begrenztes Kerzenfenster begrenzt war und ältere Zonen strukturell nie fand.
  dbObZones: { type: Array, default: () => [] },
  // Task "Chart zeichnet die persistierten Trade-Setups" — die von poi-watcher persistierten
  // trade_setups (src/tradeSetups.js: fetchTradeSetups, in Dashboard.vue je Instrument + Replay-
  // Stand gepollt), gemischt mit der Live-Erkennung statt sie zu ersetzen (siehe
  // computeTradeSetups). Grund: Alarm und Chart laufen auf zwei getrennt portierten Kopien, nichts
  // prüft sie gegeneinander — so zeigt der Chart per Konstruktion, was alarmiert hat.
  dbTradeSetups: { type: Array, default: () => [] },
  pinnedLiquidityLevels: { type: Array, default: () => [] },
  pinnedTradeSetups: { type: Array, default: () => [] },
  pinnedRsiDivergences: { type: Array, default: () => [] },
  // Pin-Kontext (Chat 2026-08-01, siehe pinContext.js) — Set von trade_positions.id,
  // die Philip per Rechtsklick dauerhaft "an Lana übergeben" hat, zeichnet einen permanenten
  // (nicht nur Hover-) Ring um deren Entry/Exit, siehe renderTradeMarkers/tradeMarkers.js.
  pinTradeIds: { type: Set, default: () => new Set() },
  // Pin-Kontext für OB-Zonen (Chat 2026-08-01) — Set von obZoneNaturalKey-Strings (siehe
  // orderBlocks.js), analog zu pinTradeIds oben, aber Natural-Key statt Id (Forex-OB-Boxen
  // haben keine eigene DB-id im live gezeichneten Zonen-Objekt, siehe collectObsZones).
  pinObZoneKeys: { type: Set, default: () => new Set() },
  // Pin-Kontext, dritte Art (Chat 2026-08-01, dritte Runde) — Set von trade_setups.id, siehe
  // refreshTradeSetupLinksInternal.
  pinTradeSetupIds: { type: Set, default: () => new Set() },
  // Pin-Kontext, vierte Art (Chat 2026-08-01, vierte Runde) — Set von trade_evidence.id
  // (nur kind='ob'-Bestätigungen zeichnen überhaupt eine Box, siehe refreshTradeConfirmationLinksInternal).
  pinTradeConfirmationIds: { type: Set, default: () => new Set() },
  // Pin-Kontext für Liquiditäts-Level (Chat 2026-08-17) — Set von liquidityLevelNaturalKey-Strings
  // (siehe liquidity.js), analog zu pinObZoneKeys. Deckt kind='liquidity_level' (1H, echte DB-
  // Zeile) UND kind='m5_liquidity_level' (Nicht-1h-Snapshot) ab — Dashboard.vue mischt beide je
  // nach aktuellem Timeframe in dieselbe Menge, da hier immer nur EIN Timeframe sichtbar ist.
  pinLiquidityLevelKeys: { type: Set, default: () => new Set() },
  // Journal-Rollen je LQ-Natural-Key: auch M5-Level brauchen ohne Debug ein erkennbares Symbol.
  journalLiquidityCategories: { type: Map, default: () => new Map() },
  // Die Level, die die Invalidierung einer Dealing Range SIND (Philip 22.09.2026) — dieselben
  // liquidityLevelNaturalKey-Strings, tragen im Chart 🚫 + Invalidierungsfarbe, siehe liquidity.js.
  invalidationLiquidityKeys: { type: Set, default: () => new Set() },
  // Die dealing_ranges-Id, deren Invalidierungs-Zeile im TSC/Modal gerade gehovert wird (Philip
  // 22.09.2026) — Halo-Gegenstück zu hoveredPinTradeConfirmationId für ein Objekt ohne eigene Id.
  hoveredInvalidationRangeId: { type: Number, default: null },
  // Pin-Kontext für RSI-Divergenz-Konnektoren (Chat 2026-08-17) — Set von
  // "type|fromTime|toTime"-Strings (siehe rsi.js: rsiDivergenceEntryNaturalKey in pinContext.js),
  // siehe refreshRsiDivergenceInternal.
  pinRsiDivergenceKeys: { type: Set, default: () => new Set() },
  // Ein/Ausblenden der eigenen geloggten Trades (Chat 2026-07-27) — Untermenü-Toggle unter dem
  // übergeordneten "Trades"-Button (showTradeSetups); beide zusammen müssen an sein, damit Trades
  // gezeichnet werden (Bug-Report Philip 2026-07-28: "übergeordneter Trades-Toggle soll Trades
  // auch ausblenden, TSC ist einzige Ausnahme" — siehe refreshTradeMarkersInternal/
  // refreshTradeSetupLinksInternal/refreshTradeTargetLinksInternal).
  showTrades: { type: Boolean, default: true },
  // Ersetzt seit Chat 2026-07-30 den einzelnen showOrderBlocks-Schalter (Bug-Report Philip: "wenn
  // ich Indikatoren > OBs im M5 anhabe, werden mir ganz viele M5 OBs angezeigt" — showOrderBlocks
  // folgte bei Forex bisher IMMER dem gerade angezeigten Chart-Timeframe, nie mehrere gleichzeitig).
  // Jeder der drei Timeframes ist jetzt unabhängig an-/ausschaltbar, siehe refreshPoiZonesInternal.
  showObsM1: { type: Boolean, default: false },
  showObsM5: { type: Boolean, default: false },
  showDoubleOrderBlocks: {type:Boolean,default:false},
  pinnedDoubleOrderBlocks:{type:Array,default:()=>[]},
  dobTrade:{type:Object,default:null},
  // Alle Trades eines DOB-Laufs als Positionen: {enabled, run, showBlocked, withConfig}.
  dobPositions:{type:Object,default:null},
  hoveredDoubleOrderBlockPin:{type:Object,default:null},
  showObs1h: { type: Boolean, default: true },
  showObs15m: { type: Boolean, default: false },
  showObs4h: { type: Boolean, default: true },
  showHistoricalObs: { type: Boolean, default: false },
  showLiquidity: { type: Boolean, default: true },
  // Die von poi-watcher persistierten HTF-Level (1H+4H, siehe src/liquidityLevels.js:
  // fetchLiquidityLevelsHtf, in Dashboard.vue gepollt), unabhängig vom Chart-Timeframe. Seit
  // 2026-08-23 Teil von showLiquidity statt eigenem Toggle (kein zusätzlicher Klick nötig, siehe
  // computeHtfLiquidityLevels/refreshLiquidityInternal).
  dbLiquidityLevelsHtf: { type: Array, default: () => [] },
  // 1D-Periode-4-Struktur-Pivots (Task "Market-Structure-Startpunkt: 1D-Periode-4-Pivots", siehe
  // src/dailyPivots.js: fetchDailyStructurePivots, in Dashboard.vue gepollt) — immer sichtbar
  // (kein eigener Toggle), über alle Timeframes hinweg, siehe usePriceChartDailyPivots.js.
  dbDailyPivots: { type: Array, default: () => [] },
  showPivotSweeps: { type: Boolean, default: false },
  showObSweeps: { type: Boolean, default: false },
  showLiquidity2: { type: Boolean, default: false },
  // Gepinnte Registry-Chartobjekte dieses Charts ([{ id, type, snapshot }]) und die Id des gehoverten Pins.
  pinnedChartObjects: { type: Array, default: () => [] },
  hoveredChartObjectId: { type: String, default: null },
  showLiquidityDebug: { type: Boolean, default: false },
  showTradeSetups: { type: Boolean, default: true },
  tradeSetupHistoryCount: { type: Number, default: 5 },
  // Long/Short einzeln de-/aktivierbar (siehe Chat 2026-07-19: "hilft für die Übersicht") — siehe
  // computeTradeSetups, wirkt auch aufs TSC (currentTradeSetups enthält die deaktivierte Richtung
  // dann gar nicht erst).
  showTradeSetupsLong: { type: Boolean, default: true },
  showTradeSetupsShort: { type: Boolean, default: true },
  showLsReactionLevels: { type: Boolean, default: false },
  // R-/Pip-Skala an jeder Setup-Box (siehe rScale.js, pipScale.js) — je ein eigener Toggle, weil
  // bei einer tradeSetupHistoryCount > 1 schnell viele waagrechte Linien gleichzeitig im Chart
  // stehen.
  showRScale: { type: Boolean, default: true },
  showPipScale: { type: Boolean, default: false },
  rangesPeriod: { type: Number, default: 5 },
  rangesLookbackHours: { type: Number, default: 7 * 24 },
  showRanges: { type: Boolean, default: false },
  showRangesMetadata: { type: Boolean, default: false },
  // Zweiter, eingebetteter Fraktal-Lauf mit eigener Periode/Lookback (siehe Chat 2026-07-19:
  // "wir brauchen nen zweiten state ... mit periode 2" — schnellere Uptrend-Erkennung). Läuft auf
  // denselben H1-Kerzen wie die Periode-5-Ranges (siehe loadRangesCandles: EIN Fetch für beide,
  // kein zweiter cTrader-Connect), aber komplett eigene Pivot-Liste/Cutoff/Debug-Marker — fließt über
  // applyInnerMarketStructurePivot in buildMarketStructureState mit ein.
  ranges2Period: { type: Number, default: 2 },
  ranges2LookbackHours: { type: Number, default: 7 * 24 },
  // Fixer Startzeitpunkt statt rollierendem "letzte X Stunden"-Fenster (Chat 2026-07-21: "im
  // Replaymodus wird das ja immer dynamisch angepasst ... für Testszenarien bräuchte ich einen
  // fixen Punkt") — gilt für BEIDE Perioden gemeinsam (siehe computeRangesPivotsFor/loadRangesCandles).
  rangesFixedStartActive: { type: Boolean, default: false },
  rangesFixedStartTime: { type: Number, default: null },
  // M5-Struktur (PLAN-m5-trend.md) — zwei eigene Toggles, unabhängig vom 1h-showRanges.
  showM5Structure: { type: Boolean, default: false },
  showM1Structure: { type: Boolean, default: false },
  m5StructurePeriod: { type: Number, default: 5 },
  m5Structure2Period: { type: Number, default: 2 },
  showEma: { type: Boolean, default: false },
  // RSI(14)-Panel (Chat 2026-08-11) — anders als EMA (immer M5, siehe refreshEmaInternal) folgt
  // RSI bewusst dem gerade gewählten Chart-Timeframe (allCandles), wie ein klassisches
  // Oszillator-Panel unter dem Candlestick-Chart, siehe refreshRsiInternal.
  showRsi: { type: Boolean, default: false },
  // Struktur 2.0 Phasen-Pane (4H/1H/M5), siehe usePriceChartStructure2.js.
  showStructure2: { type: Boolean, default: false },
  // H4 Analyse auf derselben Struktur-2.0-Kette, siehe h4AnalyseRendering.js.
  showH4Analyse: { type: Boolean, default: false },
  showH4Pivots: { type: Boolean, default: false },
  showH4Zigzag: { type: Boolean, default: false },
  showH4Protected: { type: Boolean, default: true },
  showH4Choch: { type: Boolean, default: true },
  showH4Trend: { type: Boolean, default: true },
  // Divergenz-Konnektoren (Chat 2026-08-11, siehe rsi.js: detectRsiDivergence) — nur wirksam,
  // wenn showRsi auch an ist (siehe refreshRsiDivergenceInternal), da ohne RSI-Pane kein RSI-Bein
  // zum Zeichnen existiert.
  showRsiDivergence: { type: Boolean, default: false },
  // Zusätzlicher, unabhängiger Toggle für die komplette (nicht überlappende) Divergenz-Historie
  // statt nur der aktuell gültigen (Chat 2026-08-11, zweite Runde: "wie viel Aufwand wäre es
  // historische Divergenzen anzuzeigen") — siehe rsi.js: detectRsiDivergenceHistory. Läuft
  // zusätzlich zu showRsiDivergence, ersetzt es nicht.
  showRsiDivergenceHistory: { type: Boolean, default: false },
  rsiDivergenceHistoryCount: { type: Number, default: 5 },
  // Debug-Overlay für die Outcome-Klassifikation (Chat 2026-08-11, dritte Runde, Philip: "kannst du
  // debug mäßig die hits und misses im chart anzeigen") — zeichnet pro sichtbarer Divergenz die
  // Struktur-Marke (rsiDivergenceOutcome.js: classifyDivergenceOutcome), grün bis zum Bruch bei
  // "hit", rot bis zum Fensterende bei "miss". Bewusst EIGENER Toggle statt an showRsiDivergence/
  // -History gekoppelt — reine Debug-Ansicht, kein Feature für den Dauerbetrieb.
  showRsiDivergenceOutcomeDebug: { type: Boolean, default: false },
  // Statistik-Modal (Chat 2026-08-11, vierte Runde: "ich denke wir wären jetzt bereit für
  // statistik") — listet alle gerade im Chart sichtbaren Divergenzen (dieselbe Menge wie oben)
  // inkl. Outcome-Klassifikation in einer Tabelle, plus Aggregat-Werte. Löst dieselbe
  // classifyDivergenceOutcome-Berechnung wie showRsiDivergenceOutcomeDebug aus (siehe
  // refreshRsiDivergenceInternal: EINMAL berechnet, für beide Zwecke wiederverwendet).
  showRsiDivergenceStats: { type: Boolean, default: false },
  // Vertikale News-Marker auf dem Chart (Chat 2026-07-26: "ich würd die News gern visuell irgendwo
  // sehen") — die Event-Liste selbst kommt nicht als Prop, sondern direkt aus dem newsEvents.js-
  // Store (analog zu sessions/showSessions oben), nur die Sichtbarkeit ist ein Toggle.
  showNews: { type: Boolean, default: false },
  // Sessions-Indikator (Chat 2026-07-22) — Sichtbarkeit der Hintergrundbänder; die Session-Liste
  // selbst kommt nicht als Prop, sondern direkt aus dem sessions.js-Store (siehe deep watch unten,
  // analog zu chartColors: der Store ist die Quelle der Wahrheit, nicht Dashboard.vue).
  showSessions: { type: Boolean, default: true },
  // Replay-Modus (siehe Chat 2026-07-19): unix Sekunden, ab denen alles nach "Zeit X" ausgeblendet
  // wird — null = live (kein Clipping). Zum visuellen Prüfen des Ranges-Algos, ohne Zukunft zu
  // sehen, während er noch entsteht.
  replayUntil: { type: Number, default: null },
  // Trade-Setup-Cockpit (siehe Chat 2026-07-19: "wir wollen jetzt step by step alles
  // zusammenstöpseln") — bündelt H1-Range-Analyse + M5-Trade-Setups. Die Karte selbst
  // (TradeSetupCockpit.vue) lebt seit Chat 2026-08-28 in Dashboard.vue als eigene Sidebar-Spalte,
  // nicht mehr hier im Chart-Overlay (Philip: "übersichtlicher, wenn der TSC nicht mehr über dem
  // Chart liegt") — dieser Toggle steuert seitdem nur noch die TSC-Range-Zeichnung AUF dem
  // Candlestick-Chart selbst (siehe renderTradeSetupsInternal weiter unten).
  showTradeSetupCockpit: { type: Boolean, default: true },
  // Debug-Metadaten-Sammel-Panel (siehe Chat 2026-07-20: "damit ich dir nicht ständig die Daten
  // von dem was ich in TradingView sehe hier schreiben muss") — Toolbar-Unterpunkt bei "Debug".
  showDebugMetadata: { type: Boolean, default: false },
  // Zeichnungen (siehe annotations.js) — Liste geparster Annotationen +
  // der Berlin-Kalendertag, gegen den ihre "HH:mm"-Zeitangaben aufgelöst werden (Dashboard.vue
  // leitet das aus dem Replay-Zeitpunkt ab).
  annotations: { type: Array, default: () => [] },
  annotationsDate: { type: String, default: null },
  // Mess-Modus (Philip 2026-09-23) — eigener Klick-Modus neben dem Trade-Modus, nicht innerhalb:
  // gemessen wird frei zwischen zwei Punkten, ohne Treffer auf irgendein Chart-Objekt.
  showBrokerPositions: {type:Boolean,default:true},
  brokerPositions: {type:Array,default:()=>[]},
  measureModeActive: { type: Boolean, default: false },
  // Trade-Modus (Chat 2026-07-27: "damit ich nicht versehentlich in den Chart reinklicke") — nur
  // wenn aktiv, wertet der Klick-Handler unten Klicks auf Trade-Setup-OB-Boxen aus. Sonst bleibt
  // ein Klick beim Pan/Zoom-Verhalten von lightweight-charts, wie bisher.
  tradeModeActive: { type: Boolean, default: false },
  entryFvgPreview: { type: Object, default: null },
  entryFvgSelection: { type: Object, default: null },
  journalTpSelection: {type:Object,default:null},
  // Ziel-Modus (Chat 2026-07-27: "einem Trade ein Target hinzufügen ... die Linien klickbar
  // machen") — nur innerhalb von tradeModeActive relevant, schaltet den Klick-Handler von
  // "Trade-Setup-OB anklicken" auf "Pivot/OB als Target anklicken" um (siehe Dashboard.vue: targetAddTrade).
  targetModeActive: { type: Boolean, default: false },
  // Bestätigungs-Modus (Chat 2026-07-30, siehe Dashboard.vue: confirmationAddTrade) — Teilmenge
  // von targetModeActive (beide setzen tradeModeActive). Nimmt ein komplettes Setup (LS+OB,
  // siehe findClickedSetup) oder eine RSI-Divergenz als GO-Bestätigung an.
  confirmationModeActive: { type: Boolean, default: false },
  // Zusatzargument-Modus (Chat 2026-08-28) — analog zu confirmationModeActive, aber ausschließlich
  // für Fib (Confluence: gibt mehr Sicherheit, aber kein GO) statt Sweep/OB/Divergenz (Confirmation).
  // Eigener Modus statt confirmationModeActive mitzubenutzen, damit "Bestätigung hinzufügen" und
  // "Zusatzargument hinzufügen" in der UI zwei getrennte Buttons/Sektionen bleiben, die jeweils nur
  // ihre eigene Art Chart-Objekt annehmen.
  // Faktisch nicht ganz sauber getrennt: findClickedTarget (Pivot/OB) läuft im Klick-Handler unten
  // als ungegateter Fallback, sobald Fib nicht trifft — ein Pivot/OB-Klick im
  // Confluence-Modus landet also trotzdem als Confluence, nicht nur im Confirmation-Modus. Laut
  // Philip 2026-08-29 momentan okay, kein Fix nötig.
  confluenceModeActive: { type: Boolean, default: false },
  // Anti-Confluence-Modus (Chat 2026-08-28) — nimmt denselben Klick-Satz wie Confirmation UND
  // Confluence zusammen an (pivot/ob über findClickedTarget UND fib/divergence), weil ein
  // gegenläufiges Chart-Objekt jeder der vier Arten als Anti-Confluence taugt (z.B. ein
  // gegenläufiger OB oder eine gegenläufige Divergenz) — anders als confirmationModeActive/
  // confluenceModeActive, die jeweils nur eine Hälfte des Kind-Satzes zulassen.
  antiConfluenceModeActive: { type: Boolean, default: false },
  // TSC-Dealing-Range (Chat 2026-08-26, TSC-Neuaufbau) — null solange die TSC noch keine Range
  // angelegt hat. Seit Chat 2026-08-28 (TSC-Karte zog in eine eigene Dashboard.vue-Sidebar-Spalte
  // um, siehe TradeSetupCockpit.vue) nur noch für die Range-Zeichnung AUF dem Candlestick-Chart
  // selbst gebraucht (renderTradeSetupsInternal) und für TargetPickerModal (direction), nicht mehr
  // für die Karte.
  tscRange: { type: Object, default: null },
});
const emit = defineEmits([
  'setup2-close',
  'setup2-detail-change',
  "checklist-state-change",
  "m1-check-change",
  "chart-height-change",
  "close-ranges-metadata",
  "close-debug-metadata",
  "close-rsi-divergence-stats",
  "select-target",
  'select-entry-fvg',
  'select-journal-tp',
  "select-setup-confirmations",
  'select-double-order-block',
  "pin-context-menu",
  // Generisch seit Chat 2026-08-30 (TradeEditModal.vue bekam dieselben Lupe-Buttons wie die TSC) —
  // openTargetPicker/openAntiConfluencePicker nehmen jetzt einen expliziten range-Parameter statt
  // hart props.tscRange zu lesen, das Payload trägt dealingRangeId/isTsc selbst statt dass der
  // Event-Name (früher "tsc-"-Präfix) die Ziel-Range codiert.
  "add-target-from-picker",
  "add-anti-confluence-from-picker",
  // Mess-Modus: der zweite Klick liefert die fertige Strecke (bis dahin zeichnet der Chart sie
  // selbst als Vorschau, siehe measurePreview).
  "measure-done",
]);

const targetDrawing=useMmtTargetDrawing(()=>props.showBrokerPositions);
const brokerPositionDrawing=useBrokerPositionDrawing(()=>props.showBrokerPositions?props.brokerPositions:[],()=>props.symbol);
const lastCandleTime=ref(null);
const ideaStore=useDrawings();
function ideaPointAt(x,y){
  if(!chart||!candleSeries||!allCandles.length)return null;
  const price=candleSeries.coordinateToPrice(y),scale=chart.timeScale();
  const candles=clipReplay(allCandles),logical=scale.coordinateToLogical(x),last=candles[candles.length-1];
  const time=scale.coordinateToTime(x)??(logical==null||!last?null:last.time+Math.round(logical-(candles.length-1))*barSecondsFor(props.currentBar));
  return price==null||time==null?null:{price,time};
}
const ideaDrawing=useTradeIdeaDrawing({
 context:()=>[props.symbol,props.currentBar,props.replayUntil],
 pointAt:ideaPointAt,save:d=>ideaStore.add(d.annotations,d.title),refresh:()=>{if(chart&&candleSeries)refreshDrawingsInternal();}
});
const { markSuccess } = useStatusBar();
const snapshotView = computed(() => isTradeSetup2SnapshotView(props));
const snapshotCandleState = ref('loading'), snapshotCandleError = ref('');
const checklist = usePriceChartChecklist(props, sessions, emit, undefined, { tradingSchedules, newsEvents, newsCalendar }, createChecklistStatisticsStore(supabase));
const setup2 = useTradeSetup2History(props,checklist.state,{
  repository:createSetup2Repository(supabase),evaluationTime:checklist.evaluationTime,
  configurationInput:()=>({instrument:props.symbol,settings:checklist.settings(),sessionConfigs:sessions,
    tradingWindows:tradingSchedules[props.symbol]?.tradingWindows,news:newsEvents,newsLoadStatus:newsCalendar.status}),
});
const setup2Positions=setup2.positions,setup2Selected=setup2.selected,setup2Loading=setup2.loading,setup2Status=setup2.status,setup2Error=setup2.error;
const snapshotSteps = computed(() => [
  { label: 'Gespeichertes Setup und Belege laden', done: setup2.linkedReady.value },
  { label: 'Chartkerzen laden', done: snapshotCandleState.value === 'ready' },
  { label: 'Setup und Belege zeichnen', done: setup2.linkedRendered.value },
]);
watch(setup2.detailSnapshot,snapshot=>{emit('setup2-detail-change',snapshot);if(candleSeries)refreshChart();});
const m1Structure = usePriceChartM1Structure(props, checklist.state, {
  prerequisitesAt: checklist.m1PrerequisitesAt, evaluationHorizon: checklist.evaluationTime,
  detailSelected: () => snapshotView.value || !!setup2.selected.value,
});
const m1StructureStatus = m1Structure.status;
watch(m1Structure.check, value => {
  emit('m1-check-change', value);
  if (candleSeries) applyCandleData();
});
const { refreshSessions, refreshNewsMarkers } = usePriceChartSessionsAndNews();
// EMA-/RSI-/Divergenz-Series-Lifecycle + Zeichenlogik (siehe usePriceChartRsi.js, Phase 6b) —
// priceChartRsi.create(chart, candleSeries) wird in onMounted aufgerufen, priceChartRsi.dispose()
// in onUnmounted.
const priceChartRsi = usePriceChartRsi();
const priceChartStructure2 = usePriceChartStructure2();
// TSC-Zustandsberechnung (siehe usePriceChartCockpit.js, Phase 6c) — die TSC-Karte selbst liest
// das seit Chat 2026-08-28 (Umzug in eine eigene Dashboard.vue-Sidebar-Spalte) nicht mehr, cockpitState
// bleibt aber Quelle fürs Debug-Metadaten-Panel (cockpitMetadata unten) — deshalb weiterhin berechnet.
const { cockpitMetadata, refreshCockpit } = usePriceChartCockpit();
// Zeichnungen-Zeichnung (siehe usePriceChartDrawings.js, Phase 6d).
const { refresh: refreshDrawings, create: createDrawings, dispose: disposeDrawings, editingStatus:ideaEditingStatus } = usePriceChartDrawings({store:ideaStore,pointAt:ideaPointAt});
// Trade-Setup-Erkennung + M5-Polling (siehe usePriceChartTradeSetups.js, Phase 6f) —
// tradeSetupsMetadata direkt im Template gebunden (Debug-Metadaten-Panel), daher destructured.
// Ersetzt das bisherige DOPPELTE currentTradeSetups(let)+tradeSetupsMetadata(ref) hier im File.
const {
  tradeSetupsMetadata,
  getM5Candles: getTradeSetupM5Candles,
  getTrendAnalysisM5Candles,
  computeTradeSetups: computeTradeSetupsPure,
  fetchM5Candles: fetchTradeSetupM5Candles,
  status:lsReactionStatus,
  chain:lsReactionChain,
  dispose:disposeLsReaction,
} = usePriceChartLsReaction({onUpdate:()=>{
  if(!chart)return;
  renderTradeSetupsInternal();refreshCockpitInternal();applyCandleData();
}});
const lsReactionHoverDetails=ref('');
watch([()=>props.symbol,()=>props.replayUntil,tradeSetupsMetadata],()=>{lsReactionHoverDetails.value='';});
const selectedFrozenSetup=computed(()=>props.pinnedTradeSetups.find(s=>s.tradeSetupId===props.hoveredPinTradeSetupId)?.frozenSetup);
const interactiveTradeSetups=computed(()=>tradeSetupInteractionRows(tradeSetupsMetadata.value,selectedFrozenSetup.value));
const lsReactionDetails=computed(()=>selectedFrozenSetup.value
  ?`Eingefrorener Pin · ${tradeSetupSourceDetails(selectedFrozenSetup.value,props.symbol)}`:lsReactionHoverDetails.value);
// Ranges/1h-Struktur-Trend + Market-Structure-Zeichnung (siehe usePriceChartMarketStructure.js,
// Phase 6g) — marketStructureState/rangesMetadata/rangesMetadata2 direkt im Template/in anderen
// Composables' ctx gebunden, daher destructured.
const {
  marketStructureState,
  m5Trend,
  rangesMetadata,
  rangesMetadata2,
  getRangesH1Candles,
  getCurrentFibLevels,
  create: createMarketStructure,
  dispose: disposeMarketStructure,
  computeRangesPivotsAndMetadata,
  refreshRangesMarkers: refreshRangesMarkersPure,
  refreshMarketStructure: refreshMarketStructurePure,
  refreshM5Structure: refreshM5StructurePure,
  cancelCalculation: cancelMarketStructureCalculation,
  invalidateRendering: invalidateStructureRendering,
  fetchRangesCandles,
} = usePriceChartMarketStructure();
// Trade-Setup-Zeichnung (siehe usePriceChartTradeSetupDrawing.js, Phase 6h) — reine Zeichenfunktion,
// liest tradeSetupsMetadata (oben) als Parameter statt eigenen Zustand zu besitzen.
// tscSetupPrimitives (Task "Pin-Kontext: live erkannte Trade-Setup-Box pinnen können") — die
// OB-Box-Primitives der live gezeichneten TSC-Setups, für pinPrimitivesBag() unten gebraucht.
const {
  create: createTradeSetupDrawing,
  dispose: disposeTradeSetupDrawing,
  refresh: refreshTradeSetupDrawing,
  tradeSetupPrimitives: tscSetupPrimitives,
} = usePriceChartTradeSetupDrawing();
// Liquiditäts-Level-Zeichnung (siehe usePriceChartLiquidity.js, Phase 6i) — analog zu
// usePriceChartTradeSetupDrawing, aber mit eigenem Zustand (currentLiquidityLevels/
// liquidityMetadata/liquidityEarliestTime), da hier zusätzlich die Roh-Erkennung + der Klick-
// Hittest-Zustand dranhängen, nicht nur die reine Zeichnung.
const {
  liquidityMetadata,
  liquidityEarliestTime,
  liquidityPrimitives,
  chartObjectPinSources: liquidityPinSources,
  getCurrentLiquidityLevels,
  create: createLiquidity,
  dispose: disposeLiquidity,
  refresh: refreshLiquidity,
} = usePriceChartLiquidity();
// 1D-Struktur-Pivot-Kreise (Task "Market-Structure-Startpunkt: 1D-Periode-4-Pivots") — dünnste
// Variante des Composable-Musters (wie usePriceChartTradeSetupDrawing), da hier weder Roh-Erkennung
// noch Klick-Hittest-Zustand dranhängt, nur reines Zeichnen der bereits fertig gelieferten
// dbDailyPivots-Prop.
const { create: createDailyPivots, dispose: disposeDailyPivots, refresh: refreshDailyPivots } = usePriceChartDailyPivots();

const chartContainerRef = ref(null);
// Chart-Höhe (siehe Dashboard.vue: tradesPanelHeight, dieselbe Begründung) — useTabScopedRef statt
// useLocalStorageRef: pro Tab verstellbar, ein frischer Tab startet beim zuletzt benutzten Wert.
// Ein einziger Key (nicht pro Symbol) — Philip will EINE konsistente Höhe unabhängig vom Symbol-Tab.
const chartWrapperHeight = useTabScopedRef("chartWrapperHeight", 675);
// summarizeMarketStructureState kommt seit Chat 2026-07-27 aus marketStructureAnalysis.ts
// (das Debug-Metadaten-Panel braucht dieselbe Aufbereitung).
// marketStructureState kommt seit Phase 6g aus usePriceChartMarketStructure() (oben destructured).
const marketStructureTree = computed(() => summarizeMarketStructureState(marketStructureState.value));
// Trend-Kette fürs TSC (Chat 2026-08-29, Philip: "der Trend soll rein") — roh statt über
// marketStructureTree/summarizeMarketStructureState, weil pivotForDisplay dort pivotTime verwirft
// (für die Alters-Berechnung in computeTrendChain gebraucht). Bewusst UNABHÄNGIG von
// props.showTradeSetupCockpit (das steuert seit Chat 2026-08-28 nur noch die TSC-Range-Zeichnung
// auf dem Candlestick-Chart, nicht mehr die TSC-Karte selbst, siehe TradeSetupCockpit.vue) — anders
// als refreshCockpit/cockpitState, das bei showTradeSetupCockpit=false auf null springt.
const trendChain = computed(() => computeTrendChain(marketStructureState.value, props.replayUntil ?? Math.floor(Date.now() / 1000)));

// Copy-Button neben den Metadaten-Überschriften (siehe Chat 2026-07-19) — kopiert den jeweiligen
// Abschnitt als JSON, z.B. zum 1:1-Abgleich gegen die hand-hergeleiteten rangeStateN in
// gbp_h1_uptrend_LQ_sweep_long_setup.ts. copiedSection zeigt kurz "✓ kopiert" statt "Kopieren",
// bevor es sich nach COPIED_FEEDBACK_MS von selbst zurücksetzt.
const copiedSection = ref(null);
let copiedSectionTimer = null;
async function copyJson(section, value) {
  try {
    await navigator.clipboard.writeText(JSON.stringify(value, null, 2));
    copiedSection.value = section;
    clearTimeout(copiedSectionTimer);
    copiedSectionTimer = setTimeout(() => {
      copiedSection.value = null;
    }, COPIED_FEEDBACK_MS);
  } catch (err) {
    console.error("Kopieren fehlgeschlagen:", err);
  }
}

// Für den "kopieren + lokal speichern"-Button im Debug-Metadaten-Panel — Clipboard-Copy UND
// Datei-Save (unter der "chart"-Sektion, siehe debugMetadata.js: saveDebugMetadataSection) zusammen,
// mit dem "✓ kopiert"-Feedback am Button (siehe copyJson).
async function copyJsonAndSaveLocally(section, value) {
  await copyJson(section, value);
  await saveDebugMetadataSection("chart", value);
}

// Auto-Save, nur im Dev-Server (import.meta.env.DEV, deckt sich mit "nur lokal" ohne Hostname-
// Sniffing — der Endpoint existiert im Production-Build ohnehin nicht) — damit .debug/metadata.json
// immer aktuell ist, ohne dass Philip vor jedem Bug-Report erst den Button klicken muss. 30s ist
// großzügig genug, um den PC nicht unnötig zu belasten (JSON bauen + lokaler POST sind billig).
let debugAutosaveTimer = null;
onMounted(() => {
  if (!import.meta.env.DEV) return;
  saveDebugMetadataSection("chart", activeMetadataSnapshot.value);
  debugAutosaveTimer = setInterval(() => {
    saveDebugMetadataSection("chart", activeMetadataSnapshot.value);
  }, DEBUG_AUTOSAVE_INTERVAL_MS);
});
onUnmounted(() => clearInterval(debugAutosaveTimer));

// lightweight-charts ist inhärent imperativ (Canvas-API) — Chart/Series/Primitives und ihr
// Zustand bleiben deshalb bewusst reine Closure-Variablen statt reaktiver refs. Sie steuern
// nie ein Template, nur Chart-Methodenaufrufe.
let chart;
let candleSeries;
let resizeObserver;
let orderBlockPrimitives = [];
// liquidityPrimitives/currentLiquidityLevels leben seit Phase 6i in usePriceChartLiquidity.js
// (liquidityPrimitives als direkte Array-Referenz, getCurrentLiquidityLevels() für den
// Zielmodus-Klick-Hittest, siehe findClickedLiquidityLevel).
// currentFibLevels/rangesMarkerPrimitives/marketStructurePrimitives/rangesPivots/rangesH1Candles
// leben seit Phase 6g in usePriceChartMarketStructure.js (getCurrentFibLevels() für den
// Bestätigungs-Klick-Hittest, siehe findClickedFibLevel).
let tradePrimitives = [];
let pinContextMenuHandler = null; // Referenz für removeEventListener in onUnmounted, siehe dort
let pinCursorHandler = null; // dito
let tradeSetupLinkPrimitives = [];
let tradeTargetLinkPrimitives = [];
let tradeConfirmationLinkPrimitives = [];
let invalidationLinePrimitives = [];
// divergencePriceLinePrimitives (Preis-Bein der Divergenz-Konnektoren) lebt seit Phase 6b in
// priceChartRsi (usePriceChartRsi.js) — hier per priceChartRsi.divergencePriceLinePrimitives gelesen.
// tradeSetupPrimitives lebt seit Phase 6h in usePriceChartTradeSetupDrawing.js.
// annotationPrimitives/-PriceLines leben seit Phase 6d in usePriceChartDrawings.js.
let allCandles = [];
const doubleOrderBlocks=useDoubleOrderBlockChart(()=>({series:candleSeries,candles:clipReplay(allCandles),
  enabled:props.showDoubleOrderBlocks,snapshot:snapshotView.value,symbol:props.symbol,
  currentBar:props.currentBar,pinnedSnapshots:props.pinnedDoubleOrderBlocks,hoveredPin:props.hoveredDoubleOrderBlockPin,
  visibleRange:chart?.timeScale().getVisibleRange(),
  replayUntil:props.replayUntil,
  evaluatedAt:closedReplayEvaluationTime(props.replayUntil,Math.floor(Date.now()/1000),allCandles,props.currentBar)}));
const dobStatus=doubleOrderBlocks.status;
// Trade aus /dob-statistik (useDobChartRoute): Position + R-Skala, nur auf seinem Instrument.
const dobTradePrimitives=[];
// Einmal je Trade auf Entry→Exit rahmen, sobald die Kerzen des Ziel-Instruments/-TFs geladen sind (Sprung kommt vor dem Laden an).
let dobTradeFramed=null;
function renderDobTradeOverlay(){
  if(!candleSeries)return;
  const trade=props.dobTrade?.instrument===props.symbol?props.dobTrade:null;
  renderDobTrade(candleSeries,trade,dobTradePrimitives,clipReplay(allCandles),props.currentBar);
  if(trade&&dobTradeFramed!==trade.id&&candlesReady&&loadedCandleKey===`${props.symbol}:${props.currentBar}`){
    dobTradeFramed=trade.id;const frame=dobTradeFrame(trade);void jumpToTimeRange(frame.from,frame.to);
  }
}
const dobDetails=doubleOrderBlocks.details;
const dobPositions=usePriceChartDobPositions(()=>({series:candleSeries,candles:clipReplay(allCandles),currentBar:props.currentBar,symbol:props.symbol,
  enabled:!!props.dobPositions?.enabled&&props.showTradeSetups&&!snapshotView.value,run:props.dobPositions?.run,showBlocked:!!props.dobPositions?.showBlocked,withConfig:props.dobPositions?.withConfig!==false}));
const dobPositionsStatus=dobPositions.status;
onUnmounted(dobPositions.dispose);
let candlesReady = false;
let loadedCandleKey = null;
const m5ClockEnabled = () => props.currentBar === "5m" && props.replayUntil == null;
const { state: m5Clock, retry: retryM5Clock } = useM5CandleClock({
  isPaused: () => isGoldInstrument(props.symbol) && goldWeekendClosed(Date.now()),
  enabled: m5ClockEnabled,
  getLatestTime: () => allCandles.at(-1)?.time,
  reload: () => pollRecent(),
});
// tradeSetupM5Candles/trendAnalysisM5Candles/currentTradeSetups leben seit Phase 6f in
// usePriceChartTradeSetups.js (getM5Candles()/getTrendAnalysisM5Candles()/tradeSetupsMetadata-Ref).
// TSC-Fokus (Chat 2026-07-27: "TSC soll das anzeigen, was ich grad im Fokus hab") — überschreibt,
// solange gesetzt, computeCockpitState()'s Default ("das jüngste Live-Setup") mit genau EINEM
// bewusst ausgewählten Setup (Trade-Modus-Klick auf eine OB-Box, oder ein Trade aus der Liste mit
// verknüpftem trade_setups-Datensatz). null = normales Live-Verhalten. Siehe focusTradeSetup/
// clearTradeSetupFocus (defineExpose) und den watch auf props.tradeModeActive unten.
let focusedTradeSetup = null;
// Startpunkt einer laufenden Messung (erster Klick im Mess-Modus), bis der zweite Klick die
// Strecke abschließt — siehe measureClick() und den watch auf props.measureModeActive unten.
// measurePreview ist die Strecke zum aktuellen Mauszeiger, die bis dahin live mitgezeichnet wird.
let measureStartPoint = null;
let measurePreview = null;
// Out-of-Order-Guards für loadInitial/fetchRangesCandles/loadTradeSetupM5, siehe dort.
// loadInitialFetchSeq wird zusätzlich von pollRecent() als Bar-Mismatch-Guard gelesen (Bug-Report
// Philip 2026-07-19: "1h -> M5 -> wieder 1h, Chart zeigt nur noch M5-Kerzen") — jeder echte Neu-Load
// zählt hoch, ein noch laufender Fetch von VOR dem Wechsel erkennt daran, dass er überholt ist.
let loadInitialFetchSeq = 0;
let loadingOlder = false;
let reachedHistoryStart = false;
// Bug-Report Philip 2026-08-09: ein hängender Scroll-Back-Fetch (cTrader-Timeout) landet nur in der
// Konsole, der User sieht bloß leere Fläche links. showLoadOlderButton zeigt stattdessen einen
// expliziten Retry-Button, wenn die sichtbare Logical Range über den Datenanfang hinausragt UND
// wirklich noch mehr Historie zu holen wäre (siehe updateLoadOlderButtonVisibility).
const showLoadOlderButton = ref(false);
const loadOlderButtonBusy = ref(false);
// Bug-Report Philip 2026-08-23: weit auf 1H herauszoomen ließ die App einfrieren — das Archiv deckt
// nur GBPUSD/EURUSD ab 2026-01-01 ab, eine Kerze davor löst automatisch einen LIVE-cTrader-Fetch
// aus, und beim Herauszoomen feuert subscribeVisibleLogicalRangeChange wiederholt in kurzer Folge,
// was mehrere langsame Live-Fetches ungefragt aneinanderreiht. loadOlderCandlesNow versucht deshalb
// zuerst NUR das Archiv und zeigt bei einem Miss diesen Banner statt automatisch live nachzuladen.
// liveHistoryConfirmed bleibt an, bis Symbol/Timeframe wechselt (wie reachedHistoryStart).
const showLiveHistoryConfirm = ref(false);
const liveHistoryConfirmBusy = ref(false);
let liveHistoryConfirmed = false;
let pollTimer = null;
let tradeSetupM5PollTimer = null;
let rangesPollTimer = null;
// Für das RSI-Divergenz-Statistik-Panel (Chat 2026-08-11, vierte Runde) — { divergences (inkl.
// Outcome-Klassifikation), lookbackBars, lookforwardBars } oder null, wenn der Toggle aus ist
// bzw. gerade keine Divergenzen vorliegen. Befüllt in refreshRsiDivergenceInternal, analog zu
// rangesMetadata (usePriceChartMarketStructure.js, Phase 6g).
const rsiDivergenceStatsData = ref(null);
// Der erste H1-Fetch (fetchRangesCandles) ist ein frischer cTrader-Connect+Auth-Handshake statt
// eines simplen DB-Reads, kann spürbar dauern und lief bisher komplett unsichtbar. rangesMetadata
// bleibt null bis zum ersten erfolgreichen Fetch, danach nie wieder — genau das späte
// "leer -> gefüllt" ist der Moment, der ohne Feedback wie ein Hänger wirkt.
const rangesLoading = computed(() => !snapshotView.value && (props.showRanges || props.showRangesMetadata) && rangesMetadata.value === null);

// Fürs Debug-Metadaten-Sammel-Panel (buildActiveMetadataSnapshot unten) — dieselben Werte, die auch
// fürs Zeichnen berechnet werden, hier zusätzlich in Refs gespiegelt statt aus den Primitives
// zurückzulesen (die kennen nur Pixel-Koordinaten). poiZonesMetadata hat bewusst kein eigenes
// Toggle-Gate — POI-/OB-Zonen haben anders als Liquidität/Trade-Setups/Structure keinen eigenen
// An/Aus-Schalter, sie werden immer gezeichnet. liquidityEarliestTime/structureEarliestTime halten
// den frühesten ROHEN pivotTime nur für die Kerzen-Relevanz unten, tauchen nicht im JSON auf.
// tradeSetupsMetadata kommt seit Phase 6f direkt aus usePriceChartTradeSetups() (oben destructured).
// liquidityMetadata/liquidityEarliestTime kommen seit Phase 6i direkt aus usePriceChartLiquidity()
// (oben destructured).
const poiZonesMetadata = ref(null);
const structureEarliestTime = ref(null);

// Nur die Abschnitte der gerade angetoggelten Features — der kopierte JSON-Blob bleibt fokussiert
// auf das, was im Chart sichtbar ist, statt immer alles mitzuschleppen. orderBlocks bewusst
// ungated (siehe poiZonesMetadata oben). context (Symbol/TF/Replay) läuft IMMER mit, sonst lässt
// sich ein kopiertes OB nicht einordnen.
//
// candles: ab dem FRÜHESTEN Zeitpunkt, auf den irgendeine aktive Sektion verweist, bis zum
// aktuellen (bzw. Replay-)Kerzenende — ein Filter auf das ohnehin geladene allCandles-Fenster statt
// eines eigenen Fetches; liegt der Zeitpunkt vor der ältesten geladenen Kerze, fehlt der Anfang.
//
// Bewusst eine imperativ befüllte Ref statt eines computed() — allCandles ist KEIN reaktiver State,
// ein computed() würde also nie neu laufen, wenn sich NUR allCandles ändert. Deshalb explizit am
// Ende von refreshChart() sowie beim Öffnen des Panels aufgerufen.
const activeMetadataSnapshot = ref({ context: {}, orderBlocks: [] });
// Dünner Wrapper um buildActiveMetadataSnapshot (debugMetadata.js, Phase 6e) — übersetzt
// Props/lokale Refs in das ctx-Format der reinen Funktion dort.
function buildActiveMetadataSnapshotInternal() {
  return buildActiveMetadataSnapshot({
    showLiquidity: props.showLiquidity,
    showTradeSetups: props.showTradeSetups,
    showTradeSetupCockpit: props.showTradeSetupCockpit,
    showRanges: props.showRanges,
    context: {
      symbol: props.symbol,
      timeframe: props.currentBar,
      replay: props.replayUntil == null ? { active: false } : { active: true, until: props.replayUntil, untilAt: fmtDateTime(props.replayUntil) },
    },
    poiZonesMetadata: poiZonesMetadata.value,
    liquidityMetadata: liquidityMetadata.value,
    liquidityEarliestTime: liquidityEarliestTime.value,
    tradeSetupsMetadata: tradeSetupsMetadata.value,
    structureEarliestTime: structureEarliestTime.value,
    cockpitMetadata: cockpitMetadata.value,
    marketStructureTree: marketStructureTree.value,
    rangesFixedStartActive: props.rangesFixedStartActive,
    rangesFixedStartTime: props.rangesFixedStartTime,
    rangesPeriod: props.rangesPeriod,
    rangesLookbackHours: props.rangesLookbackHours,
    rangesMetadata: rangesMetadata.value,
    ranges2Period: props.ranges2Period,
    ranges2LookbackHours: props.ranges2LookbackHours,
    rangesMetadata2: rangesMetadata2.value,
    candles: clipReplay(allCandles),
    timeframe: props.currentBar,
    annotations: props.annotations,
  });
}
const hasActiveMetadata = computed(() =>
  hasActiveMetadataFor(activeMetadataSnapshot.value, {
    showLiquidity: props.showLiquidity,
    showTradeSetups: props.showTradeSetups,
    showTradeSetupCockpit: props.showTradeSetupCockpit,
    showRanges: props.showRanges,
  }),
);

// Replay-Modus: alle Fetches (loadInitial/pollRecent/loadRangesCandles/loadTradeSetupM5/-H1)
// laufen unverändert weiter — geclippt wird ausschließlich hier, an jeder Stelle, wo Kerzen
// tatsächlich gerendert oder für eine Erkennung (Pivots/OBs/EMA/Setups) genutzt werden. So bleibt
// z.B. der Lazy-Load-Cursor (allCandles[0].time) unangetastet, und ein Verschieben von
// replayUntil braucht keinen Refetch, nur ein erneutes refreshChart().
function clipReplay(rows) {
  return props.replayUntil == null ? rows : rows.filter((r) => r.time <= props.replayUntil);
}

// Gegenstück zu clipReplay für die FETCH-Seite: ein fester count/Lookback endet sonst immer bei der
// echten aktuellen Zeit, unabhängig von replayUntil — bei einem weit zurückliegenden Replay-Zeitpunkt
// deckt das geladene Fenster den gewünschten Bereich dann nicht ab. loadRangesCandles/
// loadTradeSetupM5/-H1 übergeben das an fetchInitialForexCandles, damit der Fetch selbst schon bis
// replayUntil zurückreicht. bar: siehe replayFetchToMs (Bug-Report Philip 2026-07-21: "letzte Kerze
// nur 22:00 statt 23:00" — cTrader liefert die Kerze GENAU an replayUntil sonst strukturell nie mit).
function replayToMs(bar) {
  return replayFetchToMs(props.replayUntil, bar);
}

function refreshTradeMarkersInternal() {
  const visible = props.showTradeSetups && props.showTrades && TRADE_MARKER_BARS.has(props.currentBar);
  const candles = clipReplay(allCandles);
  const trades = visible ? tradesVisibleForCandles(props.trades, candles) : [];
  renderTradeMarkers(candleSeries, trades, tradePrimitives, candles, props.showLiquidityDebug, props.hoveredTradeId, props.pinTradeIds);
}

// Zeigt die M5-OB, mit der ein geloggter Trade verknüpft ist. Label "#<trade_setup_id>" matcht 1:1
// die "Setup"-Spalte in TradesTable.vue, damit sich Tabellenzeile und Chart-Box eindeutig zuordnen
// lassen. Bug-Report Philip 2026-07-28: "übergeordneter Trades-Toggle soll Trades auch ausblenden
// (TSC ist einzige Ausnahme)" — gekoppelt an BEIDE Toggles (showTradeSetups = der übergeordnete,
// showTrades = das Untermenü) statt nur an showTrades allein, wie ursprünglich am 07-27 gebaut.
// Das gilt aber NUR für die trade-verknüpften Boxen: der Pin-Loop unten hängt an keinem Toggle,
// siehe dort.
function refreshTradeSetupLinksInternal() {
  for (const p of tradeSetupLinkPrimitives) candleSeries.detachPrimitive(p);
  tradeSetupLinkPrimitives.length = 0;
  const candles = clipReplay(allCandles);
  const drawnTradeSetupIds = new Set();
  const linkedTrades = tradesVisible(props.showTradeSetups, props.showTrades) ? tradesVisibleForCandles(props.trades, candles) : [];
  for (const t of linkedTrades) {
    if (t.tradeSetupId == null || t.tradeSetupObStartTime == null || t.tradeSetupObTop == null || t.tradeSetupObBottom == null) continue;
    drawnTradeSetupIds.add(t.tradeSetupId);
    const top = t.tradeSetupObTop;
    const bottom = t.tradeSetupObBottom;
    const key = t.direction === "short" ? "tradeSetupShort" : "tradeSetupLong";
    // Pin-Kontext, dritte Art (Bug-Report Philip: Box "OB 1.15229#22" war bisher nie klickbar, weil
    // sie über einen eigenen Rendering-Pfad läuft statt über collectObsZones/orderBlockPrimitives).
    // tradeSetupId ist bereits die echte trade_setups.id — direction/instrument mitgegeben, damit
    // findNearbyPinCandidates ohne Zusatz-Fetch ein Label bauen kann.
    const inPinContext = props.pinTradeSetupIds?.has(t.tradeSetupId) ?? false;
    const isSelectedPin = props.hoveredPinTradeSetupId != null && props.hoveredPinTradeSetupId === t.tradeSetupId;
    const primitive = new OrderBlockPrimitive(
      // touched: true ist hier KEIN echter Touch-Status, sondern erzwingt (siehe orderBlocks.js:
      // ZonePaneView.update, Regression aus 7c2ea77), dass die feste, rein optische Box-Breite
      // (TRADE_SETUP_OB_WIDTH_SEC) tatsächlich respektiert wird, statt wie bei den Target-/
      // Bestätigungs-Boxen mangels touched-Flag bis zur letzten Kerze zu laufen — dieselbe
      // Regression, hier aber ohne echten Touch-Zustand zu tracken (der Box-Breite ist von Natur
      // aus fix, nicht "bis zum Touch").
      { top, bottom, startTime: t.tradeSetupObStartTime, endTime: t.tradeSetupObStartTime + TRADE_SETUP_OB_WIDTH_SEC, touched: true, tradeSetupId: t.tradeSetupId, direction: t.direction, instrument: t.instrument },
      {
        fillColor: cssColorScaled(key, TRADE_SETUP_OB_FILL_RATIO),
        borderColor: cssColorScaled(key, TRADE_SETUP_OB_BORDER_RATIO),
        borderWidth: lineWidth(key),
        textColor: "rgba(255, 255, 255, 0.9)",
        label: `#${t.tradeSetupId}`,
        inPinContext,
        pinColor: cssColor("pin"),
        isSelectedPin,
        hoverColor: cssColor("tradeHover"),
      },
      candles,
    );
    candleSeries.attachPrimitive(primitive);
    tradeSetupLinkPrimitives.push(primitive);
  }

  // Gepinnte Trade-Setups OHNE verknüpften (gerade sichtbaren) Trade (Task "Pin-Kontext: gepinnte
  // Objekte direkt rendern", Punkt 6) — diese Funktion loopte bisher NUR über
  // tradesVisibleForCandles, ein trade_setup-Pin ohne Trade (z.B. ein von Lana interessant
  // gefundenes, noch nicht ausgeführtes Setup) hatte dadurch gar keinen Rendering-Pfad.
  // drawnTradeSetupIds dedupliziert gegen die oben schon gezeichneten Setups, damit ein Setup, das
  // ZUSÄTZLICH gepinnt ist, keine doppelte Box bekommt.
  //
  // Bewusst NICHT an tradesVisible() gekoppelt (Bug-Report Philip 2026-09-23: gepinntes Short-Setup
  // wurde beim Hovern erst hervorgehoben, wenn zusätzlich "Trades > Trade-Journal" an war): die live
  // erkannte Setup-Box (usePriceChartTradeSetupDrawing.js) kennt Pins gar nicht, das Highlight
  // kommt allein von hier. Ein Pin ist eine explizite "zeig mir das"-Anweisung und damit
  // toggle-unabhängig — dieselbe Regel wie bei pinnedLiquidityLevels (pinnedOnly-Pfad in
  // usePriceChartLiquidity.js) und pinnedObZones (mergePinnedZones).
  for (const setup of props.pinnedTradeSetups) {
    if (drawnTradeSetupIds.has(setup.tradeSetupId) || setup.instrument !== props.symbol) continue;
    const key = setup.direction === "short" ? "tradeSetupShort" : "tradeSetupLong";
    const isSelectedPin = props.hoveredPinTradeSetupId != null && props.hoveredPinTradeSetupId === setup.tradeSetupId;
    const primitive = new OrderBlockPrimitive(
      {
        top: setup.top,
        bottom: setup.bottom,
        startTime: setup.startTime,
        endTime: setup.startTime + TRADE_SETUP_OB_WIDTH_SEC,
        touched: true, // siehe Kommentar bei der ersten OrderBlockPrimitive-Stelle oben
        tradeSetupId: setup.tradeSetupId,
        direction: setup.direction,
        instrument: setup.instrument,
      },
      {
        fillColor: cssColorScaled(key, TRADE_SETUP_OB_FILL_RATIO),
        borderColor: cssColorScaled(key, TRADE_SETUP_OB_BORDER_RATIO),
        borderWidth: lineWidth(key),
        textColor: "rgba(255, 255, 255, 0.9)",
        label: `#${setup.tradeSetupId}`,
        inPinContext: true,
        pinColor: cssColor("pin"),
        isSelectedPin,
        hoverColor: cssColor("tradeHover"),
      },
      candles,
    );
    candleSeries.attachPrimitive(primitive);
    tradeSetupLinkPrimitives.push(primitive);
  }
}

// Zeichnet die Pivot-/OB-Targets eines Trades als Linie — Wiederverwendung LiquidityLinePrimitive
// für beide Target-Arten (auch OB, siehe findClickedOBZone: nur die nähere Kante wird übernommen).
// Bewusst UNABHÄNGIG von showLiquidity/showObsM5/-1h/-4h, aber wie refreshTradeSetupLinksInternal
// an showTradeSetups+showTrades gekoppelt.
//
// target.touchedTime wird NUR einmalig beim Hinzufügen des Targets gesetzt, nie mehr aktualisiert.
// Bug-Report Philip 2026-07-30 (OB 1.13737 #12): ein Target ohne touched_time zeichnete die Linie
// deshalb dauerhaft "bis jetzt" weiter, obwohl längst eine Kerze durchgelaufen war — deshalb hier
// zusätzlich selbst in den geladenen Kerzen nachschauen statt dem gespeicherten Stand blind zu
// vertrauen (self-healt automatisch bei jedem Render).

// obBoxTouchState/firstCandleTouch/firstCandleTouchRange brauchen den "gerade live erkannten
// Zonen"-Kontext (M5-Kerzen, dbObZones, Symbol/Replay, aktueller Preis) — dieselben Werte, die
// collectObsZones() für refreshPoiZonesInternal baut (siehe priceChartObZones.js), hier zusätzlich
// gebündelt für refreshTradeTargetLinksInternal/-TradeConfirmationLinksInternal.
function obZoneCtx() {
  return {
    m1Candles: props.currentBar==='1m' ? markIgnored(clipReplay(allCandles),props.symbol).filter(c=>c.time+60<=closedReplayEvaluationTime(props.replayUntil,Math.floor(Date.now()/1000),allCandles,'1m')) : [],
    // Markiert, damit die M5-OB-Erkennung in priceChartObZones.js die Spread-Hour-Fenster
    // ueberspringt (siehe markIgnoredCandles) — die Markierung sitzt hier statt dort, weil
    // priceChartObZones.js von Tests ohne Browser-Umgebung importiert wird.
    m5Candles: markIgnored(clipReplay(getTradeSetupM5Candles()), props.symbol),
    dbObZones: isGoldInstrument(props.symbol) ? goldNativeObZones.value : props.dbObZones,
    symbol: props.symbol,
    replayUntil: props.replayUntil,
    price: currentPriceEstimate(clipReplay(allCandles)),
  };
}

// TSC-Dealing-Range (Chat 2026-08-26) mit in dieselbe "trade-artige" Iteration wie props.trades —
// Philip: "wieso geht das im trade-edit-modal, aber beim TSC nicht?" — der einzige Grund war,
// dass tscRange nicht Teil von props.trades ist (fetchTrades() braucht zwingend eine
// trade_positions-Zeile, die eine frische TSC-Range noch nicht hat). Kein Natural-Key-Umweg über
// den Pin-Mechanismus nötig: rangeLow/rangeHigh/price/sourceTime/touchedTime stehen schon direkt
// auf jeder Zeile (trades.js: fetchDealingRangeCockpit), also läuft die TSC hier einfach als
// zusätzlicher "Trade" mit, ungefiltert von tradesVisibleForCandles (keine entryTime vorhanden,
// eine laufende Analyse soll ohnehin immer sichtbar sein, nicht nur bis zur letzten Kerze).
//
// Trades und TSC bewusst UNABHÄNGIG voneinander gated (Bug-Report Philip 2026-08-27: OB-/Sweep-
// Bestätigungen blieben unsichtbar, weil "Trades" ausgeschaltet war — Philip: "Trades > Trades
// hab ich deaktiviert, weil das ja die Zeichnungen von der Trade-Liste sind"; Folge-Korrektur:
// "toggle für die TSC Visualisierungen sollte Trades > TSC sein") — showTradeSetupCockpit ist
// exakt dieser Menüpunkt (Dashboard.vue: "Trades"-Dropdown, Button "TSC").
function tradeLikeEntriesForCandles(candles) {
  const trades = tradesVisible(props.showTradeSetups, props.showTrades) ? tradesVisibleForCandles(props.trades, candles) : [];
  const tsc = props.showTradeSetupCockpit && props.tscRange ? [props.tscRange] : [];
  return [...trades, ...tsc];
}

// Welches Journal-Item hinter einem Bestätigungs-/Target-Primitive steht — für den Hover-Halo
// ohne Neuaufbau (siehe chartSelectionHalo.js). WeakMap, damit detachte Primitives nichts festhalten.
const haloItemOf = new WeakMap();
const isTradeTargetSelected = (target) => props.hoveredTradeTargetId != null && props.hoveredTradeTargetId === target.id;
// Die Invalidierung hat keine trade_evidence-Id — für sie entscheidet die Range-Id, damit ein Hover
// über ihre TSC-/Modal-Zeile dasselbe tut wie bei einer Bestätigung.
const isTradeConfirmationSelected = (confirmation) =>
  confirmation.category === "invalidation"
    ? props.hoveredInvalidationRangeId != null && props.hoveredInvalidationRangeId === confirmation.dealingRangeId
    : props.hoveredPinTradeConfirmationId != null && props.hoveredPinTradeConfirmationId === confirmation.id;
function trackHalo(list, primitive, item) {
  haloItemOf.set(primitive, item);
  list.push(primitive);
}

function refreshTradeTargetLinksInternal() {
  // tscRange (siehe tradeLikeEntriesForCandles) kann per watch feuern, bevor candleSeries im
  // onMounted-Chart-Setup steht (Bug-Report Philip 2026-08-27, Crash "Cannot read properties of
  // null (reading 'detachPrimitive')") — derselbe Guard wie an anderen Stellen im File (z.B.
  // findClickedOBZone). loadInitial() ruft diese Funktion nach dem ersten Kerzen-Laden ohnehin
  // erneut auf, ein früher Abbruch hier verliert also nichts.
  if (!candleSeries) return;
  for (const p of tradeTargetLinkPrimitives) candleSeries.detachPrimitive(p);
  tradeTargetLinkPrimitives.length = 0;
  const candles = clipReplay(allCandles);
  if (candles.length === 0) return;
  const nowSec = props.replayUntil ?? Math.floor(Date.now() / 1000);
  const precision = pricePrecisionForInstrument(props.symbol);
  for (const t of tradeLikeEntriesForCandles(candles)) {
    for (const target of t.targets ?? []) {
      if (target.sourceTime == null) continue;
      const label = `${CATEGORY_ICON.target} ${roleItemHead(target, targetKindLabel(target.kind), fmtPrice(target.price, precision))} #${target.id}`;
      // Auswahl-Halo (Chat 2026-08-30, Feature-Wunsch Philip, analog zu
      // refreshTradeConfirmationLinksInternal) — EINMAL pro Target berechnet, für beide
      // Zeichenpfade unten (OB-Box/generische Linie) wiederverwendet. Kein Pin-Panel-Ursprung wie
      // bei Confirmations (Pin kennt keinen "trade_target"-kind), nur TSC-/Modal-Zeilen-Hover.
      const isSelectedPin = isTradeTargetSelected(target);
      // OB-Ziele als echte Box statt nur einer Linie an der näheren Kante (Bug-Report Philip
      // 2026-07-31: "es zeichnet sich weder Linie noch Box, nur das Label"). Alt-OB-Targets ohne
      // rangeLow/rangeHigh (vor Migration 20260731170000) fallen zurück auf die bisherige Linie.
      //
      // Box-Ende: siehe obBoxTouchState (priceChartObZones.js) für die Priorität touchedTime ->
      // liveObZoneState -> Selbstheilung -> "letzte geladene Kerze" (Bug-Report 2026-07-31/08-07).
      if (target.kind === "ob" && target.rangeLow != null && target.rangeHigh != null) {
        const { touched, endTime } = obBoxTouchState(target, candles, obZoneCtx());
        const primitive = new OrderBlockPrimitive(
          { top: target.rangeHigh, bottom: target.rangeLow, startTime: target.sourceTime, endTime, touched },
          {
            fillColor: cssColorScaled("tradeTarget", TRADE_SETUP_OB_FILL_RATIO),
            borderColor: cssColorScaled("tradeTarget", TRADE_SETUP_OB_BORDER_RATIO),
            borderWidth: lineWidth("tradeTarget"),
            textColor: "rgba(255, 255, 255, 0.9)",
            label,
            isSelectedPin,
            hoverColor: cssColor("tradeHover"),
          },
          candles,
        );
        candleSeries.attachPrimitive(primitive);
        trackHalo(tradeTargetLinkPrimitives, primitive, target);
        continue;
      }
      // Ein Pivot-Target mit liquidity_level_id (Task "1H-Struktur-Pivots auf kanonische
      // liquidity_levels-ID konsolidieren", 2026-08-24/25) wird NICHT mehr hier eigenständig
      // gezeichnet — dasselbe Level läuft bereits über renderLiquidityLevels (Dashboard.vue:
      // pinnedLiquidityLevels/pinLiquidityLevelKeys hängen es dort mit Pin-Halo ein), Philip:
      // "soll einfach das LQ-Chartobjekt selbst sein, nur gehighlighted" statt einer eigenen,
      // abweichenden Linie. Alt-Targets ohne liquidity_level_id (vor der Migration) fallen
      // weiterhin auf die bisherige Linie zurück.
      if (target.kind === "pivot" && target.liquidityLevel) continue;
      const touchedTime = target.touchedTime ?? firstCandleTouch(candles, target.sourceTime, target.price);
      const endTime = touchedTime ?? candles[candles.length - 1].time;
      const tier = classifyAge(businessSecondsBetween(target.sourceTime, touchedTime ?? nowSec));
      const primitive = new LiquidityLinePrimitive(
        { price: target.price, pivotTime: target.sourceTime, endTime },
        {
          color: cssColor("tradeTarget"),
          lineWidth: lineWidth("tradeTarget") * TARGET_TIER_WIDTH_RATIO[tier],
          // "🎯 Pivot #12"/"🎯 OB #12" — matcht 1:1 die Zeile in TradesTable/TradeEditModal (siehe
          // tradeTargets.ts: kindLabel), wie schon beim Setup-"#<id>"-Muster.
          label,
          // Bug-Report Philip 2026-07-28: bei Short-Trades soll das Label UNTER statt über der
          // Linie stehen (Long bleibt wie bisher) — analog zur Short/Long-Positionierung bei den
          // Trade-Setup-LS-/Fraktal-Linien weiter oben (renderTradeSetupsInternal).
          labelSide: t.direction === "short" ? "end-below" : "end-above",
          isSelectedPin,
          hoverColor: cssColor("tradeHover"),
        },
        candles,
      );
      candleSeries.attachPrimitive(primitive);
      trackHalo(tradeTargetLinkPrimitives, primitive, target);
    }
  }
}

// Zeichnet die Sweep-/OB-Bestätigungen eines Trades als Linie — strukturell identisch zu
// refreshTradeTargetLinksInternal, eigene Farbe (tradeConfirmation) + Label-Präfix, damit sich
// Bestätigung (bereits passiert) und Target (Erwartung) auf einen Blick unterscheiden lassen.
//
// Bewusste Lücke: loopt nur über tradesVisibleForCandles — ein trade_confirmation-Pin dessen Trade
// gerade nicht sichtbar ist, hat dadurch keinen Rendering-Pfad. Anders als bei trade_setup nicht
// gefixt: pinContext.js' trade_evidence-Embed bringt kein instrument mit, ein Direkt-Render
// bräuchte erst eine Embed-Erweiterung — rechtfertigt den Aufwand (noch) nicht (seltener Fall).
function refreshTradeConfirmationLinksInternal() {
  // Siehe refreshTradeTargetLinksInternal: gleicher candleSeries-Guard, gleicher Grund.
  if (!candleSeries) return;
  for (const p of tradeConfirmationLinkPrimitives) candleSeries.detachPrimitive(p);
  tradeConfirmationLinkPrimitives.length = 0;
  const candles = clipReplay(allCandles);
  if (candles.length === 0) return;
  const nowSec = props.replayUntil ?? Math.floor(Date.now() / 1000);
  const precision = pricePrecisionForInstrument(props.symbol);
  for (const t of tradeLikeEntriesForCandles(candles)) {
    // Die Invalidierung läuft durch denselben Zeichenpfad wie eine Bestätigung (Philip 22.09.2026:
    // "so wie bei den anderen Feldern ... dass das Chart-Objekt übernommen wird") — trades.js:
    // toInvalidationItem liefert sie in exakt derselben Item-Form, sie unterscheidet sich hier nur
    // über category in Icon/Farbe. Kein Item, solange nur eine Zahl ohne Chart-Objekt gesetzt ist.
    const rangeItems = [...(t.confirmations ?? []), ...(t.invalidationItem ? [t.invalidationItem] : [])];
    for (const confirmation of rangeItems) {
      if (confirmation.sourceTime == null) continue;
      // Eigenes Präfix/eigene Farbe je Kategorie (CATEGORY_ICON/CATEGORY_COLOR_KEY in
      // priceChartConstants.js), damit im Chart auf einen Blick erkennbar ist, was das GO gab, was
      // nur zusätzliche Sicherheit ist, was dagegen spricht und wo die Idee stirbt — siehe
      // trade-from-poi.md#confirmation-confluence-und-anti-confluence--wie-eine-dealing-range-go-bekommt.
      const isAntiConfluence = confirmation.category === "anti_confluence";
      const icon = CATEGORY_ICON[confirmation.category] ?? CATEGORY_ICON.confirmation;
      // bonus (nur kind='pivot', z.B. "Asia-Mid") — Bug-Report Philip 2026-08-29: ging bisher
      // komplett verloren, das Chart-Label zeigte nur generisch "Sweep ...". Gleiches Muster wie
      // tradeEvidence.ts: formatEvidenceLabel.
      const bonusHint = confirmation.bonus ? ` ${confirmation.bonus}` : "";
      // Die Invalidierung hat keine trade_evidence-Id (sie steht auf der dealing_ranges-Zeile) —
      // ohne den Guard stünde "#undefined" am Chart-Objekt.
      const idHint = confirmation.id != null ? ` #${confirmation.id}` : "";
      const kindPriceId = `${roleItemHead(confirmation, evidenceKindLabel(confirmation) + bonusHint, fmtPrice(confirmation.price, precision))}${idHint}`;
      // Anti-Confluence zeichnet das Icon getrennt und größer statt es wie bei Confirmation/
      // Confluence einfach vor den Text zu schreiben (Philip, Chat 2026-08-28: erst "Label 2x
      // größer" gewünscht, dann korrigiert auf "nur der Totenkopf 1,5x größer, Rest der Schrift
      // normal" — siehe chartIconLabel.js für die Umsetzung, da fillText nur eine Schriftgröße pro
      // Aufruf kann).
      const label = (isAntiConfluence ? kindPriceId : `${icon} ${kindPriceId}`) + historicalEvidenceHint(confirmation);
      const iconOptions = isAntiConfluence ? { icon: "💀", iconScale: 1.5 } : {};
      // Anti-Confluences bekommen die eigene, alarmierende Rot-Farbe (chartColors.js: antiConfluence)
      // statt der gemeinsamen Confirmation/Confluence-Farbe — Philip: "ich brauch eher ne andere
      // Farbe, ne alarmierende Farbe".
      const colorKey = CATEGORY_COLOR_KEY[confirmation.category] ?? CATEGORY_COLOR_KEY.confirmation;
      // Auswahl-Halo (Chat 2026-08-30, Feature-Wunsch Philip: TSC-/TradeEditModal-Zeilen-Hover
      // highlightet das Chart-Objekt) — EINMAL pro Bestätigung berechnet, für alle drei
      // Zeichenpfade unten (Divergenz-Konnektor/OB-Box/generische Linie) wiederverwendet, statt wie
      // vorher nur im OB-Zweig. Quelle ist props.hoveredPinTradeConfirmationId, das seit demselben
      // Task NEBEN dem bisherigen PinPanel-Hover auch TSC-/Modal-Zeilen-Hover einschließt (siehe
      // Dashboard.vue).
      // Der Pivot-Fall braucht keinen eigenen Halo (er highlightet über das native LQ-Level, siehe
      // Dashboard.vue: hoveredPinLiquidityLevelKey).
      const isSelectedPin = isTradeConfirmationSelected(confirmation);
      // RSI-Divergenz-Bestätigungen als echter Zwei-Bein-Konnektor (dieselbe DivergenceLinePrimitive
      // wie die live erkannten Divergenzen, siehe refreshRsiDivergenceInternal) statt nur einer
      // horizontalen Linie — sourceTime/touchedTime tragen bereits fromTime/toTime (siehe
      // findClickedDivergence), price/fromPrice die beiden Preis-Enden. Nur an candleSeries, kein
      // eigenes RSI-Bein hier (die Bestätigungs-Box soll auch ohne offene RSI-Pane sichtbar sein).
      if (confirmation.kind === "rsi_divergence" && confirmation.fromPrice != null) {
        const primitive = new DivergenceLinePrimitive(
          { time: confirmation.sourceTime, price: confirmation.fromPrice },
          { time: confirmation.touchedTime, price: confirmation.price },
          { color: cssColor(colorKey), lineWidth: lineWidth(colorKey), label, ...iconOptions, isSelectedPin, hoverColor: cssColor("tradeHover") },
          candles,
        );
        candleSeries.attachPrimitive(primitive);
        trackHalo(tradeConfirmationLinkPrimitives, primitive, confirmation);
        continue;
      }
      // OB-Bestätigungen als echte Box statt nur einer Linie (siehe refreshTradeTargetLinksInternal
      // — dieselbe Begründung, dieselbe touchedTime-vor-liveObZoneState-Priorität).
      if (confirmation.kind === "ob" && !isOrderBlockEdgeSweep(confirmation) && confirmation.rangeLow != null && confirmation.rangeHigh != null) {
        const { touched, endTime } = obBoxTouchState(confirmation, candles, obZoneCtx());
        // Pin-Kontext, vierte Art (Chat 2026-08-01, vierte Runde — Bug-Report Philip: DIESE
        // Box, "✔ OB 1,15229 #22", wurde mit der Trade-Setup-Link-Box verwechselt, war bisher
        // komplett unverdrahtet). confirmationId ist bereits die echte trade_evidence.id.
        const inPinContext = props.pinTradeConfirmationIds?.has(confirmation.id) ?? false;
        const primitive = new OrderBlockPrimitive(
          { top: confirmation.rangeHigh, bottom: confirmation.rangeLow, startTime: confirmation.sourceTime, endTime, touched, confirmationId: confirmation.id, instrument: t.instrument },
          {
            fillColor: cssColorScaled(colorKey, TRADE_SETUP_OB_FILL_RATIO),
            borderColor: cssColorScaled(colorKey, TRADE_SETUP_OB_BORDER_RATIO),
            borderWidth: lineWidth(colorKey),
            textColor: "rgba(255, 255, 255, 0.9)",
            label,
            ...iconOptions,
            inPinContext,
            pinColor: cssColor("pin"),
            isSelectedPin,
            hoverColor: cssColor("tradeHover"),
          },
          candles,
        );
        candleSeries.attachPrimitive(primitive);
        trackHalo(tradeConfirmationLinkPrimitives, primitive, confirmation);
        continue;
      }
      // Self-Heal wie bei Pivot-Targets (firstCandleTouch) — eine Bestätigung ohne touchedTime (z.B.
      // ein Fib, das per findClickedFibLevel IMMER touchedTime:null liefert) zog sich sonst dauerhaft
      // bis "jetzt" (Bug-Report Philip 2026-07-31). Eine Pivot-Bestätigung mit liquidity_level_id
      // läuft analog zu refreshTradeTargetLinksInternal über die native renderLiquidityLevels+
      // Pin-Halo-Anzeige, nicht mehr über eine eigene Linie hier.
      if (confirmation.kind === "pivot" && confirmation.liquidityLevel) continue;
      const touchedTime = confirmation.touchedTime ?? firstCandleTouch(candles, confirmation.sourceTime, confirmation.price);
      const endTime = touchedTime ?? candles[candles.length - 1].time;
      const tier = classifyAge(businessSecondsBetween(confirmation.sourceTime, touchedTime ?? nowSec));
      const primitive = new LiquidityLinePrimitive(
        { price: confirmation.price, pivotTime: confirmation.sourceTime, endTime },
        {
          color: cssColor(colorKey),
          lineWidth: lineWidth(colorKey) * TARGET_TIER_WIDTH_RATIO[tier],
          label,
          ...iconOptions,
          labelSide: t.direction === "short" ? "end-below" : "end-above",
          isSelectedPin,
          hoverColor: cssColor("tradeHover"),
        },
        candles,
      );
      candleSeries.attachPrimitive(primitive);
      trackHalo(tradeConfirmationLinkPrimitives, primitive, confirmation);
    }
  }
}

// Invalidierungs-Linie einer dealing_range — eine Linie vom ersten Entry bis zum letzten Exit ALLER
// trade_positions darunter. Bewusst NUR der Preis, keine eigene Touch-Logik: "ob die Idee gestorben
// ist" lässt sich direkt live gegen die Kerzen prüfen. Eine Zeile pro dealing_range (nicht pro
// Ausführung) — mehrere Positionen darunter teilen sich denselben invalidation-Wert.
function refreshInvalidationLinesInternal() {
  for (const p of invalidationLinePrimitives) candleSeries.detachPrimitive(p);
  invalidationLinePrimitives.length = 0;
  if (!tradesVisible(props.showTradeSetups, props.showTrades)) return;
  const candles = clipReplay(allCandles);
  if (candles.length === 0) return;
  const nowSec = props.replayUntil ?? Math.floor(Date.now() / 1000);
  const precision = pricePrecisionForInstrument(props.symbol);

  const byRange = new Map();
  for (const t of tradesVisibleForCandles(props.trades, candles)) {
    // entryPrice == null heißt "nie tatsächlich gefüllt" (ein Trade, der nicht abgeholt wurde) — ohne
    // echten Entry gibt es auch keinen "ersten Entry", ab dem die Linie laut Konzept oben
    // beginnen soll. Ohne diesen Filter zählte so ein Trade trotzdem als "still open" (kein
    // exitTime) und ließ die Linie bis zur letzten geladenen Kerze wachsen — Bug-Report Philip
    // 2026-08-19: DR#40 (nie gefüllte Backtest-Idee vom 03.06., siehe Journal) zeichnete die
    // Invalidierung quer über Monate an live geladenen Kerzen "bis ins Unendliche".
    if (t.invalidation == null || t.entryPrice == null) continue;
    const exitOrNow = t.exitTime ?? nowSec;
    const group = byRange.get(t.dealingRangeId);
    if (!group) {
      byRange.set(t.dealingRangeId, {
        invalidation: t.invalidation,
        direction: t.direction,
        startTime: t.entryTime,
        endTime: exitOrNow,
        stillOpen: t.exitTime == null,
        hasInvalidationObject: t.invalidationItem != null,
      });
    } else {
      group.startTime = Math.min(group.startTime, t.entryTime);
      group.endTime = Math.max(group.endTime, exitOrNow);
      if (t.exitTime == null) group.stillOpen = true;
      if (t.invalidationItem != null) group.hasInvalidationObject = true;
    }
  }

  for (const group of byRange.values()) {
    // Noch offene Ausführung dabei -> bis zur zuletzt geladenen Kerze wachsend zeichnen, wie eine
    // noch nicht getouchte Target-/Bestätigungs-Linie (statt beim letzten BEKANNTEN Exit einzufrieren).
    const endTime = group.stillOpen ? candles[candles.length - 1].time : group.endTime;
    const primitive = new LiquidityLinePrimitive(
      { price: group.invalidation, pivotTime: group.startTime, endTime },
      {
        color: cssColor("tradeInvalidation"),
        lineWidth: lineWidth("tradeInvalidation"),
        // Das verknüpfte Chart-Objekt trägt bereits 🚫; nur reine Preis-Invalidierungen brauchen es hier.
        label: `${group.hasInvalidationObject ? "" : `${CATEGORY_ICON.invalidation} `}Invalidierung ${fmtPrice(group.invalidation, precision)}`,
        labelSide: group.direction === "short" ? "end-below" : "end-above",
      },
      candles,
    );
    candleSeries.attachPrimitive(primitive);
    invalidationLinePrimitives.push(primitive);
  }
}

// Dünner Wrapper um usePriceChartDrawings' refresh() — baut die Argumente aus Props/
// allCandles zusammen (siehe usePriceChartDrawings.js für die eigentliche Zeichenlogik).
function refreshDrawingsInternal() {
  targetDrawing.refresh({symbol:props.symbol,candles:clipReplay(allCandles),currentBar:props.currentBar});
  refreshDrawings({
    // Die laufende Messung hängt nur zum Zeichnen mit dran (Philip 2026-09-23: "momentan ist es
    // unmöglich genau 6 Pips zu zeichnen, ich sehe die Pip-Anzahl erst nach dem zweiten Klick") —
    // dieselbe Darstellung wie die fertige Messung, nur noch nicht gespeichert.
    annotations: [...props.annotations,...(measurePreview?[measurePreview]:[]),...(ideaDrawing.draft.value?[ideaDrawing.draft.value]:[])],
    annotationsDate: props.annotationsDate,
    currentBar: props.currentBar,
    candles: clipReplay(allCandles),
  });
}

// ZonePaneView.update() (orderBlocks.js) ruft snapToBarTime(candles, z.startTime) auf — findet sich
// dort keine Kerze bei/vor z.startTime, wird auf die älteste geladene Kerze geklemmt, die Box
// startet also links am Kerzenrand statt am echten Ursprung. Bewusst kein Auto-Nachladen mehr dafür
// (2026-08-23 umgekehrt, nach demselben Problem bei Liquidity-Leveln — mehrere sequenzielle
// Nachlade-Requests widersprechen dem 4D-Prinzip): die Box korrigiert sich von selbst, sobald aus
// einem anderen Grund (normales Zurückscrollen) genug Kerzen geladen sind.
const { candles: goldNativeCandles, error: goldHistoryError, load: reloadGoldHistory } = useGoldChartHistory(() => props.symbol, refreshPoiZonesInternal);
const goldNativeObZones = computed(() => WATCHED_OB_TIMEFRAMES.flatMap(tf =>
  goldNativeZones(markHtfObCandles(goldNativeCandles.value[tf], props.symbol), tf, props.replayUntil)));

function refreshPoiZonesInternal() {
  const candles = clipReplay(allCandles);
  const zones = collectObsZones({
    showObs4h: props.showObs4h,
    showObs1h: props.showObs1h,
    showObs15m: props.showObs15m,
    showObsM1: props.showObsM1,
    showObsM5: props.showObsM5,
    ...obZoneCtx(),
  });
  const visibleZones = mergePinnedZones(filterHistorical(zones, props.showHistoricalObs), props.pinnedObZones, candles, obZoneCtx());
  // Target-/Anti-Confluence-Picker-Hover (siehe openTargetPicker/openAntiConfluencePicker weiter
  // unten) laufen über denselben Pin-Halo-Highlight-Mechanismus wie eine gehoverte gepinnte OB-Zone.
  renderPersistedZones(
    candleSeries,
    setup2.selected.value ? [] : visibleZones,
    orderBlockPrimitives,
    candles,
    props.pinObZoneKeys,
    props.hoveredPinObZoneKey ?? targetPickerHoveredObKey.value ?? antiConfluencePickerHoveredObKey.value,
  );
  // M1 ist hier ein reiner Indikator; keine neuen Journal-/Pin-Schreibpfade ableiten.
  poiZonesMetadata.value = visibleZones.filter(z=>z.timeframe!=='1M');
}

// Target-Vorschläge (PLAN-find-targets.md, Chat 2026-08-27) — Auswahl-Logik in findTargets.js,
// hier nur Modal-State + die Dinge, die den Chart betreffen (Hover-Highlight über die bestehenden
// Pin-Halo-Anzeigen von LQ-Leveln/OB-Zonen, siehe unten; Kandidaten-Ermittlung braucht
// getCurrentLiquidityLevels()/poiZonesMetadata + currentPriceEstimate(), alles nur hier lokal
// verfügbar, siehe openTargetPicker). Zwei Kandidaten-Arten (Philip: "nimm noch untouched OBs
// auf, die nähesten 2") — bewusst zwei getrennte Listen/Limits statt einer gemeinsam sortierten,
// "einfach halber" (Philip) und weil LQ-Level und OB-Kanten fachlich unterschiedliche Dinge sind.
const targetPickerOpen = ref(false);
const targetPickerCurrentPrice = ref(null);
const targetPickerLiquidityCandidates = ref([]);
const targetPickerObCandidates = ref([]);
const targetPickerHoveredLiquidityKey = ref(null);
const targetPickerHoveredObKey = ref(null);
// Wohin eine Picker-Auswahl geschrieben wird (Chat 2026-08-30, TradeEditModal.vue bekam dieselben
// Lupe-Buttons wie die TSC) — range-Parameter statt hart props.tscRange, isTsc steuert nur noch,
// ob Dashboard.vue nach dem Insert refreshTscRange() oder refreshTrades() aufruft.
const targetPickerRangeContext = ref(null);
function openTargetPicker(range = props.tscRange, isTsc = true) {
  if (!range) return;
  targetPickerRangeContext.value = { dealingRangeId: range.id, isTsc };
  // clipReplay() statt rohem allCandles (Bug-Report Philip 2026-08-27, Replay 24.08. 15:35: "die
  // LQs, die ausgewählt werden, stimmen nicht") — allCandles enthält im Replay bewusst ein paar
  // Lookahead-Kerzen über replayUntil hinaus (siehe CLAUDE.md-Gotcha zu REPLAY_LOOKAHEAD_SEC/
  // MAX_LOOKAHEAD_BARS, für die "+1 Kerze"-Taktung ohne Nachladen), currentPriceEstimate(allCandles)
  // hätte also den Preis EINER Kerze NACH dem Replay-Zeitpunkt genommen statt des tatsächlichen
  // "aktuellen" (Replay-)Preises.
  const currentPrice = currentPriceEstimate(clipReplay(allCandles));
  const direction = range.direction;
  targetPickerCurrentPrice.value = currentPrice;
  // Long-Unterstützung (Chat 2026-08-27, Philip: "jetzt implementier noch die Target-Findung für
  // Long") — findNearestLiquidityTargets/-ObTargets waren von Anfang an direction-generisch gebaut
  // (siehe findTargets.js), nur diese Verdrahtung hier war bisher hart auf "short" beschränkt.
  targetPickerLiquidityCandidates.value = findNearestLiquidityTargets(getCurrentLiquidityLevels(), { direction, currentPrice });
  const general = findNearestObTargets(poiZonesMetadata.value, { direction, currentPrice });
  const seenKeys = new Set(general.map((z) => obZoneNaturalKey(z.timeframe, z.dir, z.startTime)));
  // Zusätzlich IMMER den nächsten 1H- und 4H-OB zeigen (Philip: "zusätzlich den nächsten 1h OB
  // und den nächsten 4h OB"), auch wenn sie es nicht in die allgemeine, zeitebenen-übergreifende
  // Top-N-Liste geschafft haben — Dedupe über dieselbe Natural-Key-Formel wie
  // renderPersistedZones/obZoneNaturalKey, falls einer der beiden ohnehin schon Teil davon ist.
  const extras = [
    ...findNearestObTargets(poiZonesMetadata.value, { direction, currentPrice, limit: 1, timeframe: "1H" }),
    ...findNearestObTargets(poiZonesMetadata.value, { direction, currentPrice, limit: 1, timeframe: "4H" }),
  ].filter((z) => !seenKeys.has(obZoneNaturalKey(z.timeframe, z.dir, z.startTime)));
  targetPickerObCandidates.value = [...general, ...extras];
  targetPickerOpen.value = true;
}
function onTargetPickerHover(candidate) {
  targetPickerHoveredLiquidityKey.value = candidate?.kind === "pivot" ? liquidityLevelNaturalKey(candidate.item.dir, candidate.item.pivotTime) : null;
  targetPickerHoveredObKey.value = candidate?.kind === "ob" ? obZoneNaturalKey(candidate.item.timeframe, candidate.item.dir, candidate.item.startTime) : null;
  refreshLiquidityInternal();
  refreshPoiZonesInternal();
}
function onTargetPickerSelect(candidate) {
  targetPickerOpen.value = false;
  targetPickerHoveredLiquidityKey.value = null;
  targetPickerHoveredObKey.value = null;
  refreshLiquidityInternal();
  refreshPoiZonesInternal();
  if (candidate.kind === "ob") {
    const zone = candidate.item;
    emit("add-target-from-picker", {
      ...targetPickerRangeContext.value,
      kind: "ob",
      price: zone.targetPrice,
      sourceTime: zone.startTime,
      touchedTime: zone.touched ? zone.endTime : null,
      rangeLow: zone.bottom,
      rangeHigh: zone.top,
      timeframe: zone.timeframe,
    });
    return;
  }
  const level = candidate.item;
  emit("add-target-from-picker", {
    ...targetPickerRangeContext.value,
    kind: "pivot",
    price: level.price,
    sourceTime: level.pivotTime,
    touchedTime: level.touchedTime ?? null,
    direction: level.dir === 1 ? "short" : "long",
    levelDirection: level.dir === 1 ? "high" : "low",
    instrument: props.symbol,
    // .toUpperCase() (siehe findClickedTarget) — HTF-Level tragen ihr timeframe schon als '1H'/'4H',
    // live erkannte Level dagegen den rohen, kleingeschriebenen currentBar-Wert (z.B. "5m"); erst
    // die Normalisierung matcht findOrCreateLiquidityLevelId's erwartete '1H'/'4H'/'5M'-Werte.
    timeframe: level.timeframe?.toUpperCase() ?? null,
  });
}

// Anti-Confluence-Vorschläge (Chat 2026-08-30, Philip: "Lana tut sich schwer selbst anti-
// confluences zu finden") — Auswahl-Logik in findAntiConfluences.js, hier nur Modal-State + dieselbe
// lokale Datenquelle wie openTargetPicker (getCurrentLiquidityLevels()/poiZonesMetadata/
// clipReplay(allCandles), kein neuer Fetch). Braucht mind. 1 Target (definiert die ferne Zonen-
// Kante), siehe TradeSetupCockpit.vue: disabled auf dem Lupe-Button.
const antiConfluencePickerOpen = ref(false);
const antiConfluencePickerCurrentPrice = ref(null);
const antiConfluencePickerObCandidates = ref([]);
const antiConfluencePickerSweepCandidates = ref([]);
const antiConfluencePickerDivergenceCandidates = ref([]);
const antiConfluencePickerInvalidationObCandidates = ref([]);
const antiConfluencePickerHoveredLiquidityKey = ref(null);
const antiConfluencePickerHoveredObKey = ref(null);
// Wohin eine Picker-Auswahl geschrieben wird, analog targetPickerRangeContext oben.
const antiConfluencePickerRangeContext = ref(null);
function openAntiConfluencePicker(range = props.tscRange, isTsc = true) {
  const targets = range?.targets ?? [];
  if (!range || targets.length === 0) return;
  antiConfluencePickerRangeContext.value = { dealingRangeId: range.id, isTsc };
  const direction = range.direction;
  // Ferne Zonen-Kante: tiefstes Short- bzw. höchstes Long-Target (Philip 2026-08-30: "wenn es
  // mehrere short targets gibt, dann ist das tiefste short target die range").
  const zoneBoundPrice = direction === "short" ? Math.min(...targets.map((t) => t.price)) : Math.max(...targets.map((t) => t.price));
  const currentPrice = currentPriceEstimate(clipReplay(allCandles));
  antiConfluencePickerCurrentPrice.value = currentPrice;
  const result = findAntiConfluenceCandidates({
    instrument: props.symbol,
    direction,
    zoneBoundPrice,
    currentPrice,
    invalidation: range.invalidation,
    obZones: poiZonesMetadata.value,
    liquidityLevels: getCurrentLiquidityLevels(),
    candles: clipReplay(allCandles),
    nowSec: props.replayUntil ?? Math.floor(Date.now() / 1000),
  });
  antiConfluencePickerObCandidates.value = result.obCandidates;
  antiConfluencePickerSweepCandidates.value = result.sweepCandidates;
  antiConfluencePickerDivergenceCandidates.value = result.divergenceCandidates;
  antiConfluencePickerInvalidationObCandidates.value = result.invalidationObCandidates;
  antiConfluencePickerOpen.value = true;
}
function onAntiConfluencePickerHover(candidate) {
  antiConfluencePickerHoveredLiquidityKey.value = candidate?.kind === "pivot" ? liquidityLevelNaturalKey(candidate.item.dir, candidate.item.pivotTime) : null;
  antiConfluencePickerHoveredObKey.value =
    candidate?.kind === "ob" || candidate?.kind === "ob-inv" ? obZoneNaturalKey(candidate.item.timeframe, candidate.item.dir, candidate.item.startTime) : null;
  refreshLiquidityInternal();
  refreshPoiZonesInternal();
}
function onAntiConfluencePickerSelect(candidate) {
  antiConfluencePickerOpen.value = false;
  antiConfluencePickerHoveredLiquidityKey.value = null;
  antiConfluencePickerHoveredObKey.value = null;
  refreshLiquidityInternal();
  refreshPoiZonesInternal();
  if (candidate.kind === "ob" || candidate.kind === "ob-inv") {
    const zone = candidate.item;
    emit("add-anti-confluence-from-picker", {
      ...antiConfluencePickerRangeContext.value,
      kind: "ob",
      price: zone.edgePrice,
      sourceTime: zone.startTime,
      touchedTime: zone.held ? zone.endTime : null,
      rangeLow: zone.bottom,
      rangeHigh: zone.top,
      timeframe: zone.timeframe,
      instrument: props.symbol,
      // Die OB-EIGENE Richtung ("obDirection"), NICHT die Trade-Richtung — siehe insertConfirmation
      // in tradeIntake.js (obZoneId-Auflösung braucht die tatsächliche Long/Short-Natur der Zone).
      direction: zone.dir === 1 ? "long" : "short",
    });
    return;
  }
  if (candidate.kind === "pivot") {
    const level = candidate.item;
    emit("add-anti-confluence-from-picker", {
      ...antiConfluencePickerRangeContext.value,
      kind: "pivot",
      price: level.price,
      sourceTime: level.pivotTime,
      touchedTime: level.touchedTime ?? null,
      levelDirection: level.dir === 1 ? "high" : "low",
      instrument: props.symbol,
      timeframe: level.timeframe?.toUpperCase() ?? null,
    });
    return;
  }
  const divergence = candidate.item;
  emit("add-anti-confluence-from-picker", {
    ...antiConfluencePickerRangeContext.value,
    kind: "rsi_divergence",
    price: divergence.toPrice,
    sourceTime: divergence.toTime,
    touchedTime: divergence.toTime,
    divergenceType: divergence.type,
    fromPrice: divergence.fromPrice,
    fromRsi: divergence.fromRsi,
    toRsi: divergence.toRsi,
  });
}

// Dünner Wrapper um usePriceChartLiquidity's refresh() (siehe dort für die volle Bug-Historie zur
// Erkennung/Zeichnung selbst) — übersetzt Props/lokale Refs in dessen ctx-Format.
function refreshLiquidityInternal() {
  refreshLiquidity(clipReplay(allCandles), {
    showLiquidity: props.showLiquidity && !setup2.selected.value,
    pinnedLiquidityLevels: setup2.selected.value ? [] : props.pinnedLiquidityLevels,
    pinLiquidityLevelKeys: props.pinLiquidityLevelKeys,
    // Target-/Anti-Confluence-Picker-Hover (siehe oben) laufen über denselben Pin-Halo-Highlight-
    // Mechanismus wie ein gehoverter Pin — eigenständige Zeichnung wäre dieselbe Linie ein zweites Mal.
    hoveredPinLiquidityLevelKey: props.hoveredPinLiquidityLevelKey ?? targetPickerHoveredLiquidityKey.value ?? antiConfluencePickerHoveredLiquidityKey.value,
    journalLiquidityCategories: props.journalLiquidityCategories,
    invalidationLiquidityKeys: props.invalidationLiquidityKeys,
    showPivotSweeps: props.showPivotSweeps, showObSweeps: props.showObSweeps, showLiquidity2: props.showLiquidity2 && !setup2.selected.value,
    dbLiquidityLevelsHtf: props.dbLiquidityLevelsHtf,
    symbol: props.symbol,
    replayUntil: props.replayUntil,
    showLiquidityDebug: props.showLiquidityDebug,
    currentBar: props.currentBar,
  });
  refreshPinnedChartObjects();
}

// Registry-Pins: Halo auf den gezeichneten Primitives kippen, fehlende aus dem Snapshot zeichnen. Nach jedem
// Liquiditäts-Refresh (neue Primitives) und bei Pin-Änderung; Hover kippt nur die Optionen (applyChartObjectHover).
const pinnedChartObjectDrawing = usePriceChartPinnedChartObjects();
const chartObjectPinSources = [...liquidityPinSources, ...priceChartStructure2.pinSources];
const pinnedChartObjectIds = computed(() => new Set(props.pinnedChartObjects.map((o) => o.id)));
function chartObjectHighlightCtx() {
  return { symbol: props.symbol, currentBar: props.currentBar };
}
function refreshPinnedChartObjects() {
  const drawn = applyChartObjectHighlights(chartObjectPinSources, chartObjectHighlightCtx(), pinnedChartObjectIds.value, props.hoveredChartObjectId);
  pinnedChartObjectDrawing.refresh(candleSeries, clipReplay(allCandles), props.pinnedChartObjects, drawn, props.hoveredChartObjectId, props.symbol);
}
function applyChartObjectHover() {
  applyChartObjectHighlights(chartObjectPinSources, chartObjectHighlightCtx(), pinnedChartObjectIds.value, props.hoveredChartObjectId);
  pinnedChartObjectDrawing.applyHover(props.hoveredChartObjectId);
}

// Dünner Wrapper um usePriceChartDailyPivots' refresh() — 1D-Struktur-Pivot-Kreise, immer
// sichtbar (kein eigener Toggle, siehe dbDailyPivots-Prop-Kommentar).
function refreshDailyPivotsInternal() {
  refreshDailyPivots(clipReplay(allCandles), { dbDailyPivots: props.dbDailyPivots, symbol: props.symbol });
}

// Sessions/News-Marker-Zeichenlogik lebt seit Phase 6 des Große-Dateien-Refactorings in
// usePriceChartSessionsAndNews.js (siehe dort) — hier nur noch dünne Wrapper, die candleSeries/
// Kerzen/Props durchreichen, damit alle bestehenden Call-Sites (refreshChart(), watch(...) unten)
// unverändert bleiben.
function refreshSessionsInternal() {
  refreshSessions(candleSeries, clipReplay(allCandles), { showSessions: props.showSessions, currentBar: props.currentBar, symbol: props.symbol });
}

function refreshNewsMarkersInternal() {
  refreshNewsMarkers(candleSeries, clipReplay(allCandles), { showNews: props.showNews, symbol: props.symbol, replayUntil: props.replayUntil });
}

// Dünner Wrapper um usePriceChartMarketStructure' refreshRangesMarkers() (siehe dort für die
// volle Bug-Historie zu den Debug-Punktmarkern).
function refreshRangesMarkersInternal() {
  refreshRangesMarkersPure({
    candles: clipReplay(allCandles),
    symbol: props.symbol,
    showRanges: props.showRanges && !setup2.selected.value,
    showLiquidityDebug: props.showLiquidityDebug,
  });
}

// Dünner Wrapper um usePriceChartMarketStructure' computeRangesPivotsAndMetadata() — baut die
// H1-Pivots + Metadaten-Panel-Spiegelung neu und stößt danach die abhängigen Refreshs an
// (Zeichnung + Market-Structure-Trendalgorithmus + Debug-Metadaten-Panel).
function refreshRangesInternal() {
  if (snapshotView.value) return;
  const { earliestTime } = computeRangesPivotsAndMetadata(clipReplay(getRangesH1Candles()), {
    symbol: props.symbol,
    rangesPeriod: props.rangesPeriod,
    rangesLookbackHours: props.rangesLookbackHours,
    ranges2Period: props.ranges2Period,
    ranges2LookbackHours: props.ranges2LookbackHours,
    replayUntil: props.replayUntil,
    rangesFixedStartActive: props.rangesFixedStartActive,
    rangesFixedStartTime: props.rangesFixedStartTime,
  });
  structureEarliestTime.value = earliestTime;
  refreshRangesMarkersInternal();
  refreshMarketStructureInternal();
  // Bug-Report Philip 2026-07-26: fetchRangesCandles() läuft als EIGENER async Fetch neben
  // loadInitial() her — nur loadInitial() ruft refreshChart() auf (baut activeMetadataSnapshot neu).
  // Ohne diesen Aufruf hier bliebe der Snapshot auf altem Stand eingefroren, obwohl der Chart selbst
  // längst aktuell ist.
  if (chart) activeMetadataSnapshot.value = buildActiveMetadataSnapshotInternal();
}

// Dünner Wrapper um usePriceChartMarketStructure' refreshMarketStructure() (siehe dort für die
// volle Bug-Historie zum "1h-Range"-Trendalgorithmus/der Zeichnung) — stößt danach die Refreshs
// an, die auf marketStructureState reagieren (Trade-Setups brauchen die H1-Level, siehe
// collectStructureLqLevels in usePriceChartTradeSetups.js; TSC braucht beides).
async function refreshMarketStructureInternal() {
  if (!chart) return; // async fetchRangesCandles kann nach unmount noch abschließen, siehe onUnmounted
  const applied = await refreshMarketStructurePure({
    candles: clipReplay(allCandles),
    h1CandlesClipped: clipReplay(getRangesH1Candles()),
    symbol: props.symbol,
    replayUntil: props.replayUntil,
    showRanges: props.showRanges && !setup2.selected.value,
    rangesPeriod: props.rangesPeriod,
    ranges2Period: props.ranges2Period,
  });
  if (!chart || !applied) return;
  if (!await refreshM5StructureInternal()) return;
  // computeTradeSetups() liest marketStructureState.value (siehe collectStructureLqLevels, Chat
  // 2026-07-28) — muss also nach JEDEM Recompute hier neu laufen, nicht nur bei neuen M5-Kerzen
  // (siehe loadTradeSetupM5). Reine lokale Berechnung, kein Netzwerk-Call.
  computeTradeSetupsInternal();
  renderTradeSetupsInternal();
  // Sofort weiterreichen statt auf den nächsten refreshChart()/Poll zu warten (siehe Chat
  // 2026-07-19: "TSC scheint zu hängen, dauert ne Weile bis da was drin steht") — marketStructureState
  // ist eine der beiden TSC-Datenquellen (siehe refreshCockpitInternal), die andere ist
  // currentTradeSetups (siehe loadTradeSetupM5 und computeTradeSetups() oben).
  refreshCockpitInternal();
  activeMetadataSnapshot.value = buildActiveMetadataSnapshotInternal();
}

// M5-Struktur/-Trendphasen (siehe usePriceChartMarketStructure.js) — läuft nach jedem 1h-Recompute
// (Anker) UND nach neuen M5-Kerzen (loadTradeSetupM5).
function refreshM5StructureInternal() {
  if (!chart) return;
  return refreshM5StructurePure({
    candles: clipReplay(allCandles),
    m5CandlesClipped: clipReplay(getTradeSetupM5Candles()),
    symbol: props.symbol,
    replayUntil: props.replayUntil,
    showM5Structure: props.showM5Structure && !setup2.selected.value,
    showLiquidityDebug: props.showLiquidityDebug,
    m5Period: props.m5StructurePeriod,
    m5Period2: props.m5Structure2Period,
  });
}

// TSC-Zustandsberechnung lebt seit Phase 6c des Große-Dateien-Refactorings in
// usePriceChartCockpit.js (siehe dort für die volle Begründung) — hier nur noch der
// chart-Lifecycle-Guard und das Zusammenstellen der aktuellen Werte. Fokus (falls gesetzt) statt
// der Live-Liste — computeCockpitState nimmt ohnehin nur das letzte Element als "aktuell
// relevantes" Setup, ein Ein-Element-Array reicht also, um sie umzulenken.
function refreshCockpitInternal() {
  if (!chart) return; // async loadTradeSetupM5/-H1 können nach unmount noch abschließen
  refreshCockpit({
    showTradeSetupCockpit: props.showTradeSetupCockpit,
    candles: clipReplay(allCandles),
    replayUntil: props.replayUntil,
    symbol: props.symbol,
    marketStructureState: marketStructureState.value,
    tradeSetupsForCockpit: focusedTradeSetup ? [focusedTradeSetup] : tradeSetupsMetadata.value,
  });
}

// Dünner Wrapper um usePriceChartMarketStructure' fetchRangesCandles() (siehe dort für die volle
// Bug-Historie zum H1-Fetch) — löst nur den Fetch aus, die Refresh-Kaskade danach bleibt hier
// (Pivots/Trendanalyse neu berechnen + 1H-OB-Zonen, die auf denselben Kerzen mitlaufen).
async function loadRangesCandles({ refresh = true } = {}) {
  if (snapshotView.value) return true;
  const checklistTicket = checklist.begin('h1');
  const { ok, applied } = await fetchRangesCandles({
    symbol: props.symbol,
    toMs: replayToMs("1h"),
    replayUntil: props.replayUntil,
    rangesFixedStartActive: props.rangesFixedStartActive,
    rangesFixedStartTime: props.rangesFixedStartTime,
    rangesLookbackHours: props.rangesLookbackHours,
    ranges2LookbackHours: props.ranges2LookbackHours,
  });
  checklist.finish(checklistTicket, { ok, applied }, getRangesH1Candles());
  if (!chart) return ok; // Ein ausstehender Fetch darf nach Unmount keine Primitive anfassen.
  if (ok && applied && refresh) {
    refreshRangesInternal();
    refreshPoiZonesInternal(); // 1H-OB-Toggle (Chat 2026-07-30) läuft auf denselben Kerzen mit
  }
  return ok;
}

// showRanges (Marker) und showRangesMetadata (JSON-Panel) sind getrennte Toggles, teilen sich aber
// dieselben H1-Kerzen/Pivots. showTradeSetupCockpit zählt ebenfalls mit — sonst würde
// marketStructureState beim Wegtoggeln von Ranges/Metadaten einfrieren statt weiterzulaufen.
// showTradeSetups ebenso: computeTradeSetups() liest marketStructureState.value für die H1-Level
// (collectStructureLqLevels). showObs1h ebenso: der 1H-OB-Toggle nutzt dieselben Kerzen (collectObsZones).
// Laden läuft also, solange MINDESTENS einer der vier an ist.
function rangesNeedsData() {
  if (snapshotView.value) return false;
  // M5-Struktur ankert am 1h-Outer-Cutoff, braucht also dieselben H1-Kerzen.
  return props.showTradeSetup2 || props.showM1Structure || props.showRanges || props.showRangesMetadata || props.showTradeSetupCockpit || props.showTradeSetups || props.showM5Structure || props.showLsReactionLevels;
}
// An den H1-Kerzenschluss ausgerichtet statt festem Intervall (Chat 2026-07-20) — H1-Kerzen
// ändern sich nur stündlich, ein häufigerer Poll bringt nichts außer zusätzlichen Requests.
function scheduleNextRangesPoll() {
  clearTimeout(rangesPollTimer);
  const delay = nextCandlePollDelay("1h");
  rangesPollTimer = setTimeout(async () => {
    // Im Replay-Modus bringt der echte Kerzenschluss nichts (siehe pollRecent) — Timer läuft
    // trotzdem weiter, damit Live-Updates beim Verlassen des Replays automatisch wieder anspringen.
    // withPollRetries prüft replayUntil selbst vor jedem Versuch, siehe dort.
    await withPollRetries(loadRangesCandles);
    if (chart) scheduleNextRangesPoll();
  }, delay);
}
function startRangesPolling() {
  loadRangesCandles();
  scheduleNextRangesPoll();
}
function stopRangesPolling() {
  clearTimeout(rangesPollTimer);
  rangesPollTimer = null;
}
function refreshRangesPollingState() {
  if (rangesNeedsData()) startRangesPolling();
  else stopRangesPolling();
}

// Dünner Wrapper um usePriceChartTradeSetups' computeTradeSetups() (siehe dort für die
// eigentliche Erkennungslogik samt voller Bug-Historie) — läuft nur, wenn sich M5-Kerzen oder
// marketStructureState geändert haben (siehe loadTradeSetupM5Internal/refreshMarketStructureInternal);
// tradeSetupsMetadata bleibt über Refreshs hinweg stehen, nur renderTradeSetupsInternal()
// (Positionierung) läuft bei jedem Chart-Refresh neu.
function computeTradeSetupsInternal() {
  if (snapshotView.value) return;
  computeTradeSetupsPure({
    candles: clipReplay(getTradeSetupM5Candles()),
    marketStructureState: marketStructureState.value,
    symbol: props.symbol,
    tradeSetupHistoryCount: props.tradeSetupHistoryCount,
    dbTradeSetups: props.dbTradeSetups,
    evaluatedAt:lsReactionEvaluationTime(),
    settings:{m5StructurePeriod:props.m5StructurePeriod,m5Structure2Period:props.m5Structure2Period},
  });
}

function lsReactionEvaluationTime() {
  const now=Math.floor(Date.now()/1000);
  // Alte Chartkerzen dürfen einen neuen Replay-Abruf nicht wieder auf den vorherigen Monat begrenzen.
  return lsReactionRequestedBoundary({replayUntil:props.replayUntil,currentBar:props.currentBar,now});
}

// Dünne Koordinaten-Wrapper um die reinen Match-Funktionen in priceChartHitTest.js (siehe dort für
// die eigentliche Hittest-Logik samt Bug-Report-Historie) — lösen param.point einmalig gegen
// chart/candleSeries auf und reichen Preis/Zeit bzw. die passende Koordinaten-Umrechnungsfunktion
// weiter.
function findClickedSetup(param) {
  if (!param.point || !candleSeries || !chart) return null;
  const price = candleSeries.coordinateToPrice(param.point.y);
  const time = chart.timeScale().coordinateToTime(param.point.x);
  if (price == null || time == null) return null;
  return matchTradeSetup(interactiveTradeSetups.value, price, time, {
    replayUntil: props.replayUntil,
    showTradeSetupsShort: props.showTradeSetupsShort,
    showTradeSetupsLong: props.showTradeSetupsLong,
    obWidthSec: TRADE_SETUP_OB_WIDTH_SEC,
  });
}

function findClickedLiquidityLevel(param) {
  if (!param.point || !candleSeries || !chart) return null;
  const time = chart.timeScale().coordinateToTime(param.point.x);
  if (time == null) return null;
  return matchLiquidityLevel(getCurrentLiquidityLevels(), time, param.point.y, (price) => candleSeries.priceToCoordinate(price));
}

function findClickedOBZone(param) {
  if (!param.point || !candleSeries || !chart) return null;
  const price = candleSeries.coordinateToPrice(param.point.y);
  const time = chart.timeScale().coordinateToTime(param.point.x);
  if (price == null || time == null) return null;
  return matchOBZone(poiZonesMetadata.value, price, time, props.symbol, {
    allowHistorical: props.confirmationModeActive || props.confluenceModeActive || props.antiConfluenceModeActive,
  });
}

function findClickedFibLevel(param) {
  if (!param.point || !candleSeries || !chart) return null;
  const timeScale = chart.timeScale();
  return matchFibLevel(
    getCurrentFibLevels(),
    param.point.x,
    param.point.y,
    (time) => timeScale.timeToCoordinate(time),
    (price) => candleSeries.priceToCoordinate(price),
  );
}

function findClickedDivergence(param) {
  if (!param.point) return null;
  return matchDivergence(priceChartRsi.divergencePriceLinePrimitives, param.point.x, param.point.y);
}

// Registry-Objekte (chartObjectRegistry.js) in jeder TSC-Rolle, vor den FK-Arten geprüft: DOB-Boxen liegen auf M5-OB-Zonen und
// würden sonst immer als einzelner OB treffen. Enger Radius wie bei LQ-Linien. DOB läuft nur hier über die Registry, im
// Pin-Menü bleibt kind='double_order_block'.
const chartObjectRoleSources=[...chartObjectPinSources.filter(s=>s.rolle!==false),{type:'double_order_block',
  candidates:(x,y,radius)=>doubleOrderBlocks.pinCandidates(x,y,radius).map(c=>({obj:c.dobContext,distance:c.distance})),
  has:(x,y,radius)=>doubleOrderBlocks.hasPinCandidate(x,y,radius)}];
function findClickedChartObject(point) {
  if (!point) return null;
  return chartObjectRoleTarget(point.x, point.y, chartObjectRoleSources, chartObjectHighlightCtx(), LIQUIDITY_LINE_CLICK_TOLERANCE_PX);
}

// Vereinigt beide Ziel-Modus-Klick-Flächen (Chat 2026-07-28) — Linie zuerst (präziser, kleinere
// Toleranz = eindeutigerer Treffer), Box als Fallback. Liefert ein Objekt im TradeTarget-Rohformat
// (siehe tradeTargets.ts), das direkt an addTargetToTrade durchgereicht werden kann.
//
// direction (Chat 2026-08-26, TSC-Bootstrap: "als erstes kommt der LQ-Sweep, vielleicht bildet
// sich eine OB danach" — Philip-Korrektur, ein Sweep ist der eigentliche erste Trigger, nicht der
// OB) — Sweep eines Tiefs (dir=-1) impliziert bullische Reversal-Erwartung (Long), Sweep eines
// Hochs (dir=1) bärische (Short); nur für Dashboard.vue: tscBootstrapArmed gebraucht.
//
// levelDirection/instrument/timeframe (Chat 2026-08-27, Bug-Report Philip: eine TSC-Sweep-
// Bestätigung zeichnete eine zweite, dickere Linie statt das bestehende LQ-Chartobjekt zu
// highlighten) — Rohmaterial für tradeIntake.js: findOrCreateLiquidityLevelId, die daraus
// (nur auf 1H/4H) eine echte liquidity_levels-Zeile findet/anlegt, damit die Bestätigung/das
// Target denselben Pin-Halo-Mechanismus wie ein gepinntes Level nutzen kann statt einer eigenen
// Linie (siehe PriceChart.vue: refreshTradeTargetLinksInternal/-ConfirmationLinksInternal, die
// bei vorhandenem .liquidityLevel bewusst NICHT mehr selbst zeichnen). levelDirection ist
// 'high'/'low' (welche Seite geswept wurde) — NICHT dasselbe wie `direction` oben (die daraus
// abgeleitete Long/Short-Bias).
function findClickedTarget(param) {
  const lvl = findClickedLiquidityLevel(param);
  if (lvl) {
    return {
      kind: "pivot",
      price: lvl.price,
      sourceTime: lvl.pivotTime,
      touchedTime: lvl.touchedTime,
      direction: lvl.dir === 1 ? "short" : "long",
      levelDirection: lvl.dir === 1 ? "high" : "low",
      instrument: props.symbol,
      timeframe: props.currentBar.toUpperCase(),
      // Session-Kontext (z.B. "Asia-Mid", siehe usePriceChartLiquidity.js: attachBonus) — Bug-Report
      // Philip 2026-08-29: ging bisher komplett verloren, weil currentLiquidityLevels (die
      // Klick-Hittest-Quelle) bonus nicht trug. Nur bei Liquiditäts-Leveln vorhanden, sonst undefined.
      bonus: lvl.bonus ?? null,
    };
  }
  return findClickedOBZone(param);
}

// Positioniert die aktuell erkannten Setups (currentTradeSetups) gegen `allCandles` (den
// gerade angezeigten Chart-Timeframe) — analog zu renderPersistedZones für die 4H/1H-OB-
// Zonen: das Setup selbst lebt auf M5/H1, gerendert wird aber immer gegen das sichtbare
// Timeframe, damit die Koordinaten-Snappings (snapToBarTime) einen gültigen Bezugspunkt haben.
// Dünner Wrapper um usePriceChartTradeSetupDrawing' refresh() (siehe dort für die volle
// Bug-Historie zur Zeichnung selbst).
function renderTradeSetupsInternal() {
  // Async-Fetch (loadTradeSetupM5/-H1) kann noch laufen, wenn die Komponente schon
  // unmounted wurde — siehe gleicher Guard in refreshChart().
  if (!chart) return;
  refreshTradeSetupDrawing(interactiveTradeSetups.value, {
    candles: clipReplay(allCandles),
    showTradeSetups: props.showTradeSetups,
    showTradeSetupsShort: props.showTradeSetupsShort,
    showTradeSetupsLong: props.showTradeSetupsLong,
    showRScale: props.showRScale,
    showPipScale: props.showPipScale,
    showLiquidityDebug: props.showLiquidityDebug,
    replayUntil: props.replayUntil,
    symbol: props.symbol,
  });
  lsReactionLevels.render(candleSeries, { chain: lsReactionChain.value, candles: clipReplay(allCandles), show: props.showLsReactionLevels });
}
const lsReactionLevels = usePriceChartLsReactionLevels();

// EMA-/RSI-/Divergenz-Zeichenlogik lebt seit Phase 6b des Große-Dateien-Refactorings in
// usePriceChartRsi.js (siehe dort, inkl. der EMA/RSI-Series-Anlage aus onMounted und den
// Style-Watcher-Zeilen weiter unten) — hier nur noch dünne Wrapper, damit alle bestehenden
// Call-Sites (refreshChart(), watch(...) unten) unverändert bleiben.
function refreshEmaInternal() {
  priceChartRsi.refreshEma(clipReplay(snapshotView.value ? allCandles : getTrendAnalysisM5Candles()), { showEma: props.showEma, currentBar: props.currentBar });
}

function refreshRsiInternal() {
  priceChartRsi.refreshRsi(clipReplay(allCandles), props.showRsi);
  updateLowerPanesPx();
}

// Höhe aller Panes unter dem Kerzen-Pane (+1 px Trennlinie je Pane) für Overlays, die am Kerzen-Pane
// hängen sollen (LS-Reaktion-Legende). Erst nach dem Layout bekannt, deshalb im nächsten Frame.
const lowerPanesPx = ref(0);
function updateLowerPanesPx() {
  requestAnimationFrame(() => {
    if (chart) lowerPanesPx.value = chart.panes().slice(1).reduce((sum, p) => sum + p.getHeight() + 1, 0);
  });
}

function refreshStructure2Internal() {
  if (!chart) return;
  // Der Replay zeigt die letzte Kerze komplett, also zählt sie bis zu ihrem Schluss (GBP 4H 01.02. 19:00: OB 30.01. 19:00).
  const now = Math.floor(Date.now() / 1000);
  const asOf = closedReplayEvaluationTime(props.replayUntil, now, allCandles, props.currentBar) ?? props.replayUntil;
  priceChartStructure2.refresh({
    show: props.showStructure2, showH4: props.showH4Analyse,
    h4Pivots: props.showH4Analyse && props.showH4Pivots, h4Zigzag: props.showH4Zigzag,
    h4Sicht: { protected: props.showH4Protected, choch: props.showH4Choch, trend: props.showH4Trend }, symbol: props.symbol, candles: clipReplay(allCandles),
    barSeconds: barSecondsFor(props.currentBar), asOf,
  });
  refreshPinnedChartObjects(); // neue Primitives der H4 Analyse
  updateLowerPanesPx();
}

function refreshRsiDivergenceInternal() {
  const drawing = setup2.selected.value
    ? {...props, showRsiDivergence:false, showRsiDivergenceHistory:false, showRsiDivergenceStats:false, pinnedRsiDivergences:[]} : props;
  priceChartRsi.refreshDivergence(clipReplay(allCandles), props.symbol, drawing, rsiDivergenceStatsData);
  priceChartRsi.refreshSnapshot(props.showRsiDivergence || props.showRsiDivergenceHistory ? setup2.selected.value : null,clipReplay(allCandles),props.currentBar);
}

// Dünner Wrapper um usePriceChartTradeSetups' fetchM5Candles() (siehe dort für
// fetchTrendAnalysisM5History/die volle Bug-Historie) — löst nur den Fetch aus, die Refresh-
// Kaskade danach (Erkennung + alles, was auf M5-Kerzen/Trade-Setups reagiert) bleibt hier, siehe
// usePriceChartTradeSetups.js-Kopfkommentar für die Begründung. M5-Kerzen sind unabhängig vom
// aktuell gewählten Chart-Timeframe (props.currentBar) — ein Setup basiert immer auf M5-Fraktal +
// M5-OB, egal ob der Nutzer gerade den 1h- oder den 15m-Chart anschaut.
async function loadTradeSetupM5({ refresh = true } = {}) {
  if (snapshotView.value) return true;
  const checklistTicket = checklist.begin('m5');
  const { ok, applied } = await fetchTradeSetupM5Candles({ symbol: props.symbol, toMs: replayToMs("5m"), showEma: props.showEma,
    evaluatedAt:lsReactionEvaluationTime() });
  checklist.finish(checklistTicket, { ok, applied }, getTradeSetupM5Candles());
  if (!chart) return ok;
  if (ok && applied && refresh) {
    computeTradeSetupsInternal();
    await refreshM5StructureInternal();
    if (!chart) return ok;
    if (chart) applyCandleData(); // neue Setups -> andere FVG-Kerzen, ohne auf den nächsten refreshChart() zu warten
    renderTradeSetupsInternal();
    refreshEmaInternal();
    refreshCockpitInternal(); // sofort weiterreichen statt auf den nächsten refreshChart() zu warten
    refreshPoiZonesInternal(); // M5-OB-Toggle (Chat 2026-07-30) läuft auf denselben Kerzen mit
  }
  return ok;
}

// Prüft, ob die aktuell sichtbare Logical Range über den geladenen Datenanfang hinausragt
// (from < 0 => links vom ältesten Balken ist auf der X-Achse gerade nichts zu sehen) UND ob dort
// tatsächlich noch mehr Historie zu holen wäre — sonst würde der Retry-Button auch am echten Anfang
// der Historie (reachedHistoryStart) dauerhaft angezeigt, wo ein erneuter Fetch nur wieder 0 Kerzen
// zurückgäbe. range optional, damit sowohl der Scroll-Handler (hat es schon) als auch
// loadOlderCandlesNow()/loadInitial() (müssten es sonst extra abfragen) denselben Check nutzen können.
function updateLoadOlderButtonVisibility(range) {
  const r = range ?? chart?.timeScale().getVisibleLogicalRange();
  // showLiveHistoryConfirm hat Vorrang (gleiche Bildschirmposition, siehe Template) — sonst
  // würden beide Banner um denselben Platz konkurrieren, sobald der Archiv-Miss erkannt ist.
  showLoadOlderButton.value = !!r && r.from < 0 && !reachedHistoryStart && !showLiveHistoryConfirm.value;
}

// Gemeinsame Fetch-Logik für den beiläufigen Scroll-Back-Trigger (subscribeVisibleLogicalRangeChange
// oben) UND den manuellen Retry-Button (siehe showLoadOlderButton) — Bug-Report Philip 2026-08-09:
// bei einem cTrader-Timeout blieb das Nachladen unauffällig hängen, bis der User zufällig noch mal
// scrollte und den Handler erneut auslöste. Der Button ruft exakt dieselbe Funktion auf, damit sich
// beide Wege nicht unterscheiden (gleicher loadingOlder-Zustand, gleiche reachedHistoryStart-Logik).
async function loadOlderCandlesNow() {
  if (!chart || !candlesReady || loadingOlder || allCandles.length === 0) return;
  if (reachedHistoryStart) return;
  if (showLiveHistoryConfirm.value) return; // wartet auf confirmLoadLiveHistory/den Banner-Button

  loadingOlder = true;
  const seq = loadInitialFetchSeq;
  try {
    const older = await fetchOlderForexCandles(props.symbol, props.currentBar, allCandles[0].time, FOREX_HISTORY_PAGE_SIZE, {
      allowLive: liveHistoryConfirmed,
    });
    if (!chart || seq !== loadInitialFetchSeq) return;
    if (older === null) {
      // Archiv erschöpft (vor 2026-01-01) UND noch nicht bestätigt — Banner zeigen statt
      // automatisch live nachzuladen (siehe showLiveHistoryConfirm-Kommentar oben).
      showLiveHistoryConfirm.value = true;
      return;
    }
    if (older.length === 0) reachedHistoryStart = true;
    if (older.length === 0 && isGoldInstrument(props.symbol)) showLiveHistoryConfirm.value = true;
    else allCandles = mergeCandles(allCandles, older);
    refreshChart();
    updateLoadOlderButtonVisibility();
  } catch (err) {
    console.error("Ältere Daten laden fehlgeschlagen:", err);
  } finally {
    loadingOlder = false;
  }
}

async function retryLoadOlderCandles() {
  if (loadingOlder) return;
  loadOlderButtonBusy.value = true;
  try {
    await loadOlderCandlesNow();
  } finally {
    loadOlderButtonBusy.value = false;
  }
}

// Banner-Bestätigung (siehe showLiveHistoryConfirm oben) — liveHistoryConfirmed bleibt für den
// Rest dieser Symbol-/Timeframe-Sitzung an, damit nicht jede weitere Seite jenseits des Archivs
// erneut nachfragt.
async function confirmLoadLiveHistory() {
  liveHistoryConfirmed = true;
  showLiveHistoryConfirm.value = false;
  liveHistoryConfirmBusy.value = true;
  try {
    await loadOlderCandlesNow();
  } finally {
    liveHistoryConfirmBusy.value = false;
  }
}

function scheduleNextTradeSetupM5Poll() {
  clearTimeout(tradeSetupM5PollTimer);
  const delay = nextCandlePollDelay("5m");
  tradeSetupM5PollTimer = setTimeout(async () => {
    // Siehe scheduleNextRangesPoll — im Replay bringt der echte Kerzenschluss nichts.
    await withPollRetries(loadTradeSetupM5);
    if (chart) scheduleNextTradeSetupM5Poll(); // Komponente könnte während des awaits unmounted worden sein
  }, delay);
}

// Eigene Funktion statt eines nackten setData, weil die Kerzen an ZWEI Stellen neu gesetzt werden
// müssen: beim normalen Refresh und immer dann, wenn sich die Trade-Setups geändert haben — die
// FVG-Einfärbung hängt an ihnen, nicht an den Kerzen (siehe fvgCandleTint.js).
function applyCandleData() {
  const color = cssColor("fvgCandle");
  const snapshot=setup2.selected.value;
  const candles = tintFvgCandles(clipReplay(allCandles), snapshot ? [] : tradeSetupsMetadata.value, props.currentBar, color);
  lastCandleTime.value=candles[candles.length-1]?.time??null;
  const tinted=tintM1FvgCandle(candles, snapshot ? (props.showM1Structure ? snapshot.m1Check?.fvg : null) : m1Structure.check.value.fvg, props.currentBar, color);
  candleSeries.setData(journalTpPicker.paint(entryFvgPicker.paint(tinted,color,cssColor('tradeConnector')),cssColor('tradeConnector')));
}

const entryFvgPicker=createM1FvgChartSelection(()=>({candles:markIgnored(clipReplay(allCandles),props.symbol),
  bar:props.currentBar,replayUntil:props.replayUntil,nowSec:Math.floor(Date.now()/1000),
  selection:(props.tradeModeActive?props.entryFvgSelection:null) ?? props.entryFvgPreview?.target}));
watch(()=>[props.entryFvgSelection,props.entryFvgPreview],()=>{if(chart&&candleSeries)applyCandleData();});
const journalTpPicker=createJournalTpChartSelection(()=>({candles:markIgnored(clipReplay(allCandles),props.symbol),
  bar:props.currentBar,replayUntil:props.replayUntil,nowSec:Math.floor(Date.now()/1000),
  selection:props.tradeModeActive?props.journalTpSelection:null}));
watch(()=>props.journalTpSelection,()=>{if(chart&&candleSeries)applyCandleData();});

function closeTradeSetup2Selection() {
  void setup2.select(null);
  if(snapshotView.value)emit('setup2-close');
}

function refreshChart({ structure = true } = {}) {
  // Async loads (loadInitial/pollRecent/lazy-load) koennen noch laufen, wenn die
  // Komponente schon unmounted wurde (z.B. schnelle Navigation zu /protokoll) — chart
  // ist dann bereits disposed, ohne Guard wirft lightweight-charts "Object is disposed".
  if (!chart) return;
  doubleOrderBlocks.refresh();
  renderDobTradeOverlay();
  dobPositions.refresh();
  checklist.setChartCandles(allCandles, candlesReady ? loadedCandleKey : null);
  applyCandleData();
  if (snapshotView.value) {
    setup2.updateCandles(clipReplay(allCandles),candlesReady&&loadedCandleKey===`${props.symbol}:${props.currentBar}`);
    refreshSessionsInternal();
    refreshEmaInternal();
    refreshRsiInternal();
    refreshRsiDivergenceInternal();
    return;
  }
  refreshPoiZonesInternal();
  refreshLiquidityInternal();
  refreshDailyPivotsInternal();
  refreshSessionsInternal();
  refreshNewsMarkersInternal();
  refreshTradeMarkersInternal();
  refreshTradeSetupLinksInternal();
  refreshTradeTargetLinksInternal();
  refreshTradeConfirmationLinksInternal();
  refreshInvalidationLinesInternal();
  refreshDrawingsInternal();
  renderTradeSetupsInternal();
  refreshRangesMarkersInternal();
  if (structure) refreshMarketStructureInternal();
  m1Structure.refresh(clipReplay(allCandles));
  setup2.updateCandles(clipReplay(allCandles),candlesReady&&loadedCandleKey===`${props.symbol}:${props.currentBar}`);
  refreshEmaInternal();
  refreshRsiInternal();
  refreshRsiDivergenceInternal();
  refreshStructure2Internal();
  activeMetadataSnapshot.value = buildActiveMetadataSnapshotInternal();
}

async function loadInitial({ preserveHistory = false, force = false, structure = true } = {}) {
  // Ein späterer Modus-/Timeframe-Wechsel überholt noch laufende Antworten.
  const seq = ++loadInitialFetchSeq;
  snapshotCandleState.value = 'loading';
  snapshotCandleError.value = '';
  const key = `${props.symbol}:${props.currentBar}`;
  const keepHistory = preserveHistory && candlesReady && loadedCandleKey === key;
  if (!keepHistory) candlesReady = false;
  try {
    const linked=snapshotView.value?await setup2.waitForLinkedSnapshot():null;
    if(!chart||seq!==loadInitialFetchSeq)return false;
    // Fester count (INITIAL_CANDLE_COUNT) reicht "bis jetzt" gerechnet nicht bei jedem Timeframe
    // gleich weit zurück (1000 M5-Kerzen ~3,5 Tage, 1000 H1-Kerzen ~41 Tage) — ohne replayToMs()
    // würde ein TF-Wechsel während eines weit zurückliegenden Replays (z.B. 1h -> M5) einen leeren
    // Kerzenbereich laden, der nach clipReplay komplett verschwindet (siehe Chat 2026-07-19: "1h
    // auf M5 gewechselt und sehe keinen Chart").
    const toMs = replayToMs(props.currentBar);
    const count = linked ? snapshotChartCandleCount({...linked.snapshot,entrySnapshots:linked.snapshots}, props.currentBar,
      INITIAL_CANDLE_COUNT,props.replayUntil ?? linked.snapshot.knownAt) : INITIAL_CANDLE_COUNT;
    const candles = force
      ? await fetchInitialForexCandles(props.symbol, props.currentBar, count, toMs)
      : await fetchCandlesCached(
          fetchInitialForexCandles,
          props.symbol,
          props.currentBar,
          count,
          toMs,
          snapshotView.value ? barSecondsFor(props.currentBar) * 20 : REPLAY_LOOKAHEAD_SEC,
        );
    if (!chart || seq !== loadInitialFetchSeq) return false;
    if (snapshotView.value && !candles.length) throw new Error('Für diesen Zeitraum sind keine Chartkerzen verfügbar.');
    const viewport = keepHistory ? chart.timeScale().getVisibleLogicalRange() : null;
    const firstTime = allCandles[0]?.time;
    allCandles = keepHistory ? mergeCandles(allCandles, candles) : candles;
    loadedCandleKey = key;
    candlesReady = true;
    if (!keepHistory) {
      reachedHistoryStart = false;
      liveHistoryConfirmed = false;
      showLiveHistoryConfirm.value = false;
      showLoadOlderButton.value = false;
    }
    refreshChart({ structure });
    if (viewport) {
      const offset = Math.max(0, allCandles.findIndex((c) => c.time === firstTime));
      chart.timeScale().setVisibleLogicalRange({ from: viewport.from + offset, to: viewport.to + offset });
    }
    markSuccess();
    snapshotCandleState.value = 'ready';
    return true;
  } catch (err) {
    if (seq === loadInitialFetchSeq) { snapshotCandleState.value = 'error';snapshotCandleError.value = err.message; }
    console.error("Kerzen-Update fehlgeschlagen:", err);
    return false;
  }
}

// Rückgabewert (true/false) treibt den Kurz-Retry in scheduleNextPoll unten — bis 2026-08-07
// wurde jeder Fehler hier nur geloggt, der nächste Versuch lief dann erst beim NÄCHSTEN
// Kerzenschluss (bei M5 also bis zu 5min später). Bug-Report Philip: "M5 Candle um 13:00 noch
// nicht da" 1-2min nach dem eigentlichen Schluss — ein einzelner fehlgeschlagener Poll (z.B. durch
// die cTrader-Latenz-Ausreißer, siehe _shared/ctrader/client.ts) ließ den Chart dadurch bis zu
// eine ganze Kerze lang auf altem Stand hängen, statt es zeitnah nochmal zu versuchen.
async function pollRecent() {
  // Im Replay-Modus bringt ein Update auf die echte "jetzt"-Kerze nichts (wird von clipReplay()
  // ohnehin weggefiltert) — kostet aber trotzdem einen Twelve-Data-Request im Hintergrund, egal ob
  // gerade "+1 Kerze" geklickt wird oder nicht (Bug-Report Philip 2026-07-23: 429 beim Replay-
  // Klicken). Timer läuft trotzdem weiter (siehe scheduleNextPoll) — Live-Updates springen beim
  // Verlassen des Replays automatisch wieder an, ohne dass hier extra gestartet/gestoppt werden muss.
  if (props.replayUntil != null) return true;
  // Bar-Mismatch-Guard (Bug-Report Philip 2026-07-19: "1h -> M5 -> wieder 1h, Chart zeigt nur noch
  // M5-Kerzen"): läuft der Poll-Timer kurz vor einem TF-Wechsel an, kommt die Antwort ggf. erst
  // NACH dem Wechsel zurück und würde sonst Kerzen des ALTEN Timeframes einmischen. loadInitialFetchSeq
  // zählt bei jedem echten Neu-Laden von allCandles hoch — eine Antwort für einen inzwischen
  // überholten Stand wird verworfen.
  const seq = loadInitialFetchSeq;
  try {
    const recent = await fetchRecentForexCandles(props.symbol, props.currentBar, RECENT_PAGE_SIZE);
    if (seq !== loadInitialFetchSeq) return true; // inzwischen überholt, siehe oben — kein Fehler, einfach nichts zu tun
    allCandles = mergeRecent(allCandles, recent);
    refreshChart();
    markSuccess();
    return true;
  } catch (err) {
    console.error("Kerzen-Update fehlgeschlagen:", err);
    return false;
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Generischer Kurz-Retry für die Forex-Poller (pollRecent/loadRangesCandles/loadTradeSetupM5) —
// ein Fehlschlag wurde sonst nur geloggt, der nächste Versuch lief erst beim NÄCHSTEN
// Kerzenschluss. Bug-Report Philip 2026-08-07: cTraders Demo-Server hatte eine mehrminütige
// Verbindungs-Flaute, 8 Retries/~2min decken das ab, ohne unbegrenzt weiterzuhämmern — danach
// übernimmt wieder der reguläre Poll. Bricht sofort ab bei Unmount/Replay-Wechsel.
async function withPollRetries(loadFn) {
  for (let attempt = 0; attempt <= POLL_MAX_RETRIES; attempt++) {
    if (!chart || props.replayUntil != null) return;
    if (await loadFn()) return;
    if (attempt < POLL_MAX_RETRIES) await sleep(POLL_RETRY_DELAY_MS);
  }
}

// Das Archiv enthält nur geschlossene Kerzen. Regelmäßiges Nachlesen holt verspätete
// Uploads nach und funktioniert auch bei nativen FXCM-H4/D1-Grenzen.
function scheduleNextPoll() {
  clearTimeout(pollTimer);
  const delay = nextCandlePollDelay(props.currentBar);
  pollTimer = setTimeout(async () => {
    if (!m5ClockEnabled()) await withPollRetries(pollRecent);
    if (chart) scheduleNextPoll(); // Komponente könnte während des awaits unmounted worden sein
  }, delay);
}

onMounted(() => {
  ({ chart, candleSeries } = createPriceChart(chartContainerRef.value, props.symbol));

  // EMA-Serien + RSI-Panel-Lifecycle leben in usePriceChartRsi.js (Phase 6b) — legt hier die
  // EMA-Serien an (RSI-Series+Pane erst bei Bedarf, siehe refreshRsiInternal/priceChartRsi.refreshRsi).
  priceChartRsi.create(chart, candleSeries);
  priceChartStructure2.create(chart, refreshStructure2Internal, candleSeries);
  createDrawings(chart, candleSeries,chartContainerRef.value);
  targetDrawing.create(chart,candleSeries,chartContainerRef.value);
  brokerPositionDrawing.create(candleSeries);
  createMarketStructure(chart, candleSeries);
  m1Structure.create(candleSeries);
  setup2.create(chart,candleSeries);
  createTradeSetupDrawing(candleSeries);
  createLiquidity(candleSeries);
  createDailyPivots(candleSeries);

  // Mess-Modus (Philip 2026-09-23): zwei freie Klicks -> Strecke. Klick und Live-Vorschau gehen
  // durch dieselbe Umrechnung, damit die Vorschau exakt das zeigt, was der Klick dann festhält.
  function measurePointAt(x, y) {
    const price = candleSeries.coordinateToPrice(y);
    const time = chart.timeScale().coordinateToTime(x);
    return price == null || time == null ? null : { time, price };
  }

  function measureClick(param) {
    const point = measurePointAt(param.point.x, param.point.y);
    if (!point) return;
    if (!measureStartPoint) {
      measureStartPoint = point;
      return;
    }
    emit("measure-done", { from: measureStartPoint, to: point });
    measureStartPoint = null;
    // Vorschau sofort weg, statt bis zum Rückkehren der gespeicherten Zeile stehenzubleiben.
    measurePreview = null;
    refreshDrawingsInternal();
  }

  chart.subscribeClick((param) => {
    if (!param.point) return;
    if(ideaDrawing.click(param))return;
    if (props.measureModeActive) {
      measureClick(param);
      return;
    }
    if (!props.tradeModeActive) return;
    if(props.journalTpSelection){
      const result=journalTpPicker.select(param.time,candleSeries.coordinateToPrice(param.point.y));
      if(result)emit('select-journal-tp',result);
      return;
    }
    if(props.entryFvgSelection){
      const result=entryFvgPicker.select(param.time,candleSeries.coordinateToPrice(param.point.y));
      if(result)emit('select-entry-fvg',result);
      return;
    }
    // Ziel-Modus (Chat 2026-07-27/28): Klick auf ein Pivot (Linie) oder eine OB-Zone (Box) -> ans
    // Dashboard durchreichen, das den Preis als Target zum gerade "scharfen" Trade hinzufügt.
    // Eigener Modus statt einfach zusätzlich zum Setup-Klick zu testen, damit ein Klick nie
    // mehrdeutig ist (Setup-OB-Box vs. Ziel-Pivot/-OB könnten sich sonst überlappen).
    if (props.targetModeActive) {
      // Fib-Tick im Zusatzargument- ODER Anti-Confluence-Modus prüfen (siehe confluenceModeActive-/
      // antiConfluenceModeActive-Kommentar oben) — zuerst, weil er eine feinere Toleranz hat und
      // sonst evtl. von einer überlappenden Liquiditäts-Linie verdeckt würde.
      const fib = (props.confluenceModeActive || props.antiConfluenceModeActive) && findClickedFibLevel(param);
      if (fib) {
        emit("select-target", fib);
        return;
      }
      // RSI-Divergenz als Bestätigung oder Anti-Confluence, vor findClickedTarget geprüft — sonst
      // würde ein Klick auf den Divergenz-Konnektor evtl. eine darunter liegende LQ-Linie/OB-Zone treffen.
      const divergence = (props.confirmationModeActive || props.antiConfluenceModeActive) && findClickedDivergence(param);
      if (divergence) {
        emit("select-target", divergence);
        return;
      }
      // Ganzes Trade-Setup (LS+OB, evtl. PP) anklicken -> alle Teile auf einmal als Bestätigungen
      // übernehmen (Chat 2026-07-31: "ich kann leider kein Short-Setup anklicken ... LS und OB
      // sollen als Bestätigung aufgenommen werden, PP als Stop-Loss") — NUR im Bestätigungs-Modus,
      // nicht im reinen Ziel-Modus (ein ganzes Setup als "Target" ergibt keinen Sinn, ein Ziel ist
      // ein einzelner Preis). Vor findClickedTarget geprüft, weil die Setup-OB-Box i.d.R. dieselbe
      // Fläche wie eine generische OB-Zone überdeckt — sonst würde nie das Setup, nur das einzelne
      // Near-Edge-Target treffen.
      const setup = props.confirmationModeActive && findClickedSetup(param);
      const dob=props.confirmationModeActive&&doubleOrderBlocks.hit(param.point);
      if(dob){emit('select-double-order-block',dob);return;}
      if (setup) {
        emit("select-setup-confirmations", setup);
        return;
      }
      const target = findClickedChartObject(param.point) ?? findClickedTarget(param);
      if (target) emit("select-target", target);
    }
    // Ein Trade-Modus OHNE scharfe Aktion gibt es nicht mehr (Dashboard.vue: armChartClick setzt
    // beides zusammen), deshalb auch kein Zweig mehr dahinter — der frühere "OB-Box anklicken ->
    // Trade-übernehmen-Dialog" ist am 23.09.2026 entfallen, alles läuft über die TSC.
  });

  // Kandidaten-Aufbau/Dedupe + der Boolean-Check leben in priceChartHitTest.js (samt Bug-Historie
  // als Kommentar + Testfälle, siehe test/priceChartHitTest.test.js) — hier nur noch das Bündeln
  // der aktuellen Primitive-Arrays, die PriceChart.vue selbst führt.
  function pinPrimitivesBag() {
    return {
      tradePrimitives,
      orderBlockPrimitives:[...orderBlockPrimitives,...setup2.pinOrderBlockPrimitives()],
      liquidityPrimitives,
      tradeSetupLinkPrimitives,
      tradeConfirmationLinkPrimitives,
      divergencePrimitives: priceChartRsi.divergencePriceLinePrimitives,
      tscSetupPrimitives,
      chartObjectSources: chartObjectPinSources,
    };
  }
  function findNearbyPinCandidates(x, y) {
    return findNearbyPinCandidatesPure(x,y,{...pinPrimitivesBag(),doubleOrderBlockCandidates:doubleOrderBlocks.pinCandidates(x,y)}, {symbol:props.symbol,currentBar:props.currentBar});
  }
  function hasNearbyPinCandidate(x, y) {
    return doubleOrderBlocks.hasPinCandidate(x,y)||hasNearbyPinCandidatePure(x,y,pinPrimitivesBag());
  }

  // Rechtsklick -> Pin-Kontextmenü. lightweight-charts hat kein natives Rechtsklick-Event, daher ein
  // normaler DOM-Listener. Koordinaten-Umrechnung exakt wie in claudeCalloutTick (chartContainerRef
  // per getBoundingClientRect() als lokaler Ursprung, derselbe Pixel-Raum wie *Primitive.distanceTo).
  // preventDefault() NUR bei mindestens einem Treffer, sonst bleibt das native Browser-Menü an.
  pinContextMenuHandler = (event) => {
    const rect = chartContainerRef.value.getBoundingClientRect();
    const candidates = findNearbyPinCandidates(event.clientX - rect.left, event.clientY - rect.top);
    if (candidates.length === 0) return;
    event.preventDefault();
    emit("pin-context-menu", { candidates, x: event.clientX, y: event.clientY });
  };
  chartContainerRef.value?.addEventListener("contextmenu", pinContextMenuHandler);

  // Cursor-Feedback (Trade-Modus UND Pin) — EIN einziger roher mousemove-Listener statt zwei
  // getrennter. Bug-Report Philip 2026-08-01 "Cursor bleibt immer normal": chart.subscribeCrosshairMove
  // feuerte als zweiter, unabhängiger Listener bei JEDER Mausbewegung und überschrieb den gerade per
  // Pin-Hittest gesetzten Cursor jedes Frame wieder. EIN Listener, EINE Entscheidung pro Bewegung
  // behebt das strukturell — findClickedSetup/-FibLevel/-Target lesen nur param.point, ein
  // synthetisches { point: { x, y } } reicht ihnen also.
  pinCursorHandler = (event) => {
    if (!chartContainerRef.value) return;
    const rect = chartContainerRef.value.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    doubleOrderBlocks.hover({x,y});
    lsReactionHoverDetails.value=tradeSetupSourceDetails(findClickedSetup({point:{x,y}}),props.symbol);
    const targetCursor=targetDrawing.cursorAt(x,y);
    if(targetCursor){chartContainerRef.value.style.cursor=targetCursor;return;}
    ideaDrawing.move({x,y});
    if(ideaDrawing.active.value){chartContainerRef.value.style.cursor="crosshair";return;}
    if (props.measureModeActive) {
      chartContainerRef.value.style.cursor = "crosshair";
      if (measureStartPoint) {
        const point = measurePointAt(x, y);
        measurePreview = point ? measureDrawing(measureStartPoint, point, props.symbol).annotations[0] : null;
        refreshDrawingsInternal();
      }
      return;
    }
    if(props.entryFvgSelection||props.journalTpSelection){
      const picker=props.journalTpSelection?journalTpPicker:entryFvgPicker;
      const hit=picker.select(chart.timeScale().coordinateToTime(x),candleSeries.coordinateToPrice(y));
      chartContainerRef.value.style.cursor=hit?'pointer':'';return;
    }
    if (props.targetModeActive) {
      const point = { point: { x, y } };
      const hit =
        ((props.confluenceModeActive || props.antiConfluenceModeActive) && findClickedFibLevel(point)) ||
        ((props.confirmationModeActive || props.antiConfluenceModeActive) && findClickedDivergence(point)) ||
        (props.confirmationModeActive && doubleOrderBlocks.hit(point.point)) ||
        (props.confirmationModeActive && findClickedSetup(point)) ||
        hasChartObjectPinCandidate(x, y, chartObjectRoleSources, LIQUIDITY_LINE_CLICK_TOLERANCE_PX) ||
        findClickedTarget(point);
      chartContainerRef.value.style.cursor = hit ? "pointer" : "";
      return;
    }
    chartContainerRef.value.style.cursor = hasNearbyPinCandidate(x, y) ? "context-menu" : "";
  };
  chartContainerRef.value?.addEventListener("mousemove", pinCursorHandler);

  resizeObserver = new ResizeObserver((entries) => {
    if (!chart) return; // Resize-Callback kann nach chart.remove() noch nachfeuern
    const { width, height } = entries[0].contentRect;
    // Auch bei horizontal verdrängtem Chart bleibt die Checklist an dessen Höhe gebunden.
    if (height > 0) emit("chart-height-change", height);
    // Bug-Report Philip 2026-07-27: "Preisskala verschwindet regelmäßig beim Verschieben/Ziehen des
    // Browserfensters" — contentRect liefert Sub-Pixel-Floats, lightweight-charts' Preisskala-
    // Layout kollabiert bei bestimmten Zwischenwerten dauerhaft auf 0 Breite. Gerundet auf ganze
    // CSS-Pixel vermeidet das. width/height 0 (Fenster momentan nicht gerendert) ist derselbe
    // Kollaps-Fall, nur anders ausgelöst — resize(0, ...) wird deshalb nicht angewendet.
    const roundedWidth = Math.round(width);
    const roundedHeight = Math.round(height);
    if (roundedWidth <= 0 || roundedHeight <= 0) return;
    chart.resize(roundedWidth, roundedHeight);
    // .chart-container ist flex:1 in .chart-wrapper und dessen einziges layoutrelevantes Kind
    // (alle Geschwister — TSC/Metadaten-Panels — sind position:absolute/fixed) — die
    // beobachtete Höhe entspricht also praktisch exakt der Höhe von .chart-wrapper. Chat
    // 2026-07-30: natives CSS `resize` auf .chart-wrapper (siehe Template/Style unten) mutiert
    // dessen Höhe direkt im DOM: dieser ohnehin schon vorhandene Observer ist der einfachste Weg,
    // das Ergebnis eines Resize-Drags nach localStorage zurückzuschreiben, ohne einen zweiten,
    // eigenen ResizeObserver nur dafür zu brauchen.
    chartWrapperHeight.value = roundedHeight;
  });
  resizeObserver.observe(chartContainerRef.value);

  chart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
    if (!chart || !range || allCandles.length === 0) return;
    updateLoadOlderButtonVisibility(range);
    if (loadingOlder) return;
    if (range.from > LAZY_LOAD_LOGICAL_THRESHOLD) return;
    if (reachedHistoryStart) return;
    loadOlderCandlesNow();
  });

  loadInitial();
  scheduleNextPoll();
  // Bug-Report Philip 2026-08-07 ("signal timed out" ständig): loadInitial() plus loadTradeSetupM5()/
  // startRangesPolling() lösten jede für sich eine EIGENE cTrader-Verbindung im selben Tick aus —
  // mehrere gleichzeitige Handshakes waren der plausibelste Grund für die Timeouts. Fetches laufen
  // unverändert alle sofort los, aber forexCandles.js bündelt sie jetzt zu EINEM Batch-Request.
  loadTradeSetupM5();
  scheduleNextTradeSetupM5Poll();
  if (rangesNeedsData()) startRangesPolling();
});

onUnmounted(() => {
  doubleOrderBlocks.dispose();
  targetDrawing.dispose();
  brokerPositionDrawing.dispose();
  disposeDrawings();
  disposeMarketStructure();
  disposeTradeSetupDrawing();
  disposeLsReaction();
  pinnedChartObjectDrawing.clear(candleSeries);
  disposeLiquidity();
  disposeDailyPivots();
  // scheduleNextPoll/-TradeSetupM5Poll/-RangesPoll nutzen setTimeout statt setInterval
  // (Kerzenschluss-Ausrichtung, siehe dort) -> clearTimeout statt clearInterval.
  clearTimeout(pollTimer);
  clearTimeout(tradeSetupM5PollTimer);
  clearTimeout(rangesPollTimer);
  clearTimeout(replayFetchDebounceTimer);
  resizeObserver?.disconnect();
  if (pinContextMenuHandler) chartContainerRef.value?.removeEventListener("contextmenu", pinContextMenuHandler);
  if (pinCursorHandler) chartContainerRef.value?.removeEventListener("mousemove", pinCursorHandler);
  chart?.remove();
  // Nullen, damit noch laufende Async-Loads (loadInitial/pollRecent) beim Abschluss
  // per Guard erkennen, dass der Chart schon disposed ist, statt lightweight-charts'
  // "Object is disposed" auszulösen.
  chart = null;
  lsReactionLevels.clear();
  candleSeries = null;
  priceChartRsi.dispose();
  priceChartStructure2.dispose();
});

watch(() => props.currentBar, () => {
  // Nur die Zeichenfläche wechselt; identische H1/M5-Arbeit läuft koalesziert weiter.
  invalidateStructureRendering();
  loadInitial();
  scheduleNextPoll(); // neuer Timeframe -> neue Kerzenschluss-Taktung, siehe dort
});
watch([() => props.trades, () => props.showTrades, () => props.tscRange], () => {
  refreshTradeMarkersInternal();
  refreshTradeSetupLinksInternal();
  refreshTradeTargetLinksInternal();
  refreshTradeConfirmationLinksInternal();
  refreshInvalidationLinesInternal();
});
// Eigener, schlanker Watch statt im obigen Trades-Watch mitzulaufen — Hover feuert pro
// Mausbewegung, soll aber NUR die Marker neu zeichnen, nicht auch noch Setup-/Target-/
// Confirmation-Links und Invalidation-Linien jedes Mal mit neu berechnen.
watch(() => props.hoveredTradeId, refreshTradeMarkersInternal);
watch(() => props.pinTradeIds, refreshTradeMarkersInternal);
watch(setup2.selected, snapshot => {
  if (snapshotView.value && snapshot && snapshotCandleState.value!=='loading' && snapshotChartCandleCount(snapshot, props.currentBar, INITIAL_CANDLE_COUNT,checklist.evaluationTime()) > allCandles.length) {
    void loadInitial({ preserveHistory: true });
  }
});
watch(() => props.pinObZoneKeys, refreshPoiZonesInternal);
watch(() => props.pinTradeSetupIds, refreshTradeSetupLinksInternal);
watch(() => props.pinTradeConfirmationIds, refreshTradeConfirmationLinksInternal);
watch(() => props.pinLiquidityLevelKeys, refreshLiquidityInternal);
watch(() => props.pinnedChartObjects, refreshPinnedChartObjects);
watch(() => props.hoveredChartObjectId, applyChartObjectHover);
// Verknüpfen/Lösen einer Journal-Rolle ändert nur das LABEL des Levels, nicht die
// Level-Menge selbst — ohne diesen Watch bliebe es bis zum nächsten Refresh unbeschriftet.
watch(() => props.journalLiquidityCategories, refreshLiquidityInternal);
watch(() => props.invalidationLiquidityKeys, refreshLiquidityInternal);
watch(() => props.pinRsiDivergenceKeys, refreshRsiDivergenceInternal);
// Pin-Panel-Hover (Chat 2026-08-18) — dieselben Refresh-Funktionen wie die dauerhaften pin*Keys/
// pin*Ids-Watches oben, nur für die zusätzliche Auswahl-Hervorhebung.
watch(() => props.hoveredPinObZoneKey, refreshPoiZonesInternal);
watch(() => props.hoveredPinTradeSetupId, ()=>{refreshTradeSetupLinksInternal();renderTradeSetupsInternal();});
// Hover kippt nur den Halo der stehenden Primitives, kein Neuaufbau (siehe chartSelectionHalo.js).
watch([() => props.hoveredPinTradeConfirmationId, () => props.hoveredInvalidationRangeId], () =>
  applySelectionHalo(tradeConfirmationLinkPrimitives, (p) => isTradeConfirmationSelected(haloItemOf.get(p))),
);
watch(() => props.hoveredTradeTargetId, () => applySelectionHalo(tradeTargetLinkPrimitives, (p) => isTradeTargetSelected(haloItemOf.get(p))));
watch(() => props.hoveredPinLiquidityLevelKey, refreshLiquidityInternal);
watch(() => props.hoveredPinRsiDivergenceKey, refreshRsiDivergenceInternal);
// Direkt-Rendering gepinnter Objekte (Chat 2026-08-18, Task "Pin-Kontext: gepinnte Objekte direkt
// rendern") — dieselben Refresh-Funktionen wie die zugehörigen pin*Keys/hoveredPin*-Watches oben.
watch(() => props.pinnedObZones, refreshPoiZonesInternal);
watch(() => props.pinnedLiquidityLevels, refreshLiquidityInternal);
watch(() => props.pinnedTradeSetups, refreshTradeSetupLinksInternal);
watch(() => props.pinnedRsiDivergences, refreshRsiDivergenceInternal);
watch(() => props.annotations, refreshDrawingsInternal);
// M5/1H/4H unabhängig an-/ausschaltbar (Chat 2026-07-30) — siehe collectObsZones. Seit Punkt 7 der
// ob_zones-Konsolidierung (2026-08-22) kommen 1H/4H per DB-Read (dbObZones-Prop, in Dashboard.vue
// gepollt), brauchen also keine eigene Poll-Pipeline/Kerzen-Abhängigkeit mehr — nur M5 läuft weiter
// live auf tradeSetupM5Candles, das ohnehin immer geladen ist. Alle drei Toggles daher einheitlich
// nur ein Neuzeichnen.
watch(() => props.showObs1h, refreshPoiZonesInternal);
watch(() => props.showObs15m, refreshPoiZonesInternal);
watch(() => props.showObs4h, refreshPoiZonesInternal);
watch(() => props.showObsM1, refreshPoiZonesInternal);
watch(() => props.showObsM5, refreshPoiZonesInternal);
watch(()=>props.showDoubleOrderBlocks,()=>doubleOrderBlocks.refresh());
watch(()=>props.dobTrade,renderDobTradeOverlay);
watch(()=>[props.dobPositions,props.showTradeSetups],dobPositions.refresh,{deep:true});
watch(() => props.dbObZones, refreshPoiZonesInternal);
watch(() => props.showHistoricalObs, refreshPoiZonesInternal);
watch(() => [props.showLiquidity, props.showPivotSweeps, props.showObSweeps, props.showLiquidity2], refreshLiquidityInternal);
watch(() => props.dbLiquidityLevelsHtf, refreshLiquidityInternal);
watch(() => props.dbDailyPivots, refreshDailyPivotsInternal);
watch(() => props.showLiquidityDebug, () => {
  refreshLiquidityInternal();
  refreshRangesMarkersInternal();
  refreshM5StructureInternal();
  renderTradeSetupsInternal();
  refreshTradeMarkersInternal();
});
watch(() => props.showTradeSetups, () => {
  // showTradeSetups zählt seit Chat 2026-07-28 mit in rangesNeedsData() (computeTradeSetups()
  // braucht marketStructureState.value für die H1-Level, siehe collectStructureLqLevels) -> Polling-
  // Zustand neu bewerten, genau wie beim showTradeSetupCockpit-Watcher unten.
  refreshRangesPollingState();
  renderTradeSetupsInternal();
  refreshTradeMarkersInternal();
  refreshTradeSetupLinksInternal();
  refreshTradeTargetLinksInternal();
  refreshTradeConfirmationLinksInternal();
  refreshInvalidationLinesInternal();
});
watch(() => props.tradeSetupHistoryCount, () => {
  computeTradeSetupsInternal();
  renderTradeSetupsInternal();
});
// Neuer DB-Poll-Stand geht in die Erkennung ein (Mischen, siehe computeTradeSetups) — deshalb
// anders als bei dbObZones nicht nur ein Neuzeichnen.
watch(() => props.dbTradeSetups, () => {
  computeTradeSetupsInternal();
  renderTradeSetupsInternal();
});
// Nur Re-Render, kein computeTradeSetups() — currentTradeSetups bleibt unabhängig von diesem
// Toggle vollständig (siehe computeTradeSetups), die TSC-Karte bekommt also KEIN eigenes
// Refresh hier (sie ignoriert diesen Toggle bewusst, siehe Chat 2026-07-19).
watch([() => props.showTradeSetupsLong, () => props.showTradeSetupsShort, () => props.showLsReactionLevels, () => props.showRScale, () => props.showPipScale], renderTradeSetupsInternal);
watch(() => props.showRanges, () => {
  refreshRangesPollingState();
  refreshRangesMarkersInternal(); // sofort reagieren, nicht erst beim nächsten refreshChart()
  refreshMarketStructureInternal();
});
watch(() => props.showRangesMetadata, refreshRangesPollingState);
watch(() => props.showTradeSetup2, (on) => {refreshRangesPollingState();if(on)loadTradeSetupM5();});
// Lookback-Änderung braucht mehr/weniger H1-Historie -> neu fetchen, aber nur solange mindestens
// einer der beiden Ranges-Toggles überhaupt an ist (sonst reicht es, beim nächsten Einschalten
// frisch zu laden).
watch(() => props.rangesLookbackHours, () => {
  if (rangesNeedsData()) loadRangesCandles();
});
// Eingebettete Periode-2-Erkennung (siehe Chat 2026-07-19): Lookback-Änderung kann das gemeinsame
// Fetch-Fenster (Math.max in loadRangesCandles) vergrößern -> neu fetchen wie bei Periode 5 oben.
// Periode-Änderung selbst braucht dagegen KEINEN Refetch (rangesH1Candles ist schon da) — nur neu
// berechnen, wenn Daten vorhanden sind.
watch(() => props.ranges2LookbackHours, () => {
  if (rangesNeedsData()) loadRangesCandles();
});
// Fixer Startzeitpunkt (siehe computeRangesPivotsFor/loadRangesCandles) — Umschalten des Modus oder
// Ändern des Zeitpunkts braucht denselben Refetch wie eine Lookback-Änderung, aus demselben Grund.
watch([() => props.rangesFixedStartActive, () => props.rangesFixedStartTime], () => {
  if (rangesNeedsData()) loadRangesCandles();
});

// TSC-Fokus endet, sobald der Trade-Modus verlassen wird (Chat 2026-07-27, Philips Wahl unter den
// möglichen Optionen) — ein per Listen-Klick gesetzter Fokus (siehe focusTradeSetup unten) bleibt
// davon unberührt, der hängt nicht am Trade-Modus.
watch(
  () => props.tradeModeActive,
  (active) => {
    if (!active) {
      if (focusedTradeSetup) {
        focusedTradeSetup = null;
        refreshCockpitInternal();
      }
      if (chartContainerRef.value) chartContainerRef.value.style.cursor = "";
    }
  },
);
// Mess-Modus verlassen verwirft eine halbfertige Messung — sonst würde der erste Klick nach dem
// nächsten Einschalten unerwartet eine Strecke zum alten Startpunkt ziehen.
watch(
  () => props.measureModeActive,
  (active) => {
    if (!active) {
      measureStartPoint = null;
      measurePreview = null;
      refreshDrawingsInternal();
      if (chartContainerRef.value) chartContainerRef.value.style.cursor = "";
    }
  },
);
watch(() => props.showM5Structure, () => {
  refreshRangesPollingState();
  refreshM5StructureInternal();
});
watch(() => props.showM1Structure, refreshRangesPollingState);
watch([() => props.m5StructurePeriod, () => props.m5Structure2Period], () => {
  refreshM5StructureInternal();computeTradeSetupsInternal();renderTradeSetupsInternal();refreshCockpitInternal();
});
watch([() => props.rangesPeriod, () => props.ranges2Period], () => {
  if (getRangesH1Candles().length > 0) refreshRangesInternal();
});
// Braucht trendAnalysisM5Candles (siehe loadTradeSetupM5) -> beim Einschalten fehlt sie evtl. noch,
// dann einmal nachladen; beim Ausschalten reicht refreshEmaInternal (blendet aus, kein Neu-Fetch
// nötig). Nur der M5-Poller, H1 hat mit EMA nichts zu tun.
watch(() => props.showEma, (on) => {
  if (on && !snapshotView.value && getTrendAnalysisM5Candles().length === 0) loadTradeSetupM5();
  else refreshEmaInternal();
});
// RSI braucht keinen Nachlade-Zweig wie EMA oben — läuft auf allCandles, das für den Chart selbst
// ohnehin immer schon geladen ist.
watch(() => props.showRsi, () => {
  refreshRsiInternal();
  refreshRsiDivergenceInternal(); // showRsi aus -> rsiSeries verschwindet, Divergenz-Linien müssen mit
});
watch(() => props.showRsiDivergence, refreshRsiDivergenceInternal);
watch(() => [props.showStructure2, props.showH4Analyse, props.showH4Pivots, props.showH4Zigzag, props.showH4Protected, props.showH4Choch, props.showH4Trend], refreshStructure2Internal);
watch(() => props.showRsiDivergenceHistory, refreshRsiDivergenceInternal);
watch(() => props.rsiDivergenceHistoryCount, refreshRsiDivergenceInternal);
watch(() => props.showRsiDivergenceOutcomeDebug, refreshRsiDivergenceInternal);
watch(() => props.showRsiDivergenceStats, refreshRsiDivergenceInternal);
// showSessions (Toggle) UND der sessions-Store selbst (Hinzufügen/Editieren/Löschen in
// SessionsModal.vue, deep weil Label/Zeiten/Farbe direkt auf den reactive-Objekten mutiert werden,
// kein splice/push) sollen beide sofort neu zeichnen, nicht erst beim nächsten refreshChart()-Zyklus.
watch(() => props.showSessions, refreshSessionsInternal);
watch(sessions, refreshSessionsInternal, { deep: true });
// showNews (Toggle) UND der newsEvents-Store selbst (async-Fetch beim Modul-Laden, siehe
// newsEvents.js) sollen beide sofort neu zeichnen, nicht erst beim nächsten refreshChart()-Zyklus —
// sonst blieben die Marker leer, falls der Fetch erst NACH dem ersten refreshChart() ankommt.
watch(() => props.showNews, refreshNewsMarkersInternal);
watch(newsEvents, refreshNewsMarkersInternal, { deep: true });
watch(() => props.showTradeSetupCockpit, () => {
  // showTradeSetupCockpit zählt seit Chat 2026-07-19 mit in rangesNeedsData() (TSC braucht den
  // H1-Range-State immer, auch ohne Trend-Toggle) -> Polling-Zustand neu bewerten, genau wie beim
  // showRanges/showRangesMetadata-Watcher oben.
  refreshRangesPollingState();
  refreshCockpitInternal();
  // Bug-Report Philip 2026-08-27: die TSC-OB-Bestätigungsbox blieb nach reinem Toggle-Klick stehen
  // bzw. erschien nicht (nur ein voller Reload zeichnete sie einmalig neu, siehe tradeLikeEntries-
  // ForCandles) — dieser Watcher rief bisher nur refreshCockpitInternal() (die alte Callout-Karte)
  // auf, nicht die eigentlichen Ziel-/Bestätigungs-/Marker-Zeichenpfade, die jetzt an
  // showTradeSetupCockpit hängen. Die native Pivot-/Sweep-Hervorhebung (pinnedLiquidityLevels)
  // brauchte das nicht extra, weil sie über einen reaktiven Dashboard.vue-computed läuft.
  refreshTradeMarkersInternal();
  refreshTradeTargetLinksInternal();
  refreshTradeConfirmationLinksInternal();
});
// Debug-Metadaten-Panel: activeMetadataSnapshot ist bewusst KEIN computed() (siehe dort) und muss
// deshalb explizit nachgezogen werden — nicht nur am Ende von refreshChart() (das läuft nicht bei
// jedem einzelnen Toggle-Klick, siehe die spezifischeren Watcher oben), sondern auch direkt beim
// Toggeln einer der hier relevanten Features/beim Öffnen des Panels selbst, damit man nicht erst
// auf den nächsten Poll warten muss. NACH den spezifischeren Watchern oben registriert (Vue führt
// Watcher in Registrierungsreihenfolge aus), damit liquidityMetadata/tradeSetupsMetadata/etc. zu
// diesem Zeitpunkt schon aktualisiert sind.
watch(
  [() => props.showLiquidity, () => props.showTradeSetups, () => props.showTradeSetupCockpit, () => props.showRanges, () => props.showDebugMetadata],
  () => {
    activeMetadataSnapshot.value = buildActiveMetadataSnapshotInternal();
  },
);
// Nur ein expliziter Einzelschritt erhält den Bestand. Live↔Replay und Datumssprünge
// brauchen das Initialfenster; sonst könnte ein alter Live-Bestand als Replay dienen.
let replayFetchDebounceTimer = null;
let pendingReplayStep = null;
watch(() => props.replayUntil, (until, previous) => {
  const singleStep = isPreparedReplayStep(pendingReplayStep, previous, until);
  pendingReplayStep = null;
  cancelMarketStructureCalculation();
  refreshChart({ structure: false });
  // Zusätzliche Indikatorfenster nutzen ihren Replay-Cache. Schnelle Klicks bündeln.
  clearTimeout(replayFetchDebounceTimer);
  if (!singleStep) {
    ++loadInitialFetchSeq;
    candlesReady = false;
  }
  replayFetchDebounceTimer = setTimeout(async () => {
    // Beide Fenster erst gemeinsam anwenden: sonst rechnet M5 einmal mit dem alten H1-Anker.
    await Promise.all([singleStep ? Promise.resolve() : loadInitial({ structure: false }),
      loadTradeSetupM5({ refresh: false }),
      rangesNeedsData() ? loadRangesCandles({ refresh: false }) : Promise.resolve()]);
    if (!chart || props.replayUntil !== until) return;
    refreshRangesInternal();
    refreshChart({ structure: false });
  }, REPLAY_FETCH_DEBOUNCE_MS);
});
// StyleModal (Dashboard.vue) schreibt direkt in den chartColors-Singleton — Serien-OPTIONEN
// (Candles/EMA) werden von refreshChart() nicht angefasst (das setzt nur setData), deshalb
// hier explizit; alle Primitive-basierten Farben (Liquidität/OB/Ranges/Trade-Setups/
// Trade-Marker) lesen chartColors ohnehin live bei jedem Render-Aufruf, ein refreshChart() reicht
// dafür.
watch(
  chartColors,
  () => {
    if (!chart) return;
    candleSeries?.applyOptions({
      upColor: cssColor("candleUp"),
      downColor: cssColor("candleDown"),
      wickUpColor: cssColor("candleUp"),
      wickDownColor: cssColor("candleDown"),
    });
    priceChartRsi.applyColorOptions();
    refreshChart();
  },
  { deep: true },
);
// Analog zum chartColors-Watcher oben, für Linienstärke (Chat 2026-07-25, Style-Modal) — siehe
// chartLineWidths.js. Native Serien-Optionen (EMA/RSI) explizit, alles Primitive-basierte über
// refreshChart() (liest lineWidth() live bei jedem Render-Aufruf, genau wie cssColor()).
watch(
  chartLineWidths,
  () => {
    if (!chart) return;
    priceChartRsi.applyLineWidthOptions();
    refreshChart();
  },
  { deep: true },
);

// Aus dem früheren defineExpose-jumpToTrade herausgezogen — das RSI-Divergenz-Statistik-Panel will
// auf denselben "auf einen Zeitraum springen"-Mechanismus zurückgreifen, ohne sich selbst über die
// exposeRef aufzurufen. jumpToTrade bleibt als dünner Wrapper für externe Aufrufer bestehen.
// Nachlade-/Verbrück-Algorithmus + Viewport-Berechnung leben in priceChartJumpToTime.js (samt
// Bug-Historie als Testfälle) — hier nur noch der loadingOlder-Guard und die chart-Aufrufe.
async function jumpToTimeRange(entryTime, exitTime) {
  if (!chart) return;
  const barSeconds = barSecondsFor(props.currentBar);
  if (!loadingOlder && !isTimeCovered(allCandles, entryTime, barSeconds)) {
    loadingOlder = true;
    try {
      allCandles = await loadCandlesAroundTrade(
        allCandles,
        entryTime,
        exitTime,
        barSeconds,
        (anchor) => fetchOlderForexCandles(props.symbol, props.currentBar, anchor, FOREX_HISTORY_PAGE_SIZE),
        { bufferBars: JUMP_TARGET_BUFFER_BARS, maxPages: MAX_JUMP_FETCH_PAGES },
      );
      refreshChart();
    } catch (err) {
      console.error("Kerzen für Trade-Sprung laden fehlgeschlagen:", err);
    } finally {
      loadingOlder = false;
    }
  }
  const viewport = computeJumpViewport(clipReplay(allCandles), entryTime, exitTime, chart.timeScale().getVisibleLogicalRange());
  if (viewport) chart.timeScale().setVisibleLogicalRange(viewport);
}

function jumpToDivergence(d) {
  jumpToTimeRange(d.fromTime, d.toTime);
}

defineExpose({
  lastCandleTime,
  async refreshData() {
    if (snapshotView.value) {
      const [candlesLoaded] = await Promise.all([loadInitial({ preserveHistory: true, force: true }), setup2.refresh()]);
      // Erst danach sind beide Datenstände und die erhaltenen logischen Chart-Indizes endgültig.
      if(candlesLoaded && !setup2.error.value)setup2.refocus();
      return candlesLoaded && !setup2.error.value;
    }
    const results = await Promise.all([
      loadInitial({ preserveHistory: true, force: true }),
      loadTradeSetupM5(),
      rangesNeedsData() ? loadRangesCandles() : true,
    ]);
    return results.every(Boolean);
  },
  // Für die TSC-Karte in Dashboard.vue (Chat 2026-08-29) — Dashboard.vue liest das reaktiv über
  // einen eigenen computed (priceChartRef.value?.trendChain), analog zum bereits etablierten
  // Muster, refs über defineExpose auf den public instance zu legen statt einen eigenen Emit-Zyklus
  // für reine Zustands-Weiterreichung zu bauen.
  trendChain,
  // M5-Trend + Reaktion (CHoCH/BOS) fürs TSC, gleiches Muster wie trendChain.
  m5Trend,

  async nextReplayTime(after) {
    if (!candlesReady || loadedCandleKey !== `${props.symbol}:${props.currentBar}`) return null;
    const seq = loadInitialFetchSeq;
    try {
      const candle = await nextReplayCandle(allCandles, after, (time) => fetchNextCandle(props.symbol, props.currentBar, time));
      if (!chart || seq !== loadInitialFetchSeq || !candle) return null;
      allCandles = mergeCandles(allCandles, [candle]);
      pendingReplayStep = { from: after, to: candle.time };
      return candle.time;
    } catch (error) {
      console.error("Nächste Replay-Kerze laden fehlgeschlagen:", error);
      return null;
    }
  },

  // Für den Klick auf eine Zeile in TradesTable.vue (Chat 2026-07-27) — dünner Wrapper, die
  // eigentliche Logik samt Bug-Historie steckt in jumpToTimeRange/priceChartJumpToTime.js.
  async jumpToTrade(entryTime, exitTime) {
    return jumpToTimeRange(entryTime, exitTime);
  },

  // Für den Klick (nicht Hover, siehe hoveredPin*-Props oben) auf eine PinPanel.vue-Zeile
  // (Chat 2026-08-18) — dünner Wrapper wie jumpToTrade/jumpToDivergence, aber generisch für jede
  // Pin-Art: toTimeUnixSec optional (Default = fromTimeUnixSec), da die meisten Pin-Kinds nur EINEN
  // Zeitpunkt haben (Zonen-/Level-Start), nur rsi_divergence hat wie ein Trade zwei (fromTime/toTime).
  async jumpToPin(fromTimeUnixSec, toTimeUnixSec) {
    return jumpToTimeRange(fromTimeUnixSec, toTimeUnixSec ?? fromTimeUnixSec);
  },

  // Für den Klick auf eine Zeile in TradesTable.vue (Chat 2026-07-27: TSC-Fokus soll auch für
  // einen Trade aus der Liste funktionieren, nicht nur für einen frisch im Trade-Modus
  // angeklickten Live-Setup) — Dashboard.vue reicht hier ein bereits ins m5Setup-Format gebrachtes
  // Objekt rein (siehe tradeIntake.js/shapeTradeSetupRow), computeCockpitState liest beide Quellen
  // identisch.
  focusTradeSetup(setup) {
    focusedTradeSetup = setup;
    refreshCockpitInternal();
  },
  clearTradeSetupFocus() {
    focusedTradeSetup = null;
    refreshCockpitInternal();
  },

  // Seit Chat 2026-08-28: der 🔎-Target-Vorschläge-Button sitzt in der TSC-Karte, die jetzt in
  // Dashboard.vue als eigene Sidebar-Spalte lebt (siehe TradeSetupCockpit.vue) — die eigentliche
  // Picker-Logik (Kandidaten sammeln, Chart-Hover-Highlight) bleibt hier, weil sie tief an
  // chart-internen Funktionen hängt (clipReplay, currentPriceEstimate, getCurrentLiquidityLevels,
  // refreshLiquidityInternal/refreshPoiZonesInternal fürs Hover). Dashboard.vue ruft das nur noch
  // per Ref auf, statt es über den jetzt entfallenen tsc-*-Event-Relay zu bekommen.
  openTargetPicker,
  openAntiConfluencePicker,
  clearTradeSetup2Selection:closeTradeSetup2Selection,
});
</script>

<template>
  <div class="chart-wrapper" :style="{ height: chartWrapperHeight + 'px' }">
    <div ref="chartContainerRef" class="chart-container" @mouseleave="lsReactionHoverDetails='' "></div>
    <TradeSetup2Loading v-if="snapshotView && showTradeSetup2" :steps="snapshotSteps" :error="setup2Error || snapshotCandleError"
      @retry="setup2.refresh(); loadInitial()" />
    <TradeSetup2Controls v-if="showTradeSetup2" :positions="setup2Positions" :selected="setup2Selected" :loading="setup2Loading"
      :status="setup2Status" :error="setup2Error" :snapshot-view="snapshotView" :m1-status="setup2.snapshotM1.value.message" :indicator-status="setup2.snapshotIndicators.value.message" @select="setup2.select" @close="closeTradeSetup2Selection" @refresh="setup2.refresh" />
    <M5CandleClock v-if="m5ClockEnabled()" :state="m5Clock" @retry="retryM5Clock" />
    <ChartIndicatorStatusStack :lower-panes-px="lowerPanesPx">
      <M1StructureStatus v-if="showM1Structure && !snapshotView" :status="m1StructureStatus" :symbol="symbol" />
      <DoubleOrderBlockStatus v-if="(showDoubleOrderBlocks || pinnedDoubleOrderBlocks.length) && dobStatus" :status="dobStatus" :details="dobDetails" />
      <DoubleOrderBlockStatus v-if="dobPositionsStatus" :status="dobPositionsStatus" />
      <LsReactionStatus v-if="showTradeSetups && (showTradeSetupsLong || showTradeSetupsShort) && !snapshotView" :status="lsReactionStatus" :details="lsReactionDetails" />
    </ChartIndicatorStatusStack>
    <div v-if="ideaEditingStatus && !ideaDrawing.active.value" class="idea-drawing-controls" role="status">{{ideaEditingStatus}}</div>
    <div v-if="ideaDrawing.active.value" class="idea-drawing-controls" role="status">
      {{ideaDrawing.error.value || 'Idee: Anker → SL → optionales Ziel'}}
      <button v-if="ideaDrawing.points.value.length===2" @click="ideaDrawing.finish()">Ohne TP abschließen</button>
      <button @click="ideaDrawing.reset()">Neu beginnen</button>
    </div>
    <div v-if="goldHistoryError" class="live-history-confirm" role="alert">Gold-Strukturvorlauf konnte nicht vollständig geladen werden. <button @click="reloadGoldHistory">Erneut laden</button></div>
    <div v-if="rangesLoading" class="ranges-loading">
      <span class="ranges-spinner"></span>
      Ranges laden…
    </div>
    <button
      v-if="showLoadOlderButton"
      class="load-older-btn"
      :disabled="loadOlderButtonBusy"
      title="Nachladen der älteren Kerzen ist offenbar hängengeblieben (z.B. cTrader-Timeout) — hier erneut auslösen"
      @click="retryLoadOlderCandles"
    >
      <span v-if="loadOlderButtonBusy" class="ranges-spinner"></span>
      {{ loadOlderButtonBusy ? "lädt…" : "⟲ Ältere Kerzen laden" }}
    </button>
    <div v-if="showLiveHistoryConfirm" class="live-history-confirm">
      <span>{{ isGoldInstrument(symbol) ? 'Gold-Archivgrenze erreicht. Ältere Kerzen sind noch nicht importiert; die Struktur vor diesem Zeitpunkt ist unvollständig.' : 'Archivgrenze erreicht — ältere Kerzen erneut abfragen?' }}</span>
      <button v-if="!isGoldInstrument(symbol)" :disabled="liveHistoryConfirmBusy" @click="confirmLoadLiveHistory">
        <span v-if="liveHistoryConfirmBusy" class="ranges-spinner"></span>
        {{ liveHistoryConfirmBusy ? "lädt…" : "Ja, laden" }}
      </button>
      <button :disabled="liveHistoryConfirmBusy" @click="showLiveHistoryConfirm = false">Abbrechen</button>
    </div>
    <TargetPickerModal
      v-if="targetPickerOpen"
      :instrument="symbol"
      :direction="tscRange?.direction ?? null"
      :liquidity-candidates="targetPickerLiquidityCandidates"
      :ob-candidates="targetPickerObCandidates"
      :current-price="targetPickerCurrentPrice"
      :now-sec="props.replayUntil ?? Math.floor(Date.now() / 1000)"
      @close="
        targetPickerOpen = false;
        targetPickerHoveredLiquidityKey = null;
        targetPickerHoveredObKey = null;
        refreshLiquidityInternal();
        refreshPoiZonesInternal();
      "
      @hover="onTargetPickerHover"
      @select="onTargetPickerSelect"
    />
    <AntiConfluencePickerModal
      v-if="antiConfluencePickerOpen"
      :instrument="symbol"
      :direction="tscRange?.direction ?? null"
      :ob-candidates="antiConfluencePickerObCandidates"
      :sweep-candidates="antiConfluencePickerSweepCandidates"
      :divergence-candidates="antiConfluencePickerDivergenceCandidates"
      :invalidation-ob-candidates="antiConfluencePickerInvalidationObCandidates"
      :current-price="antiConfluencePickerCurrentPrice"
      :now-sec="props.replayUntil ?? Math.floor(Date.now() / 1000)"
      @close="
        antiConfluencePickerOpen = false;
        antiConfluencePickerHoveredLiquidityKey = null;
        antiConfluencePickerHoveredObKey = null;
        refreshLiquidityInternal();
        refreshPoiZonesInternal();
      "
      @hover="onAntiConfluencePickerHover"
      @select="onAntiConfluencePickerSelect"
    />
    <MetadataPanel v-if="showRangesMetadata" title="Structure-Metadaten" @close="emit('close-ranges-metadata')">
      <div class="metadata-subheading-row">
        <h4 class="metadata-subheading">Structure-State</h4>
        <CopyButton :disabled="!marketStructureTree" @click="copyJson('structureState', marketStructureTree)">
          {{ copiedSection === 'structureState' ? '✓ kopiert' : '📋 kopieren' }}
        </CopyButton>
      </div>
      <JsonTree v-if="marketStructureTree" :value="marketStructureTree" />
      <p v-else class="metadata-empty">Kein Structure-State (mind. 2 Pivots nötig).</p>

      <div class="metadata-subheading-row">
        <h4 class="metadata-subheading">Periode {{ rangesPeriod }} (Rohdaten)</h4>
        <CopyButton :disabled="!rangesMetadata" @click="copyJson('period5', rangesMetadata)">
          {{ copiedSection === 'period5' ? '✓ kopiert' : '📋 kopieren' }}
        </CopyButton>
      </div>
      <JsonTree v-if="rangesMetadata" :value="rangesMetadata" />
      <p v-else class="metadata-empty">Keine Ranges-Daten geladen.</p>

      <div class="metadata-subheading-row">
        <h4 class="metadata-subheading">Periode {{ ranges2Period }} (eingebettet, Rohdaten)</h4>
        <CopyButton :disabled="!rangesMetadata2" @click="copyJson('period2', rangesMetadata2)">
          {{ copiedSection === 'period2' ? '✓ kopiert' : '📋 kopieren' }}
        </CopyButton>
      </div>
      <JsonTree v-if="rangesMetadata2" :value="rangesMetadata2" />
      <p v-else class="metadata-empty">Keine Ranges-Daten geladen.</p>
    </MetadataPanel>

    <MetadataPanel v-if="showDebugMetadata" title="Debug-Metadaten" @close="emit('close-debug-metadata')">
      <div class="metadata-subheading-row">
        <h4 class="metadata-subheading">Aktive Features</h4>
        <CopyButton
          :disabled="!hasActiveMetadata"
          title="Kopiert ins Clipboard UND speichert zusätzlich lokal in .debug/metadata.json (nur im Dev-Server) — für sehr lange Daten, die im Chat-Fenster abgeschnitten würden"
          @click="copyJsonAndSaveLocally('debugMetadata', activeMetadataSnapshot)"
        >
          {{ copiedSection === 'debugMetadata' ? '✓ kopiert + gespeichert' : '📋 kopieren + lokal speichern (localhost only!)' }}
        </CopyButton>
      </div>
      <p v-if="!hasActiveMetadata" class="metadata-empty">
        Keine der erfassten Features (Liquidität/Trade-Setups/TSC/Structure) ist gerade angetoggelt.
      </p>
      <JsonTree v-else :value="activeMetadataSnapshot" />
    </MetadataPanel>

    <MetadataPanel
      v-if="showRsiDivergenceStats"
      title="RSI-Divergenz-Statistik"
      :width="900"
      :height="650"
      @close="emit('close-rsi-divergence-stats')"
    >
      <RsiDivergenceStatsPanel
        v-if="rsiDivergenceStatsData"
        :divergences="rsiDivergenceStatsData.divergences"
        :lookback-bars="rsiDivergenceStatsData.lookbackBars"
        :lookforward-bars="rsiDivergenceStatsData.lookforwardBars"
        :instrument="symbol"
        @select="jumpToDivergence"
      />
      <p v-else class="metadata-empty">Kein RSI/Divergenz-Toggle aktiv — "RSI" und "Divergenz" bzw. "Divergenz (Historie)" einschalten.</p>
    </MetadataPanel>
  </div>
</template>

<style scoped>
.idea-drawing-controls{position:absolute;left:12px;bottom:44px;z-index:8;background:#1e222d;border:1px solid #303746;border-radius:4px;padding:8px;font-size:12px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;max-width:calc(100% - 24px)}

.chart-wrapper {
  position: relative;
  /* Vorher flex:1;min-height:0 — teilte sich die Höhe mit .trades-panel (Dashboard.vue) innerhalb
     einer exakt Viewport-hohen (100vh), nie scrollenden Seite (App.vue): je mehr Platz das
     Trades-Panel brauchte, desto weniger blieb für den Chart übrig (Bug-Report Philip 2026-07-30,
     "je mehr Trades in der Liste, desto kleiner wird der Chart"). Zwischenstand war eine feste
     75vh-Höhe; jetzt (Philip: "die allermeisten Trading-Seiten haben unten rechts an der Ecke
     einen Drag-Handler, genau wie beim Metadaten-Modal") natives CSS `resize` statt eigenem
     Maus-Drag-Code — dieselbe resize/overflow-Kombination wie MetadataPanel.vue. Höhe kommt aus
     chartWrapperHeight (Inline-Style, siehe Script), der bestehende ResizeObserver dort schreibt
     das Ergebnis eines Resize-Drags zurück nach localStorage. App.vue lässt die Seite dafür
     wachsen/scrollen (min-height statt height:100vh), statt Chart+Trades-Panel in denselben
     festen Viewport-Raum zu zwingen. .chart-container darunter bleibt flex:1 (füllt diese Höhe
     komplett aus). */
  resize: vertical;
  overflow: hidden;
  min-height: 300px;
  max-height: 90vh;
  display: flex;
}

.chart-container {
  position: relative;
  flex: 1;
  /* Die Canvas-Breite darf das Verkleinern neben der Checklist nicht verhindern. */
  min-width: 0;
  min-height: 0;
}

.metadata-empty {
  margin: 0;
  font-size: 13px;
  color: #787b86;
}

.metadata-subheading {
  margin: 12px 0 6px;
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: #565a64;
}

.metadata-subheading-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.metadata-subheading-row:first-child .metadata-subheading {
  margin-top: 0;
}

.ranges-loading {
  position: absolute;
  z-index: 5;
  top: 12px;
  right: 12px;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 4px;
  background: rgba(30, 34, 45, 0.85);
  color: #d1d4dc;
  font-size: 12px;
  pointer-events: none;
}

.ranges-spinner {
  width: 11px;
  height: 11px;
  border: 2px solid rgba(209, 212, 220, 0.3);
  border-top-color: #d1d4dc;
  border-radius: 50%;
  animation: ranges-spin 0.8s linear infinite;
}

/* Retry-Button für hängengebliebenes Scroll-Back-Nachladen (siehe showLoadOlderButton in
   PriceChart.vue) — links vertikal zentriert, dort wo bei einer Lücke sonst nur leere Fläche auf
   der X-Achse zu sehen ist. */
.load-older-btn {
  position: absolute;
  z-index: 6;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 4px;
  border: 1px solid #2962ff;
  background: rgba(30, 34, 45, 0.9);
  color: #d1d4dc;
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
}

.load-older-btn:hover:not(:disabled) {
  background: #2962ff;
}

.load-older-btn:disabled {
  cursor: default;
  opacity: 0.7;
}

/* Bestätigungs-Banner für einen Live-cTrader-Fetch jenseits des archivierten Zeitraums (Bug-Report
   Philip 2026-08-23: weites Herauszoomen auf 1H fror die App ein, weil das automatisch mehrere
   langsame Live-Fetches am Stück auslöste) — bewusst ROT statt der neutralen Blau-Optik von
   .load-older-btn, damit klar ist, dass hier eine potenziell langsame Aktion bevorsteht, die der
   User aktiv bestätigen muss, statt dass sie automatisch losläuft. Gleiche Position/Ausrichtung
   wie .load-older-btn (schließen sich laut updateLoadOlderButtonVisibility gegenseitig aus). */
.live-history-confirm {
  position: absolute;
  z-index: 6;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  max-width: 260px;
  padding: 10px 12px;
  border-radius: 4px;
  border: 1px solid #ef5350;
  background: rgba(45, 24, 24, 0.95);
  color: #d1d4dc;
  font-size: 12px;
}

.live-history-confirm button {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 4px;
  border: 1px solid #ef5350;
  background: transparent;
  color: #d1d4dc;
  font-size: 12px;
  cursor: pointer;
}

.live-history-confirm button:hover:not(:disabled) {
  background: #ef5350;
}

.live-history-confirm button:disabled {
  cursor: default;
  opacity: 0.7;
}

@keyframes ranges-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
