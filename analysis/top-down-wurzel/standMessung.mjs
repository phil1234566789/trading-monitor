// Stand-Messung der M5 Analyse mit Top-down-Wurzel: je Stand LQ-Sweeps (davon M15-OB-Kanten), Kraft der Targets, Laufzeit. Nur lesen.
// Aufruf: node analysis/top-down-wurzel/standMessung.mjs [XAUUSD] [Stände] > datei  (zwei Läufe per diff vergleichen)
import { ladeTs3 } from '../ts3-jahressuche/ts3Laden.mjs';
const [SYMBOL = 'XAUUSD', N = '120'] = process.argv.slice(2);
const ctx = await ladeTs3(SYMBOL), { analyzeChain, strukturAnalyse, PANE_LOAD, BAR_SEC, markIgnoredCandles, htfObCandles } = ctx.lib;
const offset = s => ctx.berlin.berlinOffsetMinutes(s * 1000), TF = { '4h': '4H', '1h': '1H', '15m': 'M15', '5m': 'M5' };
const b = t => new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(t * 1000).replace(',', '');
const stunde = t => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', hour: '2-digit', hourCycle: 'h23' }).format(t * 1000));
const m5 = ctx.candles['5m'].filter(c => c.time >= Date.parse('2026-03-02') / 1000 && stunde(c.time) >= 8 && stunde(c.time) < 21);
const STAENDE = Array.from({ length: Number(N) }, (_, i) => m5[Math.floor((i + 0.5) * m5.length / Number(N))].time + 300);
const sum = { staende: 0, ls: 0, m15: 0, msKette: 0, msM5: 0, kraft: {} };
for (const asOf of STAENDE) {
  const B = { instrument: SYMBOL, ...Object.fromEntries(PANE_LOAD.map(([bar, n]) => { const sec = BAR_SEC[TF[bar]];
    const rows = markIgnoredCandles(ctx.candles[bar].filter(c => c.time + sec <= asOf).slice(-n), ctx.sessions, offset); return [bar, bar === '5m' ? rows : htfObCandles(rows, ctx.sessions, offset)]; })) };
  let t = performance.now(); const chain = analyzeChain(B, { stand: asOf }); sum.msKette += performance.now() - t;
  t = performance.now(); const a = strukturAnalyse(chain, { tf: 'M5', asOf }); sum.msM5 += performance.now() - t;
  const k = a.targets.filter(x => x.art === 'target').map(x => `${x.seite} ${x.wahrscheinlichkeit}`).join(' / ') || '–';
  sum.staende++; sum.ls += a.ls.length; sum.m15 += a.ls.filter(l => l.obTf === 'M15').length; sum.kraft[k] = (sum.kraft[k] ?? 0) + 1;
  console.log(`${b(asOf)} replay=${asOf} · LS ${a.ls.filter(l => l.typ === 'high').length} Hoch/${a.ls.filter(l => l.typ === 'low').length} Tief, M15 ${a.ls.filter(l => l.obTf === 'M15').length} · ${k}`);
}
console.log(`SUMME ${SYMBOL}: ${sum.staende} Stände, ${sum.ls} LQ-Sweeps, davon ${sum.m15} M15-OB-Kanten · Kette ${Math.round(sum.msKette / sum.staende)} ms, M5 Analyse ${Math.round(sum.msM5 / sum.staende)} ms je Stand`);
console.log('KRAFT', JSON.stringify(sum.kraft));
await ctx.server.close(); process.exit(0);
