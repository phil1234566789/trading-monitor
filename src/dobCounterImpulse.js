// Gegenimpuls vor einem DOB-Entry (Philips Anti-Confluence „impulsiv statt korrektiv“; vorerst nur Feature, keine Sperre).
// Gegenbewegung = Extrem gegen die Trade-Richtung (Long: höchstes Hoch, Short: tiefstes Tief) der M5-Kerzen ab OB2-Start bis vor
// den Entry, von dort bis zum Entry-Preis. Philip: „Longen wir, obwohl der letzte Pivot total weit oben ist … keine Struktur,
// sondern impulsiv“ → Kandidaten (A) lastP5H1Atr ≥ 2, (B) distH1Atr ≥ 2 ohne Zwischen-P5. Messung: analysis/dob-setup/lab-counter-move-2026.json.
import { detectLiquidityLevels } from './chartTechnik/index.ts';
import { closedHourAtrResolver, candlesInWindow } from './chartTechnik/index.ts';

// m5: nach Zeit sortiert, mit markIgnoredCandles markiert; ignored-Kerzen zählen wie bei den Fraktalen nicht (Spread-Hour-Dochte).
// Die Reihe sollte ≥ 1 Tag vor OB2 beginnen, damit das letzte P5-Gegen-Pivot auch vor OB2 liegen darf.
// h1Atr: H1-ATR(14) vor dem Entry wie R3 (closedHourAtrResolver auf M5 ohne ignored). Kausal: nur vor dem Entry geschlossene Kerzen.
// Rückgabe null, wenn kein Extrem jenseits des Entry-Preises liegt (keine Gegenbewegung) oder ATR fehlt.
export function dobCounterImpulse({ m5, direction, ob2Start, entryTime, entryPrice, h1Atr }) {
  const long = direction === 'long', closed = m5.filter(c => !c.ignored && c.time + 300 <= entryTime);
  const bars = closed.filter(c => c.time >= ob2Start);
  if (!bars.length || !(h1Atr > 0)) return null;
  let at = 0;
  bars.forEach((c, i) => { if (long ? c.high >= bars[at].high : c.low <= bars[at].low) at = i; });
  const extremePrice = long ? bars[at].high : bars[at].low, extremeTime = bars[at].time;
  const dist = long ? extremePrice - entryPrice : entryPrice - extremePrice;
  if (!(dist > 0)) return null;
  // Kaufman-ER: Nettoweg / Close-zu-Close-Weg, Extrem als Start-, Entry als Endpunkt.
  const pts = [extremePrice, ...bars.slice(at).map(c => c.close), entryPrice];
  const path = pts.slice(1).reduce((s, p, i) => s + Math.abs(p - pts[i]), 0);
  const pivots = period => { const { highs, lows } = detectLiquidityLevels(closed, period); return long ? highs : lows; };
  const p5 = pivots(5), lastP5 = p5.at(-1);
  return {
    extremePrice, extremeTime,
    distH1Atr: dist / h1Atr,
    intermediatePivotsP5: p5.filter(l => l.pivotTime > extremeTime).length,
    intermediatePivotsP2: pivots(2).filter(l => l.pivotTime > extremeTime).length,
    lastP5H1Atr: lastP5 ? (long ? lastP5.price - entryPrice : entryPrice - lastP5.price) / h1Atr : null,
    er: path ? dist / path : 1,
  };
}

// Gate für Lauf und Watcher (setup → Merkmal): M5 ab 3 Tagen vor OB2 (Vorlauf fürs letzte P5, auch übers Wochenende) bis zum Entry.
// h1AtrBefore: der Lauf reicht den LQ-Algo-Resolver durch (wie R3); ohne ihn H1-ATR aus denselben M5 ohne ignored. Der Watcher hat
// nur ~3 Tage M5: Wilder-Vorlauf ~60 H1, Abweichung zum Jahreslauf ~1 %. ponytail: reicht für eine Schwelle in 0,1er Schritten.
export function createDobCounterImpulseGate({ m5Marked, h1AtrBefore }) {
  const atrBefore = h1AtrBefore ?? closedHourAtrResolver(m5Marked.filter(c => !c.ignored), 14);
  return setup => setup.entryTime == null ? null : dobCounterImpulse({ m5: candlesInWindow(m5Marked, setup.ob2Start - 3 * 86400, setup.entryTime),
    direction: setup.direction, ob2Start: setup.ob2Start, entryTime: setup.entryTime, entryPrice: setup.entryPrice, h1Atr: atrBefore(setup.entryTime) });
}
