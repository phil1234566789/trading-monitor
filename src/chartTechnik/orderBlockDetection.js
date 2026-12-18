// Reine Order-Block-Erkennung, extrahiert aus orderBlocks.js (Chat 2026-08-02) — bewusst OHNE
// jeden Browser-Import, damit dieses Modul auch außerhalb des Browsers (Deno, MCP-Server) direkt
// importierbar ist, ohne chartColors.js/chartZoom.js/chartTimeUtils.js (localStorage/
// import.meta.env) mitzuschleppen. Gleicher Schnitt wie bei liquidity.js → liquidityDetection.js
// (siehe dort/CLAUDE.md "MCP-Server") — orderBlocks.js selbst importiert detectOrderBlocks jetzt
// von hier und re-exportiert es, damit sich an dessen öffentlicher API nichts ändert.
//
// ACHTUNG DRITTE KOPIE (Bug-Report Philip 2026-09-05, beim Fix hier zunächst übersehen): Supabase
// Edge Functions bündeln nur Dateien innerhalb von supabase/functions/, ein Import von hier aus
// dem MCP-Server war deshalb nie möglich — es existiert eine physische Kopie in
// supabase/functions/trading-monitor-mcp/orderBlockDetection.js (von dataExport.ts/
// findTargetCandidates.js/backfillObZones.ts genutzt) UND die typisierte Variante
// supabase/functions/_shared/orderBlocks.ts (von poi-watcher/tradeSetup.ts genutzt). Bei
// Änderungen an der Erkennungslogik selbst IMMER ALLE DREI nachziehen.
import { PIP_SIZE } from "../pipConfig.js";
import { applyPendingEdge, c1EdgeCandidate } from "./obSessionEdge.js";
import { FOREX_MIN_FVG_PIPS } from "../instrumentConfig.js";
import { candleBarSeconds } from "./sessionOccurrences.js";
import { wilderAtrValues } from "./atr.js";

export function candleTouchesOrderBlock(candle, zone) {
  return candle.low <= zone.top && candle.high >= zone.bottom;
}

// Erreichen der ferneren Kante reicht, auch nur mit dem Docht (orderblöcke.md, Kanten-Regel; Philip: „Handbuch“).
export function candleInvalidatesOrderBlock(candle, zone) {
  return zone.dir === 1 ? candle.low <= zone.bottom : candle.high >= zone.top;
}

// „Bei mehreren OBs der hintere“ (Short der obere, Long der untere): c liegt hinter b, wenn seine ferne Kante ferner liegt, bei
// Gleichstand die nahe. sign = Richtung der OBs (1 Long, -1 Short).
export function orderBlockHinter(c, b, sign) {
  const fern = o => (sign === 1 ? o.bottom : o.top), nah = o => (sign === 1 ? o.top : o.bottom);
  return (fern(b) - fern(c)) * sign > 0 || (fern(b) === fern(c) && (nah(b) - nah(c)) * sign > 0);
}

const IRRELEVANT_PCT = 0.05; // Gap kleiner als das wird gar nicht erst als Zone angelegt (HTF: 15m/1h/4h/1D)

// Lower-TF (M1/M3/M5, siehe tv-indikator/src/calculations.pine: capMode=true) hat im Pine-Original
// gar KEINE Mindestgröße (jede positive Lücke bildet eine Zone) — Bug-Report Philip 2026-07-26:
// eine 0,01%-FVG auf M5 wurde von IRRELEVANT_PCT (für HTF gedacht, 0,05%) verschluckt, obwohl sie
// auf M5 durchaus tradebar ist. Statt komplett ohne Minimum (wie im Pine-Original) verlangt Philip
// explizit "mindestens 1 Pip" — ein Pip-Minimum statt Prozent, weil % vom Preis bei GBPUSD/EURUSDs
// enger Range (~1.3) für M5-Lücken viel zu grob ist (0,05% sind hier ~6-7 Pip).
// M5 auf 0,5 Pip abgesenkt (Bug-Report Philip 2026-07-28: eine 0,7-Pip-FVG um 12:30 EURUSD wurde
// vom 1-Pip-Minimum verschluckt) — M1/M3 bleiben bei 1 Pip, da nicht Anlass des Reports.
// M5 auf 0,4 Pip: EURUSD-Short-OB 20.11.2026 10:50 hatte eine 0,4-Pip-FVG (test/lsReactionEurM5SmallFvg).
const LOWER_TF_LABELS = new Set(["1m", "3m", "5m"]);

// Spread Hour (ignored, markIgnoredCandles) gilt bei OBs nur bis M5 (= LOWER_TF_LABELS): dort liegen keine Orders. Ab 15M zählt
// jede Kerze für Entstehung, Touch und Bruch (orderblöcke.md, Spec test/obSpreadHourHtf). Maßgeblich ist der TF des OB.
const SPREAD_HOUR_MAX_OB_SEC = 300;

// HTF (1H/4H) Pip-Minimum NUR für Forex (Bug-Report Philip 2026-07-30: eine 4,5-Pip-1H-FVG bei
// EURUSD wurde von der 0,05%-Prozent-Schwelle verschluckt, ~5,7 Pip bei diesem Kurs nötig) — nicht
// einfach an die Timeframe gehängt wie bei LOWER_TF_LABELS, sondern über ein explizites isForex-Flag
// (historisch: musste früher auch für BTCs ganz anderes Kursniveau unterscheidbar bleiben, siehe
// Git-Historie — heute läuft ausschließlich Forex durch diese Funktion, das Flag bleibt trotzdem
// explizit statt aus der Timeframe abgeleitet, da eine zukünftige Nicht-Forex-Instrument-Zone sonst
// stillschweigend ein für sie bedeutungsloses Pip-Minimum bekäme).
const HTF_FOREX_LABELS = new Set(["15M", "1H", "4H"]);
// 1H von 4 auf 1.5 gesenkt (Bug-Report Philip 2026-08-11: eine 1,5-Pip-1H-FVG bei GBPUSD am 10.08.
// 07:00 wurde vom alten 4-Pip-Minimum verschluckt). 4H von 8 auf 4 gesenkt: 8 Pip lag sogar ueber
// der abgeloesten Prozentschwelle (0,05% sind bei EURUSD ~5,7 Pip) und verschluckte tradebare
// 4H-Zonen, zuletzt eine 6,1-Pip-FVG bei EURUSD. 15M: Startwert zwischen M5 (0,5) und 1H, ungemessen.
// 1H auf 3 Pip (mit 1 Pip verdreifachten sich die DOB-Forex-Trades über die vielen kleinen 1H-POIs), danach auf Philips Wort
// 2 Pip: die 1,3-Pip-FVG vom 20.11. bleibt ohne OB, die 2,3-Pip-FVG vom 30.11. bildet einen (test/orderBlocksForexH1Minimum).
// Werte in FOREX_MIN_FVG_PIPS (src/instrumentConfig.js), damit obMinimum und dieser Default nie auseinanderlaufen.

// Bug-Report Philip 2026-08-11, direkt im Anschluss an die 1,5-Pip-Absenkung oben: genau die Zone,
// die die Absenkung freischalten sollte, blieb trotzdem verschluckt — ihre Gap ist real EXAKT 1,5
// Pip (1.34919 - 1.34904), aber IEEE-754-Rundung liefert 0.00014999999999987246 statt 0.00015, also
// hauchdünn UNTER der ebenfalls float-berechneten Schwelle (1.5 * 0.0001 = 0.00015000000000000001).
// Epsilon statt exaktem >=, damit ein Gap, das auf Pip-Genauigkeit exakt der Schwelle entspricht,
// nicht von Rundungsrauschen ins "nicht relevant" kippt.
const GAP_EPSILON = 1e-9;

// Star-/Session-Kante an c1: siehe _shared/obSessionEdge.js (eine Quelle für alle drei Kopien).

// FVG-Fenster über 4 Kerzen (c0..c2 + cur): bullisch, wenn cur.low über c1.high liegt (Gap),
// bärisch symmetrisch. Zone = C1-Kante bis zur gegenüberliegenden Kante von C2 (inkl. Wick) — siehe
// Pine-Kommentar "HTF-Modus" für die Herleitung. Gilt unverändert für HTF (15m/1h/4h/1D). Lower-TF
// (M1/M3/M5) erweitert seit Bug-Report Philip 2026-07-29 die NICHT-FVG-anknüpfende Kante zusätzlich
// auf den Extremwert über C1+C2+die Kerze davor — "zu eng, direkt auf der erstbesten Kerzen-Range".
//
// timeframe: TIMEFRAMES-Label (siehe timeframes.js, z.B. "5m"/"1H"/"4H") — entscheidet zusammen mit
// isForex, ob eine Pip- oder die Prozent-Mindestgröße gilt. undefined/unbekanntes Label fällt auf
// HTF-Prozent-Verhalten zurück (Altverhalten, falls je ohne Timeframe aufgerufen).
// isForex default true, weil bislang jeder Aufrufer entweder garantiert Forex ist (detectSetupObs,
// die Frontend-Forex-Zweige) oder das Flag explizit selbst setzt (poi-watcher, s.o.).
export function detectOrderBlocks(candles, timeframe, isForex = true, minGapOverride = null) {
  const state=orderBlockState(timeframe,isForex,minGapOverride);
  advanceOrderBlocks(candles,state,3);
  return orderBlockSnapshot(candles,state);
}

// Zonen mit der Geometrie von Anfang an und der Star-/Session-Kante samt Gültigkeitsbeginn (edge: price, knownAt), für Verbraucher, die
// die Kante je Zeitpunkt brauchen (Struktur 2.0, as-of). Dieselbe Erkennung wie detectOrderBlocks; Anwendung: applyPendingEdge.
export function detectOrderBlocksWithEdge(candles, timeframe, isForex = true, minGapOverride = null) {
  const state=orderBlockState(timeframe,isForex,minGapOverride);
  advanceOrderBlocks(candles,state,3);
  return state.zones.map(({dir,startTime,top,bottom,edge})=>(edge
    ? {dir,startTime,top:edge.top,bottom:edge.bottom,edge:{price:edge.price,knownAt:edge.knownAt,drawStartTime:edge.drawStartTime}}
    : {dir,startTime,top,bottom}));
}

// FVG zwischen c1 und c3 (Mitte c2) in Richtung dir (1 bullisch, -1 bärisch), relevant ab der Mindestgröße der OB-Erkennung (minGapAbs aus
// orderBlockState). Einzige FVG-Definition der Lib; Break & Retest prüft den impulsiven Break damit.
export function fvgRelevant(c1, c3, dir, minGapAbs) {
  const gap = dir > 0 ? c3.low - c1.high : c1.low - c3.high;
  // Ohne Mindestgröße bleibt eine echte positive Lücke Pflicht; Epsilon darf keine Null-FVG erzeugen.
  return minGapAbs === 0 ? gap > 0 : minGapAbs != null ? gap >= minGapAbs - GAP_EPSILON : (gap / c1.close) * 100 >= IRRELEVANT_PCT;
}

// Mindestgröße der FVG je OB-Kerze: (Index der OB-Kerze c2, Richtung) → Preisabstand. Feste Zahl (oder null) bleibt, wie sie ist.
// { atrAnteil, koerperAtr } (Gold M5): Eine kleine FVG in ruhigem Markt ist Zufall, mit starker OB-Kerze ist sie Bewegung. Ab atrAnteil der
// ATR vor der OB-Kerze zählt sie immer, darunter nur mit einem Körper ab koerperAtr in OB-Richtung. Ohne ATR (erste 14 Kerzen) genügt jede Lücke.
export function minFvgAnKerze(min, candles) {
  if (min == null || typeof min === 'number') return () => min;
  let atr = null;
  return (i, dir) => {
    const a = (atr ??= wilderAtrValues(candles))[i - 1];
    return a == null || (candles[i].close - candles[i].open) * dir >= a * min.koerperAtr - GAP_EPSILON ? 0 : a * min.atrAnteil;
  };
}

export function orderBlockState(timeframe,isForex,minGapOverride) {
  const isLowerTf = LOWER_TF_LABELS.has(timeframe);
  const isHtfForexPip = isForex && HTF_FOREX_LABELS.has(timeframe);
  // Gold-H1-Test: absoluter Preisabstand statt einer impliziten Forex-Pip-Umrechnung.
  const minGapAbs = minGapOverride ?? (isLowerTf
    ? FOREX_MIN_FVG_PIPS[timeframe] * PIP_SIZE
    : isHtfForexPip
      ? FOREX_MIN_FVG_PIPS[timeframe] * PIP_SIZE
      : null);

  // live: nicht invalidierte Zonen (nur die prüft die Kerzenschleife), active: aktive Zonen je Richtung. Beides nur Index über zones,
  // gleiches Ergebnis wie die volle Schleife; ohne lief jede Kerze über jede je erkannte Zone (dob-watcher Edge-CPU, 15000 M5).
  return {zones:[],live:[],active:{1:[],[-1]:[]},isLowerTf,minGapAbs};
}

export function advanceOrderBlocks(candles,state,from) {
  const {zones,isLowerTf,minGapAbs,active}=state;
  const minFvg=minFvgAnKerze(minGapAbs,candles);
  let live=state.live;
  for (let i = Math.max(3,from); i < candles.length; i++) {
    const c1 = candles[i - 2];
    const c2 = candles[i - 1];
    const cur = candles[i];
    // Bis M5 (SPREAD_HOUR_MAX_OB_SEC) darf eine `ignored`-Kerze hier NICHT einfach weggelassen werden wie bei den Fraktalen: dann
    // rückten ihre Nachbarn zusammen und die Bewegung über die Lücke käme als FVG heraus, die es nie gab. Also fällt das ganze
    // Fenster aus; Touch und Bruch laufen auf den Folgekerzen weiter, nur die ignorierte Kerze selbst fehlt. Ab 15M zählt sie.
    if (isLowerTf && cur.ignored) continue;
    const imFenster = isLowerTf && (candles[i - 3].ignored || c1.ignored || c2.ignored);
    const bullGap = cur.low - c1.high;
    const bearGap = c1.low - cur.high;
    const bullRelevant = fvgRelevant(c1, cur, 1, minFvg(i - 1, 1));
    const bearRelevant = fvgRelevant(c1, cur, -1, minFvg(i - 1, -1));

    if (bullRelevant && !imFenster) {
      for (const z of active[1]) z.active = false;
      active[1] = [];
      // Lower-TF (Bug-Report Philip 2026-07-29: "M5 OB Code noch nicht perfekt ... die Kante, die
      // NICHT an die FVG anknüpft, ist zu eng, direkt auf der erstbesten Kerzen-Range") — bezieht
      // die Impuls-Kerze (c2) UND die 2 Kerzen davor mit ein (candles[i-3]/c1/c2), nimmt den
      // Extremwert. Die FVG-anknüpfende Kante (top hier) bleibt unverändert. HTF (15m/1h/4h/1D)
      // bleibt bei der alten, engen Box — Philip: "die sind eher, das bleibt so wie es ist" —
      // außer bei Star/Session-Extrem an c1 (siehe _shared/obSessionEdge.js).
      const edge = isLowerTf ? null : c1EdgeCandidate(candles[i - 3], c1, c2, 1);
      const bottom = isLowerTf ? Math.min(candles[i - 3].low, c1.low, c2.low) : c2.low;
      zones.push({
        top: c1.high,
        bottom,
        dir: 1,
        fvg: bullGap,
        active: true,
        touched: false,
        invalidated: false,
        retested: false,
        retestedAt: null,
        startTime: c2.time,
        // c1-Kante (Star sofort, Session-Extrem ab Session-Ende); Schlüssel bleibt an c2.
        ...(edge ? { pendingEdge: edge, edge: { ...edge, top: c1.high, bottom } } : {}),
        endTime: cur.time,
      });
      live.push(zones.at(-1));active[zones.at(-1).dir].push(zones.at(-1));
    } else if (bearRelevant && !imFenster) {
      for (const z of active[-1]) z.active = false;
      active[-1] = [];
      const edge = isLowerTf ? null : c1EdgeCandidate(candles[i - 3], c1, c2, -1);
      const top = isLowerTf ? Math.max(candles[i - 3].high, c1.high, c2.high) : c2.high;
      zones.push({
        top,
        bottom: c1.low,
        dir: -1,
        fvg: bearGap,
        active: true,
        touched: false,
        invalidated: false,
        retested: false,
        retestedAt: null,
        startTime: c2.time,
        ...(edge ? { pendingEdge: edge, edge: { ...edge, top, bottom: c1.low } } : {}),
        endTime: cur.time,
      });
      live.push(zones.at(-1));active[zones.at(-1).dir].push(zones.at(-1));
    }

    // Gültigkeits-/Touched-Regeln laufen für alle bestehenden Zonen gegen die aktuelle Kerze.
    let invalidated=false;
    for (const z of live) {
      if (z.invalidated) continue;
      applyPendingEdge(z, cur.time);
      // Den ersten Kontakt separat erhalten: eine spätere Invalidierung darf das Zeichenende nicht ersetzen.
      if (z.touchedTime == null && candleTouchesOrderBlock(cur, z)) z.touchedTime = cur.time;
      const wasTouched = z.touched; // vor der Pruefung dieser Kerze festhalten

      // Einfache Preisüberschreitung invalidiert (Wick genügt, kein Kerzenschluss nötig) — anders
      // als bei einem LQ-Sweep, wo ein Wick über/unter das Level plus schnelle Rückkehr GERADE FÜR
      // den Sweep spricht (Philip 05.09.2026: eine OB verliert bei jeder Überschreitung sämtliche
      // Relevanz, unabhängig davon ob die Kerze wieder zurückschließt).
      if (candleInvalidatesOrderBlock(cur, z)) {
        z.invalidated = true;
        z.endTime = cur.time;
        invalidated = true;
        continue;
      }

      if (!z.touched && candleTouchesOrderBlock(cur, z)) z.touched = true;
      // Auf genau der Kerze, die den Touch ausloest, soll endTime noch mitwachsen (sonst
      // friert die Box eine Kerze zu frueh ein) — danach (wasTouched war schon true) nicht mehr.
      if (!wasTouched) z.endTime = cur.time;
    }
    if (invalidated) live = live.filter(z => !z.invalidated);
  }
  state.live = live;

}

export function orderBlockSnapshot(candles,state) {
  const {isLowerTf}=state,zones=state.zones.map(({pendingEdge,edge,...z})=>z);
  // "Retest bestätigt" (siehe orderblöcke.md#retest-status, Philip 05.09.2026) — nur für touched &&
  // !invalidated relevant. Lower-TF (M1/M3/M5): eine gleichgerichtete FVG entsteht NACH dem Touch
  // (z.endTime, das bei touched-Zonen auf den Touch-Zeitpunkt eingefroren ist) — die Reaktion hat
  // sich in einem eigenen Impuls entladen. HTF (1H/4H): eine spätere Kerze DERSELBEN Timeframe
  // schließt komplett außerhalb der Zone — kein FVG-Nachweis nötig/üblich auf HTF, ein sauberer
  // Kerzenschluss reicht als Beleg für eine abgeschlossene, entschiedene Reaktion.
  for (const z of zones) {
    if (!z.touched || z.invalidated) continue;
    if (isLowerTf) {
      // zones ist chronologisch (Push-Reihenfolge) — find() liefert damit automatisch die
      // ZEITLICH ERSTE bestätigende FVG, nicht irgendeine spätere.
      const confirming = zones.find((other) => other.dir === z.dir && other.startTime > z.endTime);
      z.retested = confirming != null;
      z.retestedAt = confirming?.startTime ?? null;
    } else {
      const confirming = candles.find((c) => c.time > z.endTime && (c.close < z.bottom || c.close > z.top));
      z.retested = confirming != null;
      z.retestedAt = confirming?.time ?? null;
    }
  }

  return zones;
}


// Prüft eine bekannte, persistierte Box (z.B. trade_setups-Zeile) gegen spätere Kerzen, ohne Zonen neu zu erkennen;
// dieselbe Wick-Regel wie candleInvalidatesOrderBlock. candles nur NACH Boxentstehung übergeben.
export function isBoxInvalidated(candles, box, dir) {
  return candles.some((c) => candleInvalidatesOrderBlock(c, { ...box, dir }));
}

// Der eine Zustand eines OB (orderblöcke.md#zustände): jede Zeichnung und jede Prüfung fragt hier, damit nirgends
// eine Kerze zu viel einen gebrochenen OB wie einen Retest aussehen lässt. Invalidiert gewinnt: die brechende Kerze
// ist nie Retest, danach zählt nichts mehr. Kerzen ab from (Open-Time) und nur geschlossene bis asOf (time + sec).
// zoneAt(zeit) liefert die Geometrie zu dieser Kerze, wenn sich eine Kante nachträglich setzt (zoneEdge.js).
// zoneSec: Kerzenlänge des OB-TF; Pflicht, wenn feinere Kerzen einen HTF-OB prüfen, sonst aus den Kerzen abgeleitet.
export function orderBlockLifecycle(zone, candles, { from = -Infinity, asOf = Infinity, sec = 0, zoneAt = null, zoneSec = candleBarSeconds(candles) } = {}) {
  const spreadHour = zoneSec <= SPREAD_HOUR_MAX_OB_SEC;
  let touchedAt = null;
  for (const c of candles) {
    if (c.time < from || (spreadHour && c.ignored)) continue;
    if (c.time + sec > asOf) break;
    const z = zoneAt ? zoneAt(c.time) : zone;
    if (candleInvalidatesOrderBlock(c, z)) return { state: 'invalidated', touchedAt, brokenAt: c.time };
    if (touchedAt == null && candleTouchesOrderBlock(c, z)) touchedAt = c.time;
  }
  return { state: touchedAt == null ? 'untouched' : 'touched', touchedAt, brokenAt: null };
}
