// Trade-Setup 3.0, Setup „LQ-Sweep + DOB“, vom DOB aus (Philip: „Lass lieber DOBs erkennen. Dann bei jedem DOB prüfen, ob es ein valides
// setup gibt“). Aufbau wie checkDobTradeSetup (src/dobTradeSetup.js): Eingabe in dobLiveWindowInput-Form, einmal die DOB-Erkennung, dann je
// Paar die Entry-Kandidaten ab dem DOB: die Engulfing an OB2 (Route d) und die Engulfings neuer M5-OBs in Trade-Richtung. Ob ein Kandidat
// trägt, entscheidet nur chartTechnik tradeSetup3LqSweep mit Stand am Kandidaten; der erste Treffer ist der Entry des DOB.
import { tradeSetup3LqSweep, TRADE_SETUP_3_LQ_BEDINGUNGEN, detectOrderBlocks, orderBlockRecognitionTimes, m5ObEngulfingEntry } from './chartTechnik/index.ts';
import { detectDoubleOrderBlocks } from './doubleOrderBlocks.js';
import { obMinimum } from './instrumentConfig.js';

export { tradeSetup3LqSweepTrades } from './tradeSetup3LqSweepAuswahl.js';
export const TRADE_SETUP_3_LQ_DOB_VERSION = 'ts3-lq-dob-first';

const ersteFehlende = u => TRADE_SETUP_3_LQ_BEDINGUNGEN.find(b => !u.ok[b]) ?? null;
const kurz = o => ({ startTime: o.startTime, top: o.top, bottom: o.bottom, recognizedAt: o.recognizedAt });
// M5-OBs einer Richtung aus den bis asOf geschlossenen M5 (Erkennung wie detectDoubleOrderBlocks).
function obsBis(m5Candles, instrument, asOf, dir) {
  const c = m5Candles.filter(k => k.time + 300 <= asOf), erkannt = orderBlockRecognitionTimes(c, '5m');
  return detectOrderBlocks(c, '5m', true, obMinimum(instrument, '5m')).filter(o => o.dir === dir && erkannt.get(o.startTime) <= asOf)
    .map(o => kurz({ ...o, recognizedAt: erkannt.get(o.startTime) }));
}

// input: dobLiveWindowInput-Form (instrument, evaluatedAt, m5Candles, m1Candles, liveFrom) plus kette(asOf) → Struktur-2.0-Kette mit internem
// Zickzack 4H/1H/M5 (Lauf: tradeSetup3Suche().kette, Watcher: dobStructure2Chain) und gegenBos (TRADE_SETUP_3_LQ_GEGEN_BOS).
// memo (optional, Map): Urteile je Kandidat über mehrere Aufrufe; ein Urteil hängt nur an Kerzen bis zur Entry-Zeit und ändert sich nicht.
// setups = je DOB der erste Treffer; rejected = DOBs ohne Treffer mit der ersten fehlenden Bedingung des letzten Kandidaten.
export function checkLqSweepDobSetup(input) {
  const { instrument, evaluatedAt, kette, gegenBos = 'historie', memo = new Map() } = input;
  const dob = detectDoubleOrderBlocks({ ...input, options: { ...input.options, engulfingRoute: true } });
  const jetzt = { 1: obsBis(input.m5Candles, instrument, evaluatedAt, 1), [-1]: obsBis(input.m5Candles, instrument, evaluatedAt, -1) };
  const obsZu = new Map(), setups = [], rejected = [];
  for (const pair of dob.pairs.filter(p => p.recognizedAt >= (input.liveFrom ?? -Infinity))) {
    const dir = pair.direction === 'long' ? 1 : -1, ob2 = pair.secondOrderBlock, d = pair.entries.d, fertig = `${gegenBos}:${pair.id}:${pair.firstRetest.candleTime}`;
    // Ein DOB trägt einen Entry: steht er (oder ist das Sweep-Extrem überboten), suchen spätere Aufrufe nicht neu.
    if (memo.has(fertig)) { const f = memo.get(fertig); (f.treffer ? setups : rejected).push(f.zeile); continue; }
    // Kandidaten: OB2 über seine Route d (= Entstehen des DOB), sonst M5-OBs, die nach OB2 starten; deren Engulfing erst ab dem DOB.
    const kandidaten = [
      ...(d?.status === 'ready' ? [{ ob: { ...kurz(ob2), istOb2: true }, E: d.entryTime, entryPrice: d.entryPrice, stopPrice: d.stopPrice, retestTime: d.retestTime }] : []),
      ...jetzt[dir].filter(o => o.startTime > ob2.startTime).flatMap(o => {
        const g = m5ObEngulfingEntry({ orderBlock: { top: o.top, bottom: o.bottom, recognizedAt: Math.max(o.recognizedAt, pair.recognizedAt) },
          direction: pair.direction, m1Candles: input.m1Candles, instrument });
        return g.status === 'ready' && g.entryTime <= evaluatedAt ? [{ ob: { ...o, istOb2: false }, E: g.entryTime, entryPrice: g.entryPrice, stopPrice: g.stopLoss, retestTime: g.retestTime }] : [];
      })].sort((a, b) => a.E - b.E || a.ob.startTime - b.ob.startTime);
    let treffer = null, letzter = null;
    const gruende = [];
    for (const k of kandidaten) {
      const key = `${gegenBos}:${pair.id}:${pair.firstRetest.candleTime}:${k.ob.startTime}:${k.ob.top}:${k.ob.bottom}:${k.E}`;
      if (!memo.has(key)) memo.set(key, urteil(pair, k));
      const u = memo.get(key);
      gruende.push({ entryTime: k.E, obStart: k.ob.startTime, reason: u ? ersteFehlende(u) : 'entryObGeometrie' });
      if (!u) continue;
      letzter = u;
      if (letzter.treffer) { treffer = letzter; break; }
      // Sweep-Extrem überboten: kein späterer Kandidat kann noch tragen.
      if (letzter.ok.ob1Retest && !letzter.ok.extremHaelt) break;
    }
    const basis = { id: `${pair.id}:lq`, pairId: pair.id, instrument, direction: pair.direction, gegenBos, dobZeit: pair.recognizedAt,
      ob1: kurz(pair.firstOrderBlock), ob2: kurz(ob2), ob1RetestZeit: pair.firstRetest.candleTime };
    const zeile = treffer ? { ...basis, ...treffer, route: 'd', recognizedAt: treffer.entryTime }
      : { ...basis, kandidaten: kandidaten.length, reason: letzter ? ersteFehlende(letzter) : kandidaten.length ? 'entryObGeometrie' : 'keinEntryKandidat', gruende };
    (treffer ? setups : rejected).push(zeile);
    if (treffer || (letzter?.ok.ob1Retest && !letzter.ok.extremHaelt)) memo.set(fertig, { treffer: !!treffer, zeile });
  }
  return { version: TRADE_SETUP_3_LQ_DOB_VERSION, gegenBos, evaluatedAt, dobVersion: dob.version, setups, rejected };

  // Urteil eines Kandidaten mit Stand E: OB-Liste und Entry-OB-Geometrie aus den bis E geschlossenen M5 (der Entry-OB muss dort so stehen).
  function urteil(pair, k) {
    const dir = pair.direction === 'long' ? 1 : -1, oKey = `${dir}:${k.E}`;
    if (!obsZu.has(oKey)) obsZu.set(oKey, obsBis(input.m5Candles, instrument, k.E, dir));
    const obsE = obsZu.get(oKey);
    if (!k.ob.istOb2 && !obsE.some(o => o.startTime === k.ob.startTime && o.top === k.ob.top && o.bottom === k.ob.bottom)) return null;
    const res = tradeSetup3LqSweep(kette(k.E), { asOf: k.E, direction: pair.direction, entryPrice: k.entryPrice, obs: obsE, gegenBos,
      entryOb: { startTime: k.ob.startTime, istOb2: k.ob.istOb2 },
      pair: { ob1: { top: pair.firstOrderBlock.top, bottom: pair.firstOrderBlock.bottom }, ob1RetestZeit: pair.firstRetest.candleTime,
        ob2StartTime: pair.secondOrderBlock.startTime, ob2RecognizedAt: pair.secondOrderBlock.recognizedAt, recognizedAt: pair.recognizedAt } });
    return { ...res, entryTime: k.E, entryPrice: k.entryPrice, stopPrice: k.stopPrice, retestTime: k.retestTime, entryOb: k.ob };
  }
}
