// Ursprünglich lokale Funktionen in PriceChart.vue, per Refactoring-Task "Sehr große Dateien
// refactoren" (Phase 2, 2026-08-25) hierher verschoben — die tatsächliche OB-Erkennung lebt
// weiterhin in orderBlocks.js, hier nur die Merge-/Filter-/Touch-Logik, die PriceChart.vue bisher
// über Closures (props, allCandles, tradeSetupM5Candles) statt über Parameter berechnet hat.
// Aufrufer bauen dafür ein `ctx`-Objekt ({ m5Candles, dbObZones, symbol, replayUntil, price }) statt
// die Closures direkt zu lesen — dieselben Werte, die vorher aus den PriceChart.vue-internen
// Variablen kamen.
import { detectOrderBlocks, obZoneNaturalKey, orderBlockEndTime } from "./orderBlocks.js";
import { candleTouchesOrderBlock, candlesKnownAt, orderBlockLifecycle } from "./chartTechnik/index.ts";
import { PIP_SIZE } from "./pipConfig.js";
import {isChartOrderBlockTimeframe} from './chartOrderBlockPin.js';
import { obMinimum, strategyDistance } from './instrumentConfig.js';
import { isGoldInstrument } from './chartTechnik/index.ts';
import { isWatchedObTimeframe } from '../supabase/functions/_shared/obTimeframes.js';

// Historische Gold-Boxen enden beim ersten Touch, auch wenn eine spätere Invalidierung endTime ersetzt.
// Zustand aus der Lib: eine Kerze, die die Zone gleich durchsticht, ist Bruch, kein Touch.
export function goldDisplayZone(zone, candles) {
  const { touchedAt, brokenAt } = orderBlockLifecycle(zone, candles, { from: zone.startTime + 1 });
  const end = touchedAt ?? brokenAt;
  return end != null && end <= zone.endTime
    ? { ...zone, touched: touchedAt != null || zone.touched, invalidated: brokenAt != null || zone.invalidated, endTime: end } : zone;
}

export function goldNativeZones(candles, timeframe, replayUntil) {
  const seconds = barSecondsForTimeframeCi(timeframe);
  const closed = candlesKnownAt(candles ?? [], replayUntil, seconds, Math.floor(Date.now() / 1000));
  return detectOrderBlocks(closed, timeframe, false, obMinimum('XAUUSD', timeframe))
    .map(z => ({ ...goldDisplayZone(z, closed), instrument: 'XAUUSD', timeframe }));
}
import { barSecondsForTimeframeCi } from "./timeframes.js";

// Bug-Report Philip 2026-07-31 (Debug-Log bewies es: zone.startTime === zone.endTime): ">="
// ließ die eigene Entstehungs-Kerze des Targets als "Touch" durchgehen, weil deren High/Low die
// Kante ja per Definition selbst berührt (die Kante IST aus dieser Kerze abgeleitet) — endTime
// kollabierte dadurch praktisch immer auf sourceTime, Linie/Box wurden unsichtbar bzw. auf einen
// Punkt zusammengestaucht. ">" schließt die Entstehungs-Kerze aus, sucht nur nach einem SPÄTEREN
// echten Re-Touch.
// Nur für Pivot-Targets (eine einzelne, exakte Preis-Marke auf der GLEICHEN Zeitebene wie die
// gerade angezeigten Kerzen) — für OB-Targets als PRIMÄRER Weg bewusst NICHT verwendet, siehe
// Kommentar bei refreshTradeTargetLinksInternal (PriceChart.vue) (Zeitebenen-Mismatch M5-Kerzen vs.
// 1H/4H-OB). firstCandleTouchRange (direkt darunter) ist trotzdem KEIN Widerspruch dazu — die
// dient dort nur als letzter Fallback, nicht als primäre Quelle.
export function firstCandleTouch(candles, sourceTime, price) {
  const hit = candles.find((c) => c.time > sourceTime && c.low <= price && c.high >= price);
  return hit ? hit.time : null;
}

// Bug-Report Philip 2026-08-07 (OB 1,3466 #29, dealing_range #27 vom 03.08.): eine OB-Box ohne
// touchedTime UND ohne live wiederfindbare Zone (liveObZoneState) zog sich komplett durch den
// Chart bis "jetzt" — die schmale M5-Live-Lookback (~25h, tradeSetupM5Candles,
// Twelve-Data-Rate-Limit-bedingt bewusst eng gehalten) enthält eine 4 Tage alte Zone gar nicht
// mehr, liveObZoneState findet sie darum nie wieder, egal wie oft neu gerendert wird — anders als
// bei firstCandleTouch oben (Bug-Report 2026-07-30) gab es für die Box-Variante bisher GAR KEINEN
// Fallback, der selbst in den bereits geladenen Kerzen nachschaut. Analog zu firstCandleTouch,
// aber für eine Preis-SPANNE (rangeLow/rangeHigh) statt eines einzelnen Preises — dieselbe
// Touch-Definition wie orderBlockDetection.js (low<=top && high>=bottom). Bewusst NUR als
// Fallback NACH liveObZoneState eingesetzt, nicht als Ersatz dafür: `candles` ist hier die gerade
// angezeigte Chart-Zeitebene, die von der tatsächlichen OB-Zeitebene (meist 5M) abweichen kann
// (derselbe Zeitebenen-Mismatch, wegen dem firstCandleTouch oben für OBs nie primär genutzt wird)
// — als letzter Ausweg (Zone nicht mehr live auffindbar) ist eine etwas ungenauere, aber
// tatsächlich endliche Touch-Kerze klar besser als eine für immer bis "jetzt" wachsende Box.
export function firstCandleTouchRange(candles, sourceTime, rangeLow, rangeHigh) {
  const hit = candles.find((c) => c.time > sourceTime && candleTouchesOrderBlock(c, { top: rangeHigh, bottom: rangeLow }));
  return hit ? hit.time : null;
}

// Grundlage für die Pip-Distanz-Eingrenzung (filterDbObZones, computeHtfLiquidityLevels). Immer mit
// den bis zur Replay-Zeit geclippten Kerzen aufrufen: allCandles enthält im Replay Lookahead-Kerzen,
// deren Schlusskurs Zonen ausblendete (XAU 4H-OB 03.03. 11:00, Replay 10.03.: Kurs 4.649 statt ~5.180).
export function currentPriceEstimate(allCandles) {
  return allCandles.length > 0 ? allCandles[allCandles.length - 1].close : null;
}

// Historische Boxen bleiben auch nach Invalidierung sichtbar. Fachliche Auswahlwege
// prüfen invalidated unabhängig davon; ohne Historie bleiben nur offene gültige Zonen.
export function filterHistorical(zones, showHistoricalObs) {
  return showHistoricalObs ? zones : zones.filter((z) => !z.touched && !z.invalidated);
}

// Task "Chart-Objekte: OBs auf kanonische ob_zones-ID konsolidieren", Punkt 9 (Pip-Distanz-
// Eingrenzung): läuft hier client-seitig statt als SQL-WHERE, weil die Kosten bei der hier
// vorliegenden Zeilenzahl ohnehin vernachlässigbar sind (siehe PLAN-chart-objekte-forex.md
// Abschnitt 4a/4b) UND weil "aktueller Preis" für den Vergleich nur hier (im Chart, über die
// gerade geladenen Kerzen) ohne Zusatz-Parameter verfügbar ist — der Chart-seitige Poll in
// obZones.js kennt keinen Preis. 200 Pips von Philip bestätigt (2026-08-22), gilt einheitlich für
// OB-Zonen UND (Punkt 12/13) Liquidity-Level.
export const PIP_RELEVANCE_THRESHOLD = 200 * PIP_SIZE;

// Task "Chart-Objekte: OBs auf kanonische ob_zones-ID konsolidieren", Punkt 7 — 1H/4H kommen aus
// den von poi-watcher persistierten ob_zones statt live über ein fest begrenztes Kerzenfenster
// neu erkannt zu werden (Bug: die alte, inzwischen entfernte 4H-Kerzenladung/das Ranges-Lookback-
// Fenster begrenzten, wie weit zurück eine Zone überhaupt gefunden werden konnte — ältere Zonen
// tauchten nie auf, bis man manuell zurückscrollte). Im Replay zusätzlich auf Zonen bis replayUntil
// beschränkt, damit nicht schon Zonen auftauchen, die "in der Zukunft" (relativ zum Replay-Stand)
// erst entdeckt wurden — analog zum alten filterBtcObsZones-Muster.
export function filterDbObZones(dbObZones, symbol, replayUntil, timeframe, price) {
  const byTf = dbObZones.filter((z) => z.instrument === symbol && z.timeframe === timeframe);
  // startTime ist die MITTLERE der drei FVG-Kerzen, entdeckt wird die Zone erst auf der
  // darauffolgenden — bekannt also mit deren Schluss, 2 Bars nach startTime (dieselbe Herleitung wie
  // firstObFormationTimeAfter im Backend). Ohne den Versatz zeigte der Replay-Chart Zonen, deren
  // eigene Entstehungs-Kerze noch gar nicht gelaufen war.
  const knownAt = (z) => z.startTime + 2 * (barSecondsForTimeframeCi(timeframe) ?? 0);
  const byReplay = replayUntil == null ? byTf : byTf.filter((z) => knownAt(z) <= replayUntil);
  if (price == null) return byReplay;
  const distance = strategyDistance(PIP_RELEVANCE_THRESHOLD, symbol);
  return byReplay.filter((z) => z.bottom - distance <= price && price <= z.top + distance);
}

// Sammelt die Zonen aller AKTIVIERTEN Timeframe-Toggles (Chat 2026-07-30: "Indikatoren > OBs" bekam
// unabhängige M5-/1H-/4H-Checkboxen statt eines einzelnen showOrderBlocks-Schalters, der bisher
// immer nur den gerade angezeigten Chart-Timeframe zeigte). M5 läuft weiterhin live auf Kerzen, die
// ohnehin schon für andere Features geladen werden (m5Candles, bereits clipReplay-gefiltert vom
// Aufrufer) — nur die tatsächlich referenzierte Teilmenge der M5-OBs wird persistiert (siehe
// PLAN-chart-objekte-forex.md Abschnitt 5), das volle M5-Universum bleibt bewusst Live-Recompute.
// XAU 4H/1H ohne Abstandsfilter (Philip, 01.12.): 200 Pips sind bei Gold ~200 $, damit fielen 4H-Ziele
// wie die OBs vom 29.01. schon im März heraus.
const filterPrice = (symbol, timeframe, price) => (isGoldInstrument(symbol) && (timeframe === '4H' || timeframe === '1H') ? null : price);

export function collectObsZones({ showObsM1, m1Candles = [], showObs4h, showObs1h, showObs15m, showObsM5, dbObZones, symbol, replayUntil, price, m5Candles, m5MinGap = obMinimum(symbol, '5m') }) {
  const zones = [];
  if(showObsM1){
    // Über eine Datenlücke ist der OB-Lebenslauf unbekannt; ältere Zonen nicht als weiterhin aktiv ausgeben.
    let start=0;
    for(let i=1;i<m1Candles.length;i++)if(m1Candles[i].time!==m1Candles[i-1].time+60)start=i;
    zones.push(...detectOrderBlocks(m1Candles.slice(start),'1m',true).map(z=>({...z,timeframe:'1M'})));
  }
  if (showObs4h) zones.push(...filterDbObZones(dbObZones, symbol, replayUntil, "4H", filterPrice(symbol, "4H", price)));
  if (showObs1h) zones.push(...filterDbObZones(dbObZones, symbol, replayUntil, "1H", filterPrice(symbol, "1H", price)));
  if (showObs15m) zones.push(...filterDbObZones(dbObZones, symbol, replayUntil, "15M", price));
  if (showObsM5) {
    zones.push(
      ...detectOrderBlocks(m5Candles, "5m", true, m5MinGap)
        .map((z) => ({ ...z, timeframe: "5M" })),
    );
  }
  return zones;
}

// Bug-Report Philip 2026-07-31, dritte Runde zur OB-Target-Box: außerhalb Replay zog sich die Box
// bis "jetzt" durch, weil sie ohne echten Touch einfach bis zur letzten geladenen Kerze reicht —
// Philip will stattdessen exakt dasselbe Verhalten wie die live gezeichneten OB-Zonen (dieselbe
// detectOrderBlocks()-Erkennung auf derselben Zeitebene, nicht nur ein einmaliger Snapshot vom
// Klick-Zeitpunkt). Sucht die Original-Zone anhand ihrer beim Klick festgehaltenen Kanten
// (rangeLow/rangeHigh) in der GERADE aktuellen Zonen-Liste derselben Zeitebene — bewusst
// unabhängig von showObs1h/-4h/-M5 (ein Target soll sichtbar bleiben, auch wenn der zugehörige
// Live-OB-Indikator-Toggle gerade aus ist), deshalb hier direkt filterDbObZones/detectOrderBlocks
// statt collectObsZones. 1H/4H seit Punkt 7 (DB-Read) dieselbe Quelle wie die gezeichneten Zonen
// selbst — sonst könnte eine Target-/Confirmation-Box einen anderen touched/endTime-Stand zeigen
// als die daneben gezeichnete Indikator-Zone.
export function liveObZonesForTimeframe(timeframe, { m1Candles=[], m5Candles, dbObZones, symbol, replayUntil, price }) {
  if(timeframe==='1M')return collectObsZones({showObsM1:true,m1Candles});
  if (timeframe === "5M") return detectOrderBlocks(m5Candles, "5m", true, obMinimum(symbol, '5m'));
  return filterDbObZones(dbObZones, symbol, replayUntil, timeframe, filterPrice(symbol, timeframe, price));
}

export function liveObZoneState(item, ctx) {
  if (item.timeframe == null || item.rangeLow == null || item.rangeHigh == null) return null;
  // Journal-Objekte bleiben auch außerhalb des Indikator-Distanzfilters referenziert.
  // Mit sourceTime reicht eine gleiche Kante: die Session-Kante springt nachträglich (obSessionEdge.js),
  // ältere Journal-Snapshots tragen noch die c2-Kante, die FVG-Seite bleibt gleich.
  const zone = liveObZonesForTimeframe(item.timeframe, { ...ctx, price: null }).find((z) => item.sourceTime == null
    ? z.top === item.rangeHigh && z.bottom === item.rangeLow
    : z.startTime === item.sourceTime && (z.top === item.rangeHigh || z.bottom === item.rangeLow));
  // invalidated mitgeben: sonst zeichnet der Renderer eine gebrochene, nie berührte Zone bis zur letzten Kerze.
  return zone ? { touched: zone.touched, ...(zone.invalidated && { invalidated: true }), endTime: orderBlockEndTime(zone, zone.endTime) } : null;
}

// touched und endTime müssen gemeinsam weitergereicht werden: der Renderer ignoriert endTime
// bei unberührten Zonen. Für M5 bleibt die bisherige Selbstheilung erhalten, weil dessen separates
// Kerzenfenster und alte Journal-Snapshots unvollständig sein können. H1/H4 nutzen das Original.
export function obBoxTouchState(item, candles, ctx) {
  const live = liveObZoneState(item, ctx);
  // DR104: M5-Overlap innerhalb der H4-Entstehung verkürzte nur das Journal-Highlight.
  // H1/H4 übernehmen exakt den Originalzustand; sichtbare Kerzen sind keine Touch-Quelle dafür.
  const isHtf = isWatchedObTimeframe(item.timeframe);
  if (isHtf && live) return live;
  if (item.touchedTime != null) return { touched: true, endTime: item.touchedTime };
  if (isHtf) return { touched: false, endTime: candles.at(-1)?.time ?? item.sourceTime };
  const selfHealed = firstCandleTouchRange(candles, item.sourceTime, item.rangeLow, item.rangeHigh);
  if (live?.touched && selfHealed != null) return { touched: true, endTime: Math.min(live.endTime, selfHealed) };
  if (live?.touched) return { touched: true, endTime: live.endTime };
  if (selfHealed != null) return { touched: true, endTime: selfHealed };
  if (live) return live;
  return { touched: false, endTime: candles[candles.length - 1].time };
}

// Gepinnte Zonen (ob_zone, alle Timeframes inkl. M5) werden zusätzlich zur live erkannten Liste
// gerendert (Task "Pin-Kontext: gepinnte Objekte direkt rendern"), damit ein Pin unabhängig von
// showObsX-Toggles/showHistoricalObs/dem aktuell live neu erkannten Ergebnis trotzdem ein
// Chart-Objekt zum Anheften bekommt. touched===null (nur bei einer M5-ob_zones-Zeile, die nie live
// nachverfolgt wird, siehe Chart.vue: pinnedObZones) wird anhand der aktuell geladenen Kerzen
// self-geheilt (dieselbe firstCandleTouchRange-Technik wie refreshTradeConfirmationLinksInternal)
// — sonst würde eine längst gesweepte M5-OB-Pin-Box für immer als "aktiv" bis "jetzt" gezeichnet.
export function mergePinnedZones(zones, pinnedZones, candles, ctx = null) {
  if (!pinnedZones || pinnedZones.length === 0) return zones;
  const seen = new Set(zones.map((z) => obZoneNaturalKey(z.timeframe, z.dir, z.startTime)));
  const extra = [];
  const sources = new Map();
  for (const pin of pinnedZones) {
    // Pins nutzen dieselben Quellen wie Journal und Indikator, auch bei ausgeschaltetem Toggle.
    let z = pin;
    if (ctx != null) {
      if (!sources.has(pin.timeframe)) sources.set(pin.timeframe,
        liveObZonesForTimeframe(pin.timeframe, { ...ctx, price: null }));
      const original = sources.get(pin.timeframe).find(row =>
        obZoneNaturalKey(pin.timeframe, row.dir, row.startTime)
          === obZoneNaturalKey(pin.timeframe, pin.dir, pin.startTime));
      if (!original && !isChartOrderBlockTimeframe(pin.timeframe)) continue;
      if (original) z = { ...original, timeframe: pin.timeframe };
    }
    const key = obZoneNaturalKey(z.timeframe, z.dir, z.startTime);
    if (seen.has(key)) continue;
    seen.add(key);
    if (z.touched != null) {
      extra.push({ ...z, endTime: z.endTime ?? candles[candles.length - 1]?.time ?? z.startTime });
      continue;
    }
    const { touchedAt, brokenAt } = orderBlockLifecycle(z, candles, { from: z.startTime + 1 });
    extra.push({ ...z, touched: touchedAt != null, invalidated: brokenAt != null,
      endTime: touchedAt ?? brokenAt ?? candles[candles.length - 1]?.time ?? z.startTime });
  }
  return [...zones, ...extra];
}
