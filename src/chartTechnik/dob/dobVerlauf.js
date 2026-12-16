// DOB als Ereignis der fortgeschriebenen M5-Analyse (kettenVerlauf mit M1). Erkannt wird an jedem M5-Schluss auf dem Live-Fenster, weil
// eine gröbere Erkennung (je Session) Paare zu früh zeigt oder verliert; Lauf, Chart und Watcher lesen so dasselbe Ereignis.
import { detectDoubleOrderBlocks } from './doubleOrderBlocks.js';
import { dobLiveWindowInput, dobGridInputAt, DOB_LIVE_LOOKBACK_SEC } from './dobLiveWindow.js';

// Route d (M1-Engulfing an OB2) gehört zum Ereignis: Trade-Setup 3.0 entsteht an ihr.
const OPTIONS = Object.freeze({ engulfingRoute: true });

// m5/m1: markierte Gesamtreihen (markIgnoredCandles), aufsteigend.
export function dobVerlauf({ instrument, m5, m1 }) {
  const grid = { symbol: instrument, m5Marked: m5, m1Marked: m1 };
  // Paare aus dem Vorlauf vor dem Marktschluss gehören zur Vorsession (liveFrom); das Ereignis kennt nur die der laufenden Session.
  // stats/status bleiben die der Erkennung über das ganze Fenster.
  const stand = at => {
    const live = dobLiveWindowInput(dobGridInputAt(grid, at, DOB_LIVE_LOOKBACK_SEC));
    const res = detectDoubleOrderBlocks({ ...live, options: OPTIONS });
    return { live, res: { ...res, pairs: res.pairs.filter(p => p.recognizedAt >= live.liveFrom) } };
  };
  let letzter = null;
  // DOB-Stand am M5-Schluss asOf; der Lauf fragt je Schritt mehrfach denselben Stand.
  function dob(asOf) {
    if (letzter?.asOf !== asOf) letzter = { asOf, res: stand(asOf).res };
    return letzter.res;
  }
  // Erste Sichtung je DOB (Paar + OB1-Retest).
  const ereignisse = [], gesehen = new Set();
  let i = 0;
  function dobEreignisse(bis) {
    for (; i < m5.length && m5[i].time + 300 <= bis; i++) {
      const at = m5[i].time + 300, { live, res } = stand(at);
      if (!live.m1Candles.length) continue;
      for (const pair of res.pairs) {
        const key = `${pair.id}:${pair.firstRetest.candleTime}`;
        if (gesehen.has(key)) continue;
        gesehen.add(key);
        ereignisse.push({ erkanntBei: at, pair });
      }
    }
    return ereignisse.filter(e => e.erkanntBei <= bis);
  }
  return { dob, dobEreignisse };
}
