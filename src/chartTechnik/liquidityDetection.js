// Liquiditäts-Level-Erkennung: Pivots (Williams-Fractal) und gebrochene M5-OB-Kanten, für Chart, Setup-Pipeline
// und Backend (Deno importiert diese Datei über _shared/liquidityDetection.ts). Deshalb nur Deno-sichere Imports
// mit Endung, nie chartColors.js/supabaseClient.js (localStorage/import.meta.env).
import { orderBlockRecognitionTimes } from './orderBlockRecognitionTime.js';
import { businessSecondsBetween, classifyAge } from './ageTier.ts';

const RECENT_SWEEP_COUNT = 2; // siehe markTopKRecentTouches in liquidity.pine

// Exportiert (vorher lokale Konstanten in PriceChart.vue) — eine gemeinsame Quelle für alle
// LQ-Level-Nutzer statt mehrerer Kopien, die auseinanderlaufen
// könnten.
export const LIQUIDITY_FRACTAL_PERIOD = 5; // Williams-Fractal-Periode, siehe fractals.pine — NICHT anfassen (LQ-Sweeps), siehe Chat
export const LIQUIDITY_MAX_RELEVANT = 10; // je Richtung, siehe liqMaxRelevant in inputs.pine

// Williams Fractal an chronologischem Index `p` (älteste Kerze zuerst) mit Periode `n`:
// die `n` Kerzen danach (index p+1..p+n) müssen strikt niedriger sein, die `n` Kerzen
// davor (index p-1..p-n) ebenfalls, mit Kaskaden-Logik, die Gleichstände bei den ersten
// bis zu 4 vorangehenden Kerzen zulässt — identisch zu checkFractalAtPeriod (fractals.pine),
// nur direkt auf dem chronologischen Array statt auf dem Pine-Ringpuffer indiziert.
function isUpFractal(candles, p, n) {
  const pivot = candles[p].high;
  for (let i = 1; i <= n; i++) {
    if (!(candles[p + i].high < pivot)) return false;
  }
  let c0 = true, c1 = true, c2 = true, c3 = true, c4 = true;
  for (let i = 1; i <= n; i++) {
    c0 = c0 && candles[p - i].high < pivot;
    c1 = c1 && candles[p - 1].high <= pivot && candles[p - i - 1].high < pivot;
    c2 = c2 && candles[p - 1].high <= pivot && candles[p - 2].high <= pivot && candles[p - i - 2].high < pivot;
    c3 =
      c3 &&
      candles[p - 1].high <= pivot &&
      candles[p - 2].high <= pivot &&
      candles[p - 3].high <= pivot &&
      candles[p - i - 3].high < pivot;
    c4 =
      c4 &&
      candles[p - 1].high <= pivot &&
      candles[p - 2].high <= pivot &&
      candles[p - 3].high <= pivot &&
      candles[p - 4].high <= pivot &&
      candles[p - i - 4].high < pivot;
  }
  return c0 || c1 || c2 || c3 || c4;
}

function isDownFractal(candles, p, n) {
  const pivot = candles[p].low;
  for (let i = 1; i <= n; i++) {
    if (!(candles[p + i].low > pivot)) return false;
  }
  let c0 = true, c1 = true, c2 = true, c3 = true, c4 = true;
  for (let i = 1; i <= n; i++) {
    c0 = c0 && candles[p - i].low > pivot;
    c1 = c1 && candles[p - 1].low >= pivot && candles[p - i - 1].low > pivot;
    c2 = c2 && candles[p - 1].low >= pivot && candles[p - 2].low >= pivot && candles[p - i - 2].low > pivot;
    c3 =
      c3 &&
      candles[p - 1].low >= pivot &&
      candles[p - 2].low >= pivot &&
      candles[p - 3].low >= pivot &&
      candles[p - i - 3].low > pivot;
    c4 =
      c4 &&
      candles[p - 1].low >= pivot &&
      candles[p - 2].low >= pivot &&
      candles[p - 3].low >= pivot &&
      candles[p - 4].low >= pivot &&
      candles[p - i - 4].low > pivot;
  }
  return c0 || c1 || c2 || c3 || c4;
}

// Ein Level entsteht erst n Kerzen nach seinem Pivot (erst dann ist der Fraktal
// bestätigt) — ab genau dieser Bestätigungskerze wird auf Berührung/Durchbruch geprüft
// (dieselbe Kerze, mit der auch main.pine das frisch erkannte Level zuerst testet).
// Bleibt es bis zum Ende der geladenen Historie unberührt, endet die Linie an der
// letzten Kerze (wächst bei jedem Refresh weiter mit, bis sie geswept wird).
function buildLevel(candles, p, period, dir) {
  const price = dir === 1 ? candles[p].high : candles[p].low;
  let touched = false;
  let touchedTime = null;
  for (let i = p + period; i < candles.length; i++) {
    const c = candles[i];
    const cross = liquidityTouch(c, price, dir);
    if (cross) {
      touched = true;
      touchedTime = c.time;
      break;
    }
  }
  return {
    price,
    dir,
    pivotTime: candles[p].time,
    touched,
    touchedTime,
    endTime: touched ? touchedTime : candles[candles.length - 1].time,
  };
}

export function liquidityTouch(candle, price, dir) {
  return dir === 1 ? candle.high >= price : candle.low <= price;
}

const liquidityPivotStart = period => period + 4;

export function confirmedLiquidityLevels(candles, p, period) {
  if (p < liquidityPivotStart(period)) return { highs: [], lows: [] };
  return {
    highs: isUpFractal(candles, p, period) ? [buildLevel(candles, p, period, 1)] : [],
    lows: isDownFractal(candles, p, period) ? [buildLevel(candles, p, period, -1)] : [],
  };
}

export function advanceLiquidityTouches(levels, candle) {
  for (const level of levels) {
    if (level.touched) continue;
    if (liquidityTouch(candle, level.price, level.dir)) {
      level.touched = true;
      level.touchedTime = candle.time;
    }
    level.endTime = level.touched ? level.touchedTime : candle.time;
  }
}

// OB-Kanten als Liquidität (sourceKind 'orderBlock'): die ferne Kante eines Gegen-OB, sobald eine Kerze nach seiner
// Erkennung sie bricht. dir wie bei Pivot-Leveln (1 = High-Seite, braucht bärischen OB). Pivot-Level tragen kein
// sourceKind; gespeicherte Quellen-Schlüssel nennen sie 'liquidity' (tradeSetupSourceSnapshot.js), deshalb bleibt das so.
function firstIndexAtOrAfter(candles, time) {
  let lo = 0, hi = candles.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (candles[mid].time < time) lo = mid + 1; else hi = mid; }
  return lo;
}

// knownAtOf: Erkennungszeit eines OB; Default = M5-OB auf diesen Kerzen. OBs anderer Zeitebenen (M15) bringen ihre eigene mit.
export function detectOrderBlockLiquidityLevels(obs, candles, dir, evaluatedAt, knownAtOf = null) {
  const recognition = knownAtOf ? null : orderBlockRecognitionTimes(candles, '5m'), bekannt = knownAtOf ?? ((ob) => recognition.get(ob.startTime));
  return obs.filter((ob) => ob.dir === -dir && bekannt(ob) <= evaluatedAt).flatMap((ob) => {
    const knownAt = bekannt(ob), price = dir === 1 ? ob.top : ob.bottom;
    // Suche ab der Erkennungskerze statt ab Kerze 0: ohne OB-Mindestabstand (GBP) sind es Hunderte OBs je Lauf.
    let touch = null;
    for (let i = firstIndexAtOrAfter(candles, knownAt); i < candles.length && candles[i].time + 300 <= evaluatedAt; i++)
      if (!candles[i].ignored && liquidityTouch(candles[i], price, dir)) { touch = candles[i]; break; }
    return touch ? [{ sourceKind: 'orderBlock', sourceStartTime: ob.startTime, sourceKnownAt: knownAt,
      sourceDirection: ob.dir, sourceTop: ob.top, sourceBottom: ob.bottom,
      price, dir, pivotTime: ob.startTime, touched: true, touchedTime: touch.time, endTime: touch.time }] : [];
  });
}

// Erkennt alle Hoch-/Tief-Liquiditäts-Level im geladenen `candles`-Fenster. Rückgabe
// chronologisch aufsteigend (wie in liquidity.pine, wo neue Level ans Array-Ende
// gepusht werden) — wichtig für filterRelevantLevels (das "neueste" Level = letztes
// Element).
export function detectLiquidityLevels(rohKerzen, period) {
  // `ignored`-Kerzen (Spread Hour, siehe markIgnoredCandles in sessionOccurrences.js) fallen hier
  // KOMPLETT weg statt nur beim Touch-Scan: ein Fraktal ist ein reines High/Low-Muster, eine
  // Zeitlücke stört es nicht — und nur so kann ein Rollover-Docht auch kein Fraktal mehr
  // verhindern, das ohne ihn dagestanden hätte.
  const candles = rohKerzen.some((c) => c.ignored) ? rohKerzen.filter((c) => !c.ignored) : rohKerzen;
  const highs = [];
  const lows = [];
  const minIdx = liquidityPivotStart(period); // Kaskaden-Logik braucht bis zu period+4 Kerzen davor
  const maxIdx = candles.length - 1 - period; // braucht `period` Kerzen danach zur Bestätigung

  for (let p = minIdx; p <= maxIdx; p++) {
    if (isUpFractal(candles, p, period)) highs.push(buildLevel(candles, p, period, 1));
    if (isDownFractal(candles, p, period)) lows.push(buildLevel(candles, p, period, -1));
  }
  return { highs, lows };
}

// Relevanz-Filter (eine Richtung, z.B. nur highs) — Entsprechung zu refreshLiqRelevance
// in liquidity.pine, aber ohne das dortige Zeichenobjekt-Caching (hier wird bei jedem
// Refresh ohnehin alles neu gerendert, siehe renderLiquidityLevels). Bei onlyRelevant=true
// bleiben sichtbar: das neueste Level (nur solange selbst noch unberührt), alle noch
// nicht berührten älteren Level, sowie die RECENT_SWEEP_COUNT zeitlich zuletzt berührten
// Level — insgesamt aber höchstens maxRelevant, von neu nach alt gezählt. Bei
// onlyRelevant=false zählen einfach die maxRelevant neuesten Level.
//
// Task "Chart-Objekte: OBs auf kanonische ob_zones-ID konsolidieren", Punkt 13 — currentPrice/
// priceThreshold (beide optional, Default null = altes Verhalten unverändert) ergänzen ein DRITTES
// Relevanz-Kriterium für ein bereits berührtes Level: relevant, wenn es ENTWEDER kürzlich gesweept
// wurde (isRecentSweep, wie bisher) ODER aktuell in Preis-/Pip-Reichweite von currentPrice liegt —
// z.B. ein Retest eines längst gesweepten alten Levels (Philip 2026-08-21, bestätigt).
export function filterRelevantLevels(levels, maxRelevant, onlyRelevant, currentPrice = null, priceThreshold = null) {
  const n = levels.length;
  if (n === 0) return [];

  const newestActive = !levels[n - 1].touched;

  const recentSweepIdx = new Set();
  levels
    .map((lvl, i) => ({ i, t: lvl.touchedTime }))
    .filter((x) => x.t != null)
    .sort((a, b) => b.t - a.t)
    .slice(0, RECENT_SWEEP_COUNT)
    .forEach((x) => recentSweepIdx.add(x.i));

  const result = [];
  let relevantCount = 0;
  for (let i = n - 1; i >= 0; i--) {
    const lvl = levels[i];
    const isNewest = newestActive && i === n - 1;
    const isRecentSweep = recentSweepIdx.has(i);
    const isPriceRelevant = currentPrice != null && priceThreshold != null && Math.abs(lvl.price - currentPrice) <= priceThreshold;
    const baseRelevant = !onlyRelevant || isNewest || !lvl.touched || isRecentSweep || isPriceRelevant;
    if (baseRelevant) {
      if (relevantCount < maxRelevant) result.push(lvl);
      relevantCount += 1;
    }
  }
  return result;
}

// Task "Chart-Objekte: OBs auf kanonische ob_zones-ID konsolidieren", Nachbesserung 2026-08-23 —
// Auswahl für die persistierten HTF-Level (1H/4H, aus liquidity_levels statt live erkannt),
// ersetzt filterRelevantLevels' Rezenz-Deckel für diesen Fall: Bug-Report Philip, ein Level war
// trotz Backfill nicht als "relevant" gelistet, weil `maxRelevant` jedes unberührte Level gleich
// zählte — die letzten paar Wochen an unberührten Pivots füllten den Deckel, egal wie weit sie vom
// aktuellen Kurs entfernt lagen, ein Monate altes aber preisnahes Level fiel dadurch strukturell
// immer raus. Hier stattdessen: die `untouchedAbove`/`untouchedBelow` PREISNÄCHSTEN unberührten
// Level je Seite (Richtung "high"/"low" spielt keine Rolle, nur der Preis-Abstand) plus die
// `recentSwept` zuletzt tatsächlich gesweepten Level (nach touchedTime, unabhängig vom Preis).
// `levels`: highs+lows GEMISCHT für EINEN Timeframe (nicht wie filterRelevantLevels getrennt nach
// Richtung aufgerufen) — "über/unter dem Kurs" ist eine reine Preisfrage, keine Richtungsfrage.
// Config-Werte kommen aus liquidityRelevanceConfig.js, nicht hier hartkodiert.
export function selectRelevantHtfLevels(levels, currentPrice, { untouchedAbove = 0, untouchedBelow = 0, recentSwept = 0 } = {}) {
  const untouched = levels.filter((l) => !l.touched);
  let above = [];
  let below = [];
  if (currentPrice != null) {
    above = untouched
      .filter((l) => l.price > currentPrice)
      .sort((a, b) => a.price - b.price)
      .slice(0, untouchedAbove);
    below = untouched
      .filter((l) => l.price < currentPrice)
      .sort((a, b) => b.price - a.price)
      .slice(0, untouchedBelow);
  }
  const swept = levels
    .filter((l) => l.touched && l.touchedTime != null)
    .sort((a, b) => b.touchedTime - a.touchedTime)
    .slice(0, recentSwept);
  return [...above, ...below, ...swept];
}

// Inducement-Stufe eines LS: Alter des gesweepten Levels beim Sweep in Handelstagen, Wochenende zählt nicht
// (trading liquidität.md#inducement--klassifizierung-nach-alter). Gilt laut Handbuch nur auf 4h und 1h; die Ebene prüft der Aufrufer.
export function lsInducementTier(pivotTime, sweepTime) {
  return classifyAge(businessSecondsBetween(pivotTime, sweepTime));
}
