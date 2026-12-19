// Trade-Setup 3.0, die Suche: Kandidaten = M5-OBs mit Engulfing-Entry (Route d), die zum Entry OB2 eines DOB sind; je Kandidat die acht
// Bedingungen (chartTechnik tradeSetup3) mit Stand am Entry. Alles kausal: jede Lib-Funktion bekommt nur Kerzen, die zum Entry geschlossen
// sind, die Struktur-2.0-Kette wird fortgeschrieben und liest je Entry nur bis dahin Bekanntes. Aufrufer: der Lauf dob-setup-v4
// (scripts/dobTradeSetup3Fill.mjs) und die Analyse-Skripte unter analysis/ts3-jahressuche/.
import { tradeSetup3, tradeSetup3ObBos, markIgnoredCandles, m5ObEngulfingEntry, detectDoubleOrderBlocks, dobM5OrderBlocks,
  evaluateDoubleOrderBlockOutcome, isMarketClose, untouchedOlderOrderBlocks, dobLiveWindowInput, dobGridInputAt, DOB_LIVE_LOOKBACK_SEC } from './chartTechnik/index.ts';
import { strukturKette } from './strukturKette.js';
import { berlinOffsetMinutes } from './berlinTime.js';
import { ts3EinEntryEinTrade } from './tradeSetup3Auswahl.js';

export { tradeSetup3Trades, ts3HintererOb2, ts3EinEntryEinTrade } from './tradeSetup3Auswahl.js';

const lowerBound = (rows, t) => { let lo = 0, hi = rows.length; while (lo < hi) { const m = (lo + hi) >> 1; if (rows[m].time < t) lo = m + 1; else hi = m; } return lo; };

export function tradeSetup3Suche({ symbol, candles, sessions }) {
  const offset = sec => berlinOffsetMinutes(sec * 1000), mark = rows => markIgnoredCandles(rows, sessions, offset);
  const m1Marked = mark(candles['1m']), m5Marked = mark(candles['5m']);
  const grid = { symbol, m5Marked, m1Marked };
  const dataEnd = m1Marked.at(-1).time + 60;

  // Kette fortgeschrieben über die ganze Historie ab festem Start, dieselbe wie im Chart-Pane (strukturKette).
  let verlauf;
  const v = () => (verlauf ??= strukturKette({ symbol, candles, sessions, m1Markiert: m1Marked }));
  const kette = asOf => v().zu(asOf), dob = asOf => v().dob(asOf);

  // Kraftquellen-Felder einer Rohzeile (Suche und Nachtrag schreiben dieselbe Form).
  const box = z => z && { startTime: z.startTime, retestZeit: z.retestZeit, top: z.top, bottom: z.bottom, tod: z.tod };
  const kraftFelder = p => ({ boxen: p.boxen.map(box), quelle: box(p.quelle), quelleOhneTod: box(p.quelleOhneTod), quelleMit: Object.fromEntries(Object.entries(p.quelleMit).map(([b, z]) => [b, box(z)])) });
  // e (optional): Zeile aus sessionEntries, nennt den Entry-OB.
  const pruefe = (chain, asOf, direction, entryPrice, e) => tradeSetup3(chain, { asOf, direction, entryPrice,
    entryOb: e ? { startTime: (e.entryOb ?? e.ob2).startTime, nachOb2: !!e.entryOb } : null });
  const bosDerKerze = (chain, zeit, direction, asOf) => tradeSetup3ObBos(chain, { zeit, direction, asOf });

  // Sessions = Stücke zwischen zwei Marktschlüssen (wie dobLiveWindowStart); als OB2 verfällt ein OB am ersten Schluss nach seiner Erkennung.
  function sessionEnden(startSec) {
    const out = [], m1 = candles['1m'];
    for (let i = 1; i < m1.length; i++) {
      const end = m1[i - 1].time + 60;
      if (end < m1[i].time && end > startSec && isMarketClose(m1, i - 1, symbol, m1[i].time)) out.push(end);
    }
    if (dataEnd > (out.at(-1) ?? 0)) out.push(dataEnd);
    return out;
  }

  // Alle Entries einer Session: jeder M5-OB (Erkennung wie in detectDoubleOrderBlocks) mit Engulfing-Entry E; dann die DOB-Erkennung mit
  // Stand E. Der OB zählt, wenn er dort OB2 eines Paars mit Route d ist (engulfingRoute in detectDoubleOrderBlocks, Entry genau E);
  // Geometrie und Entry kommen aus dem Stand E, nicht aus dem Sessionende.
  // M5-OBs einer Session mit ihrer M1-Engulfing (Finder d), je Variante (Start, Richtung, Kanten) höchstens einmal je Entry-Zeit.
  // Geteilt von beiden Setups (1H OB + DOB hier, LQ-Sweep + DOB in src/tradeSetup3LqSweep.js).
  function sessionEngulfings(at) {
    const live = dobLiveWindowInput(dobGridInputAt(grid, at, DOB_LIVE_LOOKBACK_SEC));
    if (!live.m1Candles.length) return { obs: 0, liste: [] };
    // OBs aus jedem M5-Schluss der Session, nicht nur vom Sessionende: so entscheidet kein späterer Stand, welche OBs (und mit welcher
    // Geometrie) es zum Entry gab. Je Variante (Start, Richtung, Kanten) eine Engulfing-Suche; gültig wird nur, was der Stand E bestätigt.
    const m5 = live.m5Candles, zonen = new Map();
    for (let i = 3; i <= m5.length; i++) {
      const teil = m5.slice(0, i);
      for (const z of dobM5OrderBlocks(teil, symbol)) {
        const key = `${z.dir}:${z.startTime}:${z.top}:${z.bottom}`;
        if (z.recognizedAt >= live.liveFrom && z.recognizedAt <= teil.at(-1).time + 300 && !zonen.has(key)) zonen.set(key, z);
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
  let aeltere;
  const standZu = E => {
    const live = dobLiveWindowInput(dobGridInputAt(grid, E, DOB_LIVE_LOOKBACK_SEC));
    return { ...live, olderOrderBlocks: (aeltere ??= untouchedOlderOrderBlocks({ instrument: symbol, m5Candles: m5Marked, m1Candles: m1Marked })).zu(live.liveFrom) };
  };

  function sessionEntries(at) {
    const { obs, liste } = sessionEngulfings(at), entries = [];
    for (const { z, direction, grob, E } of liste) {
      const stand = standZu(E);
      const res = detectDoubleOrderBlocks({ ...stand, options: { engulfingRoute: true, competitors: true } });
      const paare = res.pairs.filter(p => p.direction === direction && p.secondOrderBlock.startTime === z.startTime && p.entries.d?.entryTime === E);
      if (!paare.length) {
        // Neuer M5-OB nach OB2 eines stehenden DOB: nur nach gebrochener Gegenstruktur ein Entry-OB, das entscheidet tradeSetup3 (entryOb).
        // ponytail: nur die erste Engulfing des OB; entsteht das DOB erst danach, fehlt ein späterer Entry am selben OB.
        const davor = res.pairs.filter(p => p.direction === direction && p.secondOrderBlock.startTime < z.startTime && p.recognizedAt <= E);
        // Geometrie wie oben nur aus dem Stand E.
        if (!davor.length || !dobM5OrderBlocks(stand.m5Candles, symbol).some(o => o.dir === z.dir && o.startTime === z.startTime && o.top === z.top && o.bottom === z.bottom)) continue;
        const { startTime, top, bottom, recognizedAt } = davor.reduce((a, p) => (p.secondOrderBlock.startTime > a.secondOrderBlock.startTime ? p : a)).secondOrderBlock;
        entries.push({ direction, entryTime: E, entryPrice: grob.entryPrice, stopPrice: grob.stopLoss, retestTime: grob.retestTime,
          ob2: { startTime, top, bottom, recognizedAt }, entryOb: { startTime: z.startTime, top: z.top, bottom: z.bottom, recognizedAt: z.recognizedAt },
          ob1: davor.filter(p => p.secondOrderBlock.startTime === startTime).map(p => ({ startTime: p.firstOrderBlock.startTime, top: p.firstOrderBlock.top, bottom: p.firstOrderBlock.bottom, andere: [] })) });
        continue;
      }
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

  return { kette, dob, pruefe, kraftFelder, bosDerKerze, sessionEnden, sessionEntries, sessionEngulfings, standZu, eindeutig: ts3EinEntryEinTrade, ausgang, zuTarget, dataEnd, m1Marked, m5Marked };
}
