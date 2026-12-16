// Was die Regel „hinterer OB2“ (secondOrderBlock 'rear') am bestehenden DOB-Setup ändern würde, wenn sie dort Standard wäre:
// DOB-Paare und Entries (Routen a/b, TP 2R) je Sessionende, einmal 'all' und einmal 'rear'. Nur Messung, der Standard bleibt 'all'.
import { ladeTs3 } from './ts3Laden.mjs';
import { ts3Kern } from './ts3Kern.mjs';
import { dobGridInputAt, DOB_LIVE_LOOKBACK_SEC } from '../../src/chartTechnik/index.ts';
import { dobEntryKey, dobBackOb2 } from '../../src/dobEntryKey.js';

const SYMBOL = 'XAUUSD', ctx = await ladeTs3(SYMBOL), k = ts3Kern({ symbol: SYMBOL, ...ctx });
const grid = { symbol: SYMBOL, m5Marked: k.m5Marked, m1Marked: k.m1Marked };
const lauf = secondOrderBlock => {
  let paare = 0; const trades = new Map();
  for (const at of k.sessionEnden(0)) {
    const live = ctx.dobLiveWindowInput(dobGridInputAt(grid, at, DOB_LIVE_LOOKBACK_SEC));
    if (!live.m1Candles.length) continue;
    const r = ctx.dob.detectDoubleOrderBlocks({ ...live, options: { secondOrderBlock } });
    for (const p of r.pairs.filter(p => p.recognizedAt >= live.liveFrom)) {
      paare++;
      for (const e of Object.values(p.entries)) if (e.status === 'ready') {
        const t = { direction: p.direction, entryTime: e.entryTime, entryPrice: e.entryPrice, stopPrice: e.stopPrice };
        // Ausgang neu bis Datenende (Trades laufen über den Sessionschluss), wie dobGridTrades.
        t.status = k.ausgang(t).status;
        const key = dobEntryKey(t), o = trades.get(key);
        trades.set(key, o ? dobBackOb2(o, t) : t);
      }
    }
  }
  const l = [...trades.values()].sort((a, b) => a.entryTime - b.entryTime), w = l.filter(t => t.status === 'success').length, x = l.filter(t => t.status === 'loss').length;
  let s = 0, peak = 0, dd = 0;
  for (const t of l) { s += t.status === 'success' ? 2 : t.status === 'loss' ? -1 : 0; peak = Math.max(peak, s); dd = Math.max(dd, peak - s); }
  return { modus: secondOrderBlock, paare, trades: l.length, win: w, loss: x, winrate: `${(w / (w + x) * 100).toFixed(1)} %`, maxDd: dd, sumR: s };
};
console.table([lauf('all'), lauf('rear')]);
await ctx.server.close();
