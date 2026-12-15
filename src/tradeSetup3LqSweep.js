// Trade-Setup 3.0, Setup „LQ-Sweep + DOB“: die Suche. Kandidaten = M5-OBs mit M1-Engulfing (Finder d wie Setup 1); je Kandidat die
// DOB-Paare seiner Richtung mit Stand am Entry und die Bedingungen aus chartTechnik tradeSetup3LqSweep. Kausal wie src/tradeSetup3.js:
// DOB-Erkennung, OB-Liste und Struktur-Kette je Entry neu aus den bis dahin geschlossenen Kerzen.
import { tradeSetup3LqSweep, detectOrderBlocks, orderBlockRecognitionTimes, detectLiquidityLevels } from './chartTechnik/index.ts';
import { detectDoubleOrderBlocks } from './doubleOrderBlocks.js';
import { evaluateLiquiditySweepReaction, LS_REACTION_EXTREME_PERIOD } from './liquiditySweepReaction.js';
import { detectSetupObs } from './tradeSetup.js';
import { obMinimum } from './instrumentConfig.js';

export { tradeSetup3LqSweepTrades } from './tradeSetup3LqSweepAuswahl.js';

// LS-Reaktion eines M5-Analyse-LS mit Stand der übergebenen M5-Kerzen: OBs, Kerzen ohne ignorierte und P2-Pivots wie im LQ-Algo
// (liquiditySweepSelection.js). Ein gesweeptes Hoch ist dort dir 1.
export function lsReaktionZu(m5Candles, symbol) {
  const clean = m5Candles.filter(c => !c.ignored), m5 = { obs: detectSetupObs(m5Candles, obMinimum(symbol, '5m')), candles: clean, pivots: detectLiquidityLevels(clean, LS_REACTION_EXTREME_PERIOD) };
  return l => evaluateLiquiditySweepReaction({ dir: l.typ === 'high' ? 1 : -1, ls: { price: l.preis, touchedTime: l.sweepZeit } }, m5);
}

// k = tradeSetup3Suche(...) (Kerzen, Kette, Sessions). Eine Zeile je Entry × Paar, sobald der OB1-Retest des Paars ein Sweep im Trend ist.
export function tradeSetup3LqSweepEntries(k, symbol, at) {
  const { obs, liste } = k.sessionEngulfings(at), rows = [];
  for (const { z, direction, grob, E } of liste) {
    const stand = k.standZu(E), sign = z.dir;
    const paare = detectDoubleOrderBlocks({ ...stand, options: { engulfingRoute: true } }).pairs.filter(p => p.direction === direction && p.recognizedAt <= E
      && (p.secondOrderBlock.startTime === z.startTime ? p.entries.d?.entryTime === E : z.startTime > p.secondOrderBlock.startTime));
    if (!paare.length) continue;
    // Geometrie des Entry-OB und die Liste der OBs mit Stand E, nicht aus einem späteren Stand der Session.
    const erkannt = orderBlockRecognitionTimes(stand.m5Candles, '5m');
    const obsE = detectOrderBlocks(stand.m5Candles, '5m', true, obMinimum(symbol, '5m')).filter(o => o.dir === sign && erkannt.get(o.startTime) <= E);
    if (!obsE.some(o => o.startTime === z.startTime && o.top === z.top && o.bottom === z.bottom)) continue;
    const chain = k.kette(E), lsReaktion = lsReaktionZu(stand.m5Candles, symbol), e = { direction, entryTime: E, entryPrice: grob.entryPrice, stopPrice: grob.stopLoss };
    for (const p of paare) {
      const istOb2 = p.secondOrderBlock.startTime === z.startTime;
      const res = tradeSetup3LqSweep(chain, { asOf: E, lsReaktion, direction, entryPrice: e.entryPrice, obs: obsE.map(o => ({ startTime: o.startTime, top: o.top, bottom: o.bottom, recognizedAt: erkannt.get(o.startTime) })), entryOb: { startTime: z.startTime, istOb2 },
        pair: { ob1RetestZeit: p.firstRetest.candleTime, ob2RecognizedAt: p.secondOrderBlock.recognizedAt, recognizedAt: p.recognizedAt } });
      if (!res.ok.sweep || !res.ok.ob1Retest) continue;
      const kurz = o => ({ startTime: o.startTime, top: o.top, bottom: o.bottom, recognizedAt: o.recognizedAt });
      rows.push({ ...e, retestTime: grob.retestTime, entryOb: { ...kurz(z), istOb2 }, ob1: kurz(p.firstOrderBlock), ob2: kurz(p.secondOrderBlock),
        ob1RetestZeit: p.firstRetest.candleTime, dobZeit: p.recognizedAt, ...res, r2: k.ausgang(e), zuM5Protected: k.zuTarget(e, res.m5Protected) });
    }
  }
  return { obs, mitEngulfing: liste.length, rows };
}

