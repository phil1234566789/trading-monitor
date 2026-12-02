// Portiert aus src/orderBlocks.js (detectOrderBlocks) für die Deno-Edge-Function-Laufzeit.
// Reine Erkennungslogik, keine Chart-/Rendering-Teile — bei Änderungen an der Zonen-
// Erkennung in src/orderBlocks.js diese Kopie mitziehen.
//
// ACHTUNG DRITTE KOPIE (Bug-Report Philip 2026-09-05, beim Fix hier zunächst übersehen): es
// existiert noch eine unabhängige, untypisierte Kopie in
// supabase/functions/trading-monitor-mcp/orderBlockDetection.js (von dataExport.ts/
// findTargetCandidates.js/backfillObZones.ts genutzt, da poi-watcher/tradeSetup.ts hier aus
// _shared importieren, aber diese Tools nicht). Bei Änderungen an der Erkennungslogik selbst
// IMMER ALLE DREI Kopien nachziehen (src/orderBlockDetection.js, diese Datei, die MCP-lokale).
import { applyPendingEdge, c1EdgeCandidate } from "./obSessionEdge.js";
import { FOREX_MIN_FVG_PIPS as FOREX_MIN_FVG_PIPS_BY_TF } from "./instrumentConfig.js";
const FOREX_MIN_FVG_PIPS: Record<string, number> = FOREX_MIN_FVG_PIPS_BY_TF;
const IRRELEVANT_PCT = 0.05;

// Lower-TF-Pip-Minimum aus src/orderBlocks.js portiert (Bug-Report Philip 2026-07-29: "egal
// welcher M5 OB wo in welcher Code-Stelle von uns, sollten alle dieselbe Erkennungslogik haben")
// — vorher hatte diese Backend-Kopie GAR keine Lower-TF-Sonderbehandlung (nur die für M5 viel zu
// grobe Prozent-Schwelle IRRELEVANT_PCT, ~6-7 Pip auf GBPUSD/EURUSD), weil poi-watchers eigene
// OB-Zonen-Erkennung (index.ts) nur auf 4H/1H läuft und diesen Pfad nie mit "5m" aufruft — jetzt
// aber auch von detectSetupObs (tradeSetup.ts) für M5 genutzt. Bei Änderungen hier IMMER auch
// src/orderBlocks.js nachziehen (und umgekehrt).
const LOWER_TF_LABELS = new Set(["1m", "3m", "5m"]);
const PIP_SIZE = 0.0001; // gilt für beide unterstützten FX-Paare (GBPUSD/EURUSD)

// HTF (1H/4H) Pip-Minimum NUR für Forex (Bug-Report Philip 2026-07-30: eine 4,5-Pip-1H-FVG bei
// EURUSD wurde von der 0,05%-Prozent-Schwelle verschluckt, ~5,7 Pip bei diesem Kurs nötig) — nicht
// einfach an die Timeframe gehängt wie bei LOWER_TF_LABELS, sondern über ein explizites isForex-
// Flag (Default true, da index.ts inzwischen ausschließlich Forex-Instrumente verarbeitet). Siehe
// src/orderBlocks.js.
const HTF_FOREX_LABELS = new Set(["15M", "1H", "4H"]);
// Werte in FOREX_MIN_FVG_PIPS (_shared/instrumentConfig.js), damit obMinimum und dieser Default nie auseinanderlaufen.

// Float-Rundungs-Epsilon (Bug-Report Philip 2026-08-11), siehe src/orderBlockDetection.js für die
// volle Herleitung: eine Gap, die real exakt der Pip-Schwelle entspricht, kann durch IEEE-754-
// Rundung hauchdünn drunter landen und faelschlich rausfallen.
const GAP_EPSILON = 1e-9;

// Star-/Session-Kante an c1: siehe _shared/obSessionEdge.js (eine Quelle für alle drei Kopien).

export function candleTouchesOrderBlock(candle: Candle, zone: Zone): boolean {
  return candle.low <= zone.top && candle.high >= zone.bottom;
}

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  // Kerze einer "Liquidität ignorieren"-Session (Spread Hour), siehe markIgnoredCandles in
  // _shared/sessionOccurrences.js. Setzt heute nur das Frontend; die Backend-Hälfte steht noch aus.
  ignored?: boolean;
  // Siehe markSessionExtremes: ab diesem Zeitpunkt steht der Docht als Session-Tief/-Hoch fest.
  sessionLowKnownAt?: number;
  sessionHighKnownAt?: number;
}

export interface Zone {
  top: number;
  bottom: number;
  dir: 1 | -1;
  // Groesse der FVG selbst, in Preiseinheiten. Steckt sonst nur in der Erkennung und ist aus
  // top/bottom nicht rekonstruierbar, sobald eine Kante erweitert wurde (Lower-TF-Box,
  // widenObForSweep) — Philip 23.09.2026: eine 0,5-Pip-Luecke in einem 15,8-Pip-OB ist ein
  // anderes Setup als eine 5-Pip-Luecke, und das war bis dahin nirgends messbar.
  // Heisst fvg und nicht gap, obwohl die Rechnung darunter bullGap/bearGap sagt: "Gap" meint im
  // Trading auch das Wochenend-Gap, und persistiert wird das hier als ob_fvg.
  fvg: number;
  active: boolean;
  touched: boolean;
  touchedTime?: number;
  invalidated: boolean;
  // "Retest bestätigt" (Feature Philip 05.09.2026, siehe orderblöcke.md#retest-status) — nur
  // aussagekräftig wenn touched && !invalidated, sonst immer false (offen bzw. ohnehin invalidiert/
  // irrelevant). Bewusst KEIN Alters-Label mehr an OBs (anders als bei Liquidity-Leveln) — sobald
  // retested, zählt eine OB als Confluence unabhängig davon, wie lange der Retest her ist, solange
  // der Preis seitdem nicht auf die Gegenseite gewechselt ist (das prüft der jeweilige Aufrufer).
  retested: boolean;
  // Zeitpunkt der retest-bestätigenden Kerze/FVG (null solange retested=false) — separat von
  // endTime (bleibt der Touch-Zeitpunkt), noetig fuer eine korrekte Replay-Rueckrechnung (siehe
  // applyAsOfZones/db.ts, dieselbe Bug-Klasse wie bei touched/invalidated).
  retestedAt: number | null;
  startTime: number;
  // Zeichenbeginn, wenn die Kante aus der Kerze vor c2 stammt (siehe _shared/obSessionEdge.js).
  drawStartTime?: number;
  // c1-Kante, die erst ab knownAt gilt (Session-Ende); nur intern, wird vor der Rückgabe entfernt.
  pendingEdge?: { price: number; knownAt: number; drawStartTime: number };
  endTime: number;
}

// timeframe: TIMEFRAMES-Label (z.B. "5m"/"1H"/"4H") — entscheidet zusammen mit isForex, ob eine
// Pip- oder die Prozent-Mindestgröße gilt. undefined/unbekanntes Label fällt auf HTF-Prozent-
// Verhalten zurück (Altverhalten für die bestehenden 4H/1H-Aufrufer in poi-watcher/index.ts).
// isForex default true — jeder Aufrufer (detectSetupObs, index.ts' 1H/4H-Loop) ist inzwischen
// garantiert Forex-only.
export function detectOrderBlocks(candles: Candle[], timeframe?: string, isForex = true, minGapOverride: number | null = null): Zone[] {
  const zones: Zone[] = [];
  const isLowerTf = timeframe != null && LOWER_TF_LABELS.has(timeframe);
  const isHtfForexPip = isForex && timeframe != null && HTF_FOREX_LABELS.has(timeframe);
  // Gold-H1-Test: absoluter Preisabstand statt einer impliziten Forex-Pip-Umrechnung.
  const minGapAbs = minGapOverride ?? (isLowerTf
    ? FOREX_MIN_FVG_PIPS[timeframe!] * PIP_SIZE
    : isHtfForexPip
      ? FOREX_MIN_FVG_PIPS[timeframe!] * PIP_SIZE
      : null);

  for (let i = 3; i < candles.length; i++) {
    const c1 = candles[i - 2];
    const c2 = candles[i - 1];
    const cur = candles[i];
    // Anders als die Fraktal-Erkennung darf eine `ignored`-Kerze (Spread Hour, siehe
    // markIgnoredCandles in sessionOccurrences.js) hier NICHT einfach weggelassen werden: dann
    // rückten ihre Nachbarn zusammen und die Bewegung über die Lücke hinweg käme als FVG heraus,
    // die es nie gab. Also fällt das ganze Fenster aus, in dem so eine Kerze vorkommt.
    // Das gilt nur für neue OBs: Touch und Bruch bestehender Zonen laufen auf den Folgekerzen weiter, nur die ignorierte Kerze selbst fehlt.
    if (cur.ignored) continue;
    const imFenster = candles[i - 3].ignored || c1.ignored || c2.ignored;
    const refPrice = c1.close;

    const bullGap = cur.low - c1.high;
    const bearGap = c1.low - cur.high;
    const bullGapPct = (bullGap / refPrice) * 100;
    const bearGapPct = (bearGap / refPrice) * 100;
    // Ohne Mindestgröße bleibt eine echte positive Lücke Pflicht; Epsilon darf keine Null-FVG erzeugen.
    const bullRelevant = minGapAbs === 0 ? bullGap > 0
      : minGapAbs != null ? bullGap >= minGapAbs - GAP_EPSILON : bullGapPct >= IRRELEVANT_PCT;
    const bearRelevant = minGapAbs === 0 ? bearGap > 0
      : minGapAbs != null ? bearGap >= minGapAbs - GAP_EPSILON : bearGapPct >= IRRELEVANT_PCT;

    if (bullRelevant && !imFenster) {
      for (const z of zones) if (z.dir === 1 && z.active) z.active = false;
      // Lower-TF (Bug-Report Philip 2026-07-29: "die Kante, die NICHT an die FVG anknüpft, ist zu
      // eng, direkt auf der erstbesten Kerzen-Range") — bezieht die Impuls-Kerze (c2) UND die 2
      // Kerzen davor mit ein (candles[i-3]/c1/c2), nimmt den Extremwert. Die FVG-anknüpfende Kante
      // (top hier) bleibt unverändert. HTF bleibt bei der engen Box, außer bei Star/Session-Extrem an c1 (siehe _shared/obSessionEdge.js). Siehe src/orderBlocks.js.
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
        ...(edge ? { pendingEdge: edge } : {}),
        endTime: cur.time,
      });
    } else if (bearRelevant && !imFenster) {
      for (const z of zones) if (z.dir === -1 && z.active) z.active = false;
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
        ...(edge ? { pendingEdge: edge } : {}),
        endTime: cur.time,
      });
    }

    for (const z of zones) {
      if (z.invalidated) continue;
      applyPendingEdge(z, cur.time);
      // Den ersten Kontakt separat erhalten: eine spätere Invalidierung darf das Zeichenende nicht ersetzen.
      if (z.touchedTime == null && candleTouchesOrderBlock(cur, z)) z.touchedTime = cur.time;
      const wasTouched = z.touched; // vor der Pruefung dieser Kerze festhalten

      // Einfache Preisüberschreitung invalidiert (Wick genügt, kein Kerzenschluss nötig) — anders
      // als bei einem LQ-Sweep, wo ein Wick über/unter das Level plus schnelle Rückkehr GERADE FÜR
      // den Sweep spricht (Philip 05.09.2026: eine OB verliert bei jeder Überschreitung sämtliche
      // Relevanz, unabhängig davon ob die Kerze wieder zurückschließt). Siehe src/orderBlockDetection.js.
      if (z.dir === 1 && cur.low < z.bottom) {
        z.invalidated = true;
        z.endTime = cur.time; // Box soll die invalidierende Kerze noch einschliessen
        continue;
      }
      if (z.dir === -1 && cur.high > z.top) {
        z.invalidated = true;
        z.endTime = cur.time;
        continue;
      }

      if (!z.touched && candleTouchesOrderBlock(cur, z)) z.touched = true;
      // Auf genau der Kerze, die den Touch ausloest, soll endTime noch mitwachsen (sonst
      // friert die Box eine Kerze zu frueh ein) — danach (wasTouched war schon true) nicht mehr.
      if (!wasTouched) z.endTime = cur.time;
    }
  }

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

  return zones.map(({ pendingEdge: _pending, ...z }) => z);
}

// Prüft eine BEKANNTE Box (z.B. eine einmalig als Snapshot persistierte trade_setups-Zeile, siehe
// poi-watcher/index.ts: "touched/invalidated bleiben hier bewusst auf Default false — dieses
// Referenz-Objekt wird nicht live nachverfolgt") gegen spätere Kerzen auf Invalidierung, ohne
// Zonen komplett neu aus einer Kerzenreihe zu erkennen — dieselbe Wick-Überschreitungs-Regel wie
// oben in detectOrderBlocks. `candles` sollte nur Kerzen NACH Boxentstehung enthalten.
export function isBoxInvalidated(candles: Candle[], box: { top: number; bottom: number }, dir: 1 | -1): boolean {
  return dir === 1 ? candles.some((c) => c.low < box.bottom) : candles.some((c) => c.high > box.top);
}
