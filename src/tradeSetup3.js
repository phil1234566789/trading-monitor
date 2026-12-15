// Trade-Setup 3.0, die Suche: Kandidaten = M5-OBs mit Engulfing-Entry (Route d), die zum Entry OB2 eines DOB sind; je Kandidat die acht
// Bedingungen (chartTechnik tradeSetup3) mit Stand am Entry. Alles kausal: jede Lib-Funktion bekommt nur Kerzen, die zum Entry geschlossen
// sind, die Struktur-2.0-Kette wird je Entry neu aus dem Pane-Fenster gebaut (wie der Chart im Replay). Aufrufer: der Lauf dob-setup-v4
// (scripts/dobTradeSetup3Fill.mjs) und die Analyse-Skripte unter analysis/ts3-jahressuche/.
import { analyzeChain, tradeSetup3, tradeSetup3ObBos, markIgnoredCandles, htfObCandles, PANE_LOAD, BAR_SEC, detectOrderBlocks,
  orderBlockRecognitionTimes, m5ObEngulfingEntry } from './chartTechnik/index.ts';
import { berlinOffsetMinutes } from './berlinTime.js';
import { detectDoubleOrderBlocks } from './doubleOrderBlocks.js';
import { evaluateDoubleOrderBlockOutcome } from './doubleOrderBlockOutcome.js';
import { m1GapCovered } from './goldWeekendGap.js';
import { dobLiveWindowInput } from './dobTradeSetup.js';
import { obMinimum } from './instrumentConfig.js';
import { dobGridInputAt } from '../scripts/dobSetupGrid.mjs';
import { ts3EinEntryEinTrade } from './tradeSetup3Auswahl.js';

export { tradeSetup3Trades, ts3HintererOb2, ts3EinEntryEinTrade } from './tradeSetup3Auswahl.js';

const BAR_TF = { '4h': '4H', '1h': '1H', '15m': 'M15', '5m': 'M5' };
const lowerBound = (rows, t) => { let lo = 0, hi = rows.length; while (lo < hi) { const m = (lo + hi) >> 1; if (rows[m].time < t) lo = m + 1; else hi = m; } return lo; };

export function tradeSetup3Suche({ symbol, candles, sessions }) {
  const offset = sec => berlinOffsetMinutes(sec * 1000), mark = rows => markIgnoredCandles(rows, sessions, offset);
  const m1Marked = mark(candles['1m']), m5Marked = mark(candles['5m']);
  const grid = { symbol, m5Marked, m1Marked };
  const dataEnd = m1Marked.at(-1).time + 60;

  // Kette wie src/dobStructure2Features.js (dobStructure2Chain): je Ebene die letzten PANE_LOAD geschlossenen Kerzen bis asOf.
  // Zusätzlich der interne Zickzack auf 4H (nur für das Merkmal „H4 intern“; Phase und BOS der Ebenen ändert er nicht).
  function kette(asOf) {
    const bars = Object.fromEntries(PANE_LOAD.map(([bar, n]) => {
      const all = candles[bar], hi = lowerBound(all, asOf - BAR_SEC[BAR_TF[bar]] + 1);
      const rows = mark(all.slice(Math.max(0, hi - n), hi));
      return [bar, bar === '5m' ? rows : htfObCandles(rows, sessions, offset)];
    }));
    return analyzeChain({ instrument: symbol, ...bars }, { internEbenen: ['4H', '1H', 'M5'], stand: asOf });
  }

  // Kraftquellen-Felder einer Rohzeile (Suche und Nachtrag schreiben dieselbe Form).
  const box = z => z && { startTime: z.startTime, retestZeit: z.retestZeit, top: z.top, bottom: z.bottom, tod: z.tod };
  const kraftFelder = p => ({ boxen: p.boxen.map(box), quelle: box(p.quelle), quelleOhneTod: box(p.quelleOhneTod), quelleMit: Object.fromEntries(Object.entries(p.quelleMit).map(([b, z]) => [b, box(z)])) });
  const pruefe = (chain, asOf, direction, entryPrice) => tradeSetup3(chain, { asOf, direction, entryPrice });
  const bosDerKerze = (chain, zeit, direction, asOf) => tradeSetup3ObBos(chain, { zeit, direction, asOf });

  // Sessions = Stücke zwischen zwei Marktschlüssen (wie dobLiveWindowStart); ein OB verfällt am ersten Schluss nach seiner Erkennung.
  function sessionEnden(startSec) {
    const out = [], m1 = candles['1m'];
    for (let i = 1; i < m1.length; i++) {
      const end = m1[i - 1].time + 60;
      if (end < m1[i].time && m1GapCovered(symbol, end, m1[i].time) && end > startSec) out.push(end);
    }
    if (dataEnd > (out.at(-1) ?? 0)) out.push(dataEnd);
    return out;
  }

  // Alle Entries einer Session: jeder M5-OB (Erkennung wie in detectDoubleOrderBlocks) mit Engulfing-Entry E; dann die DOB-Erkennung mit
  // Stand E. Der OB zählt, wenn er dort OB2 eines Paars mit Route d ist (engulfingRoute in src/doubleOrderBlocks.js, Entry genau E);
  // Geometrie und Entry kommen aus dem Stand E, nicht aus dem Sessionende.
  // M5-OBs einer Session mit ihrer M1-Engulfing (Finder d), je Variante (Start, Richtung, Kanten) höchstens einmal je Entry-Zeit.
  // Geteilt von beiden Setups (1H OB + DOB hier, LQ-Sweep + DOB in src/tradeSetup3LqSweep.js).
  function sessionEngulfings(at) {
    const live = dobLiveWindowInput(dobGridInputAt(grid, at, 2 * 86400));
    if (!live.m1Candles.length) return { obs: 0, liste: [] };
    // OBs aus jedem M5-Schluss der Session, nicht nur vom Sessionende: so entscheidet kein späterer Stand, welche OBs (und mit welcher
    // Geometrie) es zum Entry gab. Je Variante (Start, Richtung, Kanten) eine Engulfing-Suche; gültig wird nur, was der Stand E bestätigt.
    const m5 = live.m5Candles, zonen = new Map();
    for (let i = 3; i <= m5.length; i++) {
      const teil = m5.slice(0, i), erkannt = orderBlockRecognitionTimes(teil, '5m');
      for (const z of detectOrderBlocks(teil, '5m', true, obMinimum(symbol, '5m'))) {
        const recognizedAt = erkannt.get(z.startTime), key = `${z.dir}:${z.startTime}:${z.top}:${z.bottom}`;
        if (recognizedAt >= live.liveFrom && recognizedAt <= teil.at(-1).time + 300 && !zonen.has(key)) zonen.set(key, { ...z, recognizedAt });
      }
    }
    const liste = [], gesehen = new Set();
    for (const z of zonen.values()) {
      const direction = z.dir === 1 ? 'long' : 'short';
      const grob = m5ObEngulfingEntry({ orderBlock: { top: z.top, bottom: z.bottom, recognizedAt: z.recognizedAt }, direction, m1Candles: live.m1Candles, instrument: symbol });
      if (grob.status !== 'ready') continue;
      const E = grob.entryTime, einmal = `${z.dir}:${z.startTime}:${E}`;
      if (gesehen.has(einmal)) continue;
      gesehen.add(einmal);
      liste.push({ z, direction, grob, E });
    }
    return { obs: new Set([...zonen.values()].map(z => `${z.dir}:${z.startTime}`)).size, liste, zonen: [...zonen.values()] };
  }
  const standZu = E => dobLiveWindowInput(dobGridInputAt(grid, E, 2 * 86400));

  function sessionEntries(at) {
    const { obs, liste } = sessionEngulfings(at), entries = [];
    for (const { z, direction, E } of liste) {
      const stand = standZu(E);
      const res = detectDoubleOrderBlocks({ ...stand, options: { engulfingRoute: true, competitors: true } });
      const paare = res.pairs.filter(p => p.direction === direction && p.secondOrderBlock.startTime === z.startTime && p.entries.d?.entryTime === E);
      if (!paare.length) continue;
      const ob2 = paare[0].secondOrderBlock, e = paare[0].entries.d;
      entries.push({ direction, entryTime: E, entryPrice: e.entryPrice, stopPrice: e.stopPrice, retestTime: e.retestTime,
        ob2: { startTime: ob2.startTime, top: ob2.top, bottom: ob2.bottom, recognizedAt: ob2.recognizedAt },
        // Je tragendem OB1 die anderen offenen OB2-Kandidaten (secondCompetitors der DOB-Erkennung) für die Auswahl-Varianten im Bericht.
        ob1: paare.map(p => ({ startTime: p.firstOrderBlock.startTime, top: p.firstOrderBlock.top, bottom: p.firstOrderBlock.bottom, andere: p.secondCompetitors })) });
    }
    return { obs, mitEngulfing: liste.length, entries };
  }

  // Ausgang über dieselbe Logik wie das dobSetup (M1, SL vor TP in derselben Kerze = ambiguous). rMultiple 2 = TP 2R.
  const ausgang = (t, rMultiple = 2) => evaluateDoubleOrderBlockOutcome({ direction: t.direction, entryTime: t.entryTime, entryPrice: t.entryPrice,
    stopPrice: t.stopPrice, candles: m1Marked.slice(lowerBound(m1Marked, t.entryTime)), evaluatedAt: dataEnd, instrument: symbol, rMultiple });
  // Wird ein Preis-Target vor dem SL erreicht? Über denselben Ausgang mit dem R-Abstand des Targets.
  const zuTarget = (t, preis) => {
    if (preis == null) return null;
    const r = Math.abs(preis - t.entryPrice) / Math.abs(t.stopPrice - t.entryPrice);
    return { r: +r.toFixed(2), status: ausgang(t, r).status };
  };

  return { kette, pruefe, kraftFelder, bosDerKerze, sessionEnden, sessionEntries, sessionEngulfings, standZu, eindeutig: ts3EinEntryEinTrade, ausgang, zuTarget, dataEnd, m1Marked, m5Marked };
}
