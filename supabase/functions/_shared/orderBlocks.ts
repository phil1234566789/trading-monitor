// OB-Erkennung der Backend-Seite: derselbe Kern wie im Chart (src/chartTechnik/orderBlockDetection.js), hier nur
// typisiert weitergereicht. Vorher stand die Erkennung dreimal im Repo und musste bei jedem Fix dreifach nachgezogen werden.
import * as core from "../../../src/chartTechnik/index.ts";

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  // Kerze einer "Liquidität ignorieren"-Session (Spread Hour), siehe markIgnoredCandles in
  // src/chartTechnik/sessionOccurrences.js. Setzt heute nur das Frontend; die Backend-Hälfte steht noch aus.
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
  // Zeichenbeginn, wenn die Kante aus der Kerze vor c2 stammt (siehe src/chartTechnik/obSessionEdge.js).
  drawStartTime?: number;
  // c1-Kante, die erst ab knownAt gilt (Session-Ende); nur intern, wird vor der Rückgabe entfernt.
  pendingEdge?: { price: number; knownAt: number; drawStartTime: number };
  endTime: number;
}

export const candleTouchesOrderBlock = core.candleTouchesOrderBlock as (candle: Candle, zone: { top: number; bottom: number }) => boolean;
// Mindestgröße der FVG aus obMinimum: fester Preisabstand oder, bei Gold M5, Anteil der ATR mit Körper-Ausnahme (minFvgAnKerze).
export type MinFvg = number | { atrAnteil: number; koerperAtr: number } | null;
export const detectOrderBlocks = core.detectOrderBlocks as (candles: Candle[], timeframe?: string, isForex?: boolean, minGapOverride?: MinFvg) => Zone[];
export const isBoxInvalidated = core.isBoxInvalidated as (candles: Candle[], box: { top: number; bottom: number }, dir: 1 | -1) => boolean;
