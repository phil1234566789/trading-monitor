// Trade-Setup 3.0, Kern der Jahressuche (reine Messung): Kandidaten = M5-OBs mit Engulfing-Entry (Finder d), die zum Entry OB2 eines DOB
// sind; je Kandidat die acht Bedingungen aus dem Brain-Task mit Stand am Entry. Alles kausal: jede Lib-Funktion bekommt nur Kerzen, die
// zum Entry geschlossen sind, die Struktur-2.0-Kette wird je Entry neu aus dem Pane-Fenster gebaut (wie der Chart im Replay).
import { dobGridInputAt } from '../../scripts/dobSetupGrid.mjs';
import { dobEntryKey, dobBackOb2 } from '../../src/dobEntryKey.js';
import { obMinimum } from '../../src/instrumentConfig.js';

const BAR_TF = { '4h': '4H', '1h': '1H', '15m': 'M15', '5m': 'M5' };
const lowerBound = (rows, t) => { let lo = 0, hi = rows.length; while (lo < hi) { const m = (lo + hi) >> 1; if (rows[m].time < t) lo = m + 1; else hi = m; } return lo; };

export function ts3Kern({ symbol, candles, sessions, lib, berlin, dob, outcome, gap, dobLiveWindowInput }) {
  const offset = sec => berlin.berlinOffsetMinutes(sec * 1000), mark = rows => lib.markIgnoredCandles(rows, sessions, offset);
  const m1Marked = mark(candles['1m']), m5Marked = mark(candles['5m']);
  const grid = { symbol, m5Marked, m1Marked };
  const dataEnd = m1Marked.at(-1).time + 60;

  // Kette wie src/dobStructure2Features.js (dobStructure2Chain): je Ebene die letzten PANE_LOAD geschlossenen Kerzen bis asOf.
  // Zusätzlich der interne Zickzack auf 4H (nur für das Merkmal „H4 intern“; Phase und BOS der Ebenen ändert er nicht).
  function kette(asOf) {
    const bars = Object.fromEntries(lib.PANE_LOAD.map(([bar, n]) => {
      const all = candles[bar], hi = lowerBound(all, asOf - lib.BAR_SEC[BAR_TF[bar]] + 1);
      const rows = mark(all.slice(Math.max(0, hi - n), hi));
      return [bar, bar === '5m' ? rows : lib.htfObCandles(rows, sessions, offset)];
    }));
    return lib.analyzeChain({ instrument: symbol, ...bars }, { internEbenen: ['4H', '1H', 'M5'] });
  }

  // Interner Schenkel einer Ebene mit Stand asOf: Richtung, Start (Kurs-Extrem) und Zahl der BOS in Schenkel-Richtung seit dem Wechsel.
  // Ein Gegen-BOS oder Docht-Bruch des Ursprungs wechselt den Schenkel (internerZickzack.js), damit ist ein früherer BOS aufgehoben.
  function intern(chain, tf, asOf) {
    const F = chain.levels[tf].intern, segs = F.segments.filter(s => s.knownAt <= asOf);
    const wechsel = segs.findLast(s => s.status === 'rueckwirkend');
    if (!wechsel) return { richtung: null, bos: 0, start: null, bosListe: [] };
    const richtung = segs.at(-1).richtung;
    const bosListe = F.bos.filter(b => b.knownAt <= asOf && b.knownAt >= wechsel.knownAt && b.richtung === richtung);
    return { richtung, bos: bosListe.length, start: wechsel.start, bosListe };
  }

  // Die acht Bedingungen (Nummern wie im Brain-Task) plus Merkmale. dir 'short' | 'long'.
  function pruefe(chain, asOf, dir, entryPrice) {
    const r = dir === 'long' ? 'up' : 'down', d = dir === 'long' ? 1 : -1;
    const m5 = lib.strukturAnalyse(chain, { tf: 'M5', asOf }), h1 = lib.strukturAnalyse(chain, { tf: '1H', asOf });
    const m5i = intern(chain, 'M5', asOf), h1i = intern(chain, '1H', asOf), h4i = intern(chain, '4H', asOf);
    const h4 = lib.phaseAt(chain.levels['4H'], asOf, { asOf });
    // Kraftquelle: lebende 1H-OB-Retests in Trendrichtung (strukturAnalyse.retests: berührt, nicht gebrochen, Target nicht erreicht).
    // tod: die Kraftquelle stirbt, sobald das Pivot des M5-Schenkels in die Box überboten wird (retestPivotTod, je Bruch-Art mitgemessen).
    const M5i = chain.levels.M5.intern;
    const boxen = (h1.trend === r ? h1.retests.filter(z => z.dir === d) : [])
      .map(z => ({ ...z, tod: Object.fromEntries(lib.RETEST_PIVOT_BRUCH.map(b => [b, lib.retestPivotTod(z, M5i, asOf, b)])) }));
    const passt = z => m5i.start && m5i.start.preis <= z.top && m5i.start.preis >= z.bottom && m5i.start.zeit >= z.retestZeit;
    const quelle = boxen.find(passt);
    const quelleMit = Object.fromEntries(lib.RETEST_PIVOT_BRUCH.map(b => [b, boxen.find(z => passt(z) && z.tod[b].totAb == null) ?? null]));
    const jenseits = p => Number.isFinite(p) && (p - entryPrice) * d > 0;
    // Short-/Long-Target der H1 Analyse (h4Targets): nur Merkmal, als Alternative zu Bedingung 6 mitgemessen.
    const target = h1.targets.find(t => t.art === 'target' && t.seite === dir && jenseits(t.preis));
    // Mitmessen: Extrem des laufenden 1H-Trends (Downtrend.low / Uptrend.high) und das nächste ungebrochene, nachgerückte Protected
    // der Gegenseite jenseits des Entrys (im Mustertrade das Protected Low aus dem Uptrend davor).
    const range = h1.ranges.at(-1), extrem = range?.richtung === r && jenseits(range.ende?.preis) ? range.ende.preis : null;
    const prot = h1.protected.filter(p => !p.ursprung && !p.choch && p.typ === (d > 0 ? 'high' : 'low') && jenseits(p.preis))
      .reduce((a, p) => (!a || Math.abs(p.preis - entryPrice) < Math.abs(a.preis - entryPrice) ? p : a), null);
    const ok = {
      m5Swing: m5.trend === r, m5Intern: m5i.richtung === r, m5Bos: m5i.richtung === r && m5i.bos >= 1, m5AusH1Box: !!quelle,
      h1Retest: boxen.length > 0, h1Target: extrem != null || !!prot, h1Swing: h1.trend === r, h1Intern: h1i.richtung === r };
    return { ok, m5Trend: m5.trend, m5Intern: m5i.richtung, m5Bos: m5i.richtung === r ? m5i.bos : 0, m5BosListe: m5i.bosListe, m5Start: m5i.start,
      h1Trend: h1.trend, h1Intern: h1i.richtung, boxen, quelle: quelle ?? null, quelleMit, h1Target: target?.preis ?? null, h1TargetWahrsch: target?.wahrscheinlichkeit ?? null,
      h1Extrem: extrem, h1Protected: prot?.preis ?? null, h4Phase: h4.phase ?? null, h4Richtung: h4.richtung ?? null, h4Intern: h4i.richtung };
  }

  // Kraftquellen-Felder einer Rohzeile (Suche und Nachtrag schreiben dieselbe Form).
  const box = z => z && { startTime: z.startTime, retestZeit: z.retestZeit, top: z.top, bottom: z.bottom, tod: z.tod };
  const kraftFelder = p => ({ boxen: p.boxen.map(box), quelle: box(p.quelle), quelleMit: Object.fromEntries(Object.entries(p.quelleMit).map(([b, z]) => [b, box(z)])) });

  // Löst die Kerze eines M5-OB (startTime = Impulskerze C2) einen internen M5-BOS in Trade-Richtung aus? Philip: „die guten M5 OBs sind
  // die, die einen BOS auslösen“ (XAU 12.11. 05:25 → BOS-3 des Levels 05:10). null = nein.
  function bosDerKerze(chain, zeit, dir, asOf) {
    const b = chain.levels.M5.intern.bos.find(b => b.zeit === zeit && b.richtung === (dir === 'long' ? 'up' : 'down') && b.knownAt <= asOf);
    return b ? { nr: b.nr, levelZeit: b.level.zeit, level: b.level.preis } : null;
  }

  // Sessions = Stücke zwischen zwei Marktschlüssen (wie dobLiveWindowStart); ein OB verfällt am ersten Schluss nach seiner Erkennung.
  function sessionEnden(startSec) {
    const out = [], m1 = candles['1m'];
    for (let i = 1; i < m1.length; i++) {
      const end = m1[i - 1].time + 60;
      if (end < m1[i].time && gap.m1GapCovered(symbol, end, m1[i].time) && end > startSec) out.push(end);
    }
    if (dataEnd > (out.at(-1) ?? 0)) out.push(dataEnd);
    return out;
  }

  // Alle Entries einer Session: jeder M5-OB (Erkennung wie in detectDoubleOrderBlocks) mit Engulfing-Entry E; dann die DOB-Erkennung mit
  // Stand E. Der OB zählt, wenn er dort OB2 eines Paars oder Retest-Kandidaten ist (OB1 reagiert, Gates und OB1-Hold bis E bestanden);
  // Geometrie und Entry kommen aus dem Stand E, nicht aus dem Sessionende.
  function sessionEntries(at) {
    const live = dobLiveWindowInput(dobGridInputAt(grid, at, 2 * 86400));
    if (!live.m1Candles.length) return { obs: 0, mitEngulfing: 0, entries: [] };
    // OBs aus jedem M5-Schluss der Session, nicht nur vom Sessionende: so entscheidet kein späterer Stand, welche OBs (und mit welcher
    // Geometrie) es zum Entry gab. Je Variante (Start, Richtung, Kanten) eine Engulfing-Suche; gültig wird nur, was der Stand E bestätigt.
    const m5 = live.m5Candles, zonen = new Map();
    for (let i = 3; i <= m5.length; i++) {
      const teil = m5.slice(0, i), erkannt = lib.orderBlockRecognitionTimes(teil, '5m');
      for (const z of lib.detectOrderBlocks(teil, '5m', true, obMinimum(symbol, '5m'))) {
        const recognizedAt = erkannt.get(z.startTime), key = `${z.dir}:${z.startTime}:${z.top}:${z.bottom}`;
        if (recognizedAt >= live.liveFrom && recognizedAt <= teil.at(-1).time + 300 && !zonen.has(key)) zonen.set(key, { ...z, recognizedAt });
      }
    }
    const entries = [];
    let mitEngulfing = 0;
    const gesehen = new Set();
    for (const z of zonen.values()) {
      const direction = z.dir === 1 ? 'long' : 'short';
      const grob = lib.m5ObEngulfingEntry({ orderBlock: { top: z.top, bottom: z.bottom, recognizedAt: z.recognizedAt }, direction, m1Candles: live.m1Candles, instrument: symbol });
      if (grob.status !== 'ready') continue;
      const E = grob.entryTime, einmal = `${z.dir}:${z.startTime}:${E}`;
      if (gesehen.has(einmal)) continue;
      gesehen.add(einmal);
      mitEngulfing++;
      const stand = dobLiveWindowInput(dobGridInputAt(grid, E, 2 * 86400));
      const res = dob.detectDoubleOrderBlocks({ ...stand, options: { retests: true, competitors: true } });
      const paare = [...res.pairs, ...(res.retests ?? [])].filter(p => p.direction === direction && p.secondOrderBlock.startTime === z.startTime && p.recognizedAt <= E);
      if (!paare.length) continue;
      const ob2 = paare[0].secondOrderBlock;
      const e = lib.m5ObEngulfingEntry({ orderBlock: ob2, direction, m1Candles: stand.m1Candles, instrument: symbol });
      if (e.status !== 'ready' || e.entryTime !== E) continue;
      entries.push({ direction, entryTime: E, entryPrice: e.entryPrice, stopPrice: e.stopLoss, retestTime: e.retestTime,
        ob2: { startTime: ob2.startTime, top: ob2.top, bottom: ob2.bottom, recognizedAt: ob2.recognizedAt },
        // Je tragendem OB1 die anderen offenen OB2-Kandidaten (secondCompetitors der DOB-Erkennung) für die Auswahl-Varianten im Bericht.
        ob1: paare.map(p => ({ startTime: p.firstOrderBlock.startTime, top: p.firstOrderBlock.top, bottom: p.firstOrderBlock.bottom, andere: p.secondCompetitors })) });
    }
    return { obs: new Set([...zonen.values()].map(z => `${z.dir}:${z.startTime}`)).size, mitEngulfing, entries };
  }

  // Ein Entry = ein Trade (src/dobEntryKey.js): tragen zwei OB2 dieselbe Engulfing, bleibt der hintere.
  const eindeutig = list => { const m = new Map(); for (const t of list) { const k = dobEntryKey(t), o = m.get(k); m.set(k, o ? dobBackOb2(o, t) : t); } return [...m.values()]; };

  // Ausgang über dieselbe Logik wie das dobSetup (M1, SL vor TP in derselben Kerze = ambiguous). rMultiple 2 = TP 2R.
  const ausgang = (t, rMultiple = 2) => outcome.evaluateDoubleOrderBlockOutcome({ direction: t.direction, entryTime: t.entryTime, entryPrice: t.entryPrice,
    stopPrice: t.stopPrice, candles: m1Marked.slice(lowerBound(m1Marked, t.entryTime)), evaluatedAt: dataEnd, instrument: symbol, rMultiple });
  // Wird ein Preis-Target vor dem SL erreicht? Über denselben Ausgang mit dem R-Abstand des Targets.
  const zuTarget = (t, preis) => {
    if (preis == null) return null;
    const r = Math.abs(preis - t.entryPrice) / Math.abs(t.stopPrice - t.entryPrice);
    return { r: +r.toFixed(2), status: ausgang(t, r).status };
  };

  return { kette, pruefe, kraftFelder, bosDerKerze, sessionEnden, sessionEntries, eindeutig, ausgang, zuTarget, dataEnd, m1Marked, m5Marked };
}
