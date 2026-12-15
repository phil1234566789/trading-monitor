// Prüfpunkt Top-down-Wurzel: 1H-Inducements (LS der H1 Analyse), deren Pivot VOR dem 4H-Trendstart liegt, sieht 1H mit der Wurzel nicht
// mehr. Führt die 4H Analyse dasselbe Level (gleicher Preis) als 4H Inducement? Nur lesen. Aufruf: node …/h1LevelVorWurzel.mjs [XAUUSD] [Stände]
import { ladeTs3 } from '../ts3-jahressuche/ts3Laden.mjs';
const [SYMBOL = 'XAUUSD', N = '80'] = process.argv.slice(2);
const ctx = await ladeTs3(SYMBOL), { analyzeChain, strukturAnalyse, PANE_LOAD, BAR_SEC, markIgnoredCandles, htfObCandles, lsInducementTier } = ctx.lib;
const offset = s => ctx.berlin.berlinOffsetMinutes(s * 1000), TF = { '4h': '4H', '1h': '1H', '15m': 'M15', '5m': 'M5' };
const b = t => new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(t * 1000).replace(',', '');
const h1 = ctx.candles['1h'].filter(c => c.time >= Date.parse('2026-03-02') / 1000), STAENDE = Array.from({ length: Number(N) }, (_, i) => h1[Math.floor((i + 0.5) * h1.length / Number(N))].time + 3600);
const seen = new Map(); let mitWurzel = 0;
for (const asOf of STAENDE) {
  const B = { instrument: SYMBOL, ...Object.fromEntries(PANE_LOAD.filter(([bar]) => bar !== '5m').map(([bar, n]) => { const sec = BAR_SEC[TF[bar]];
    return [bar, htfObCandles(markIgnoredCandles(ctx.candles[bar].filter(c => c.time + sec <= asOf).slice(-n), ctx.sessions, offset), ctx.sessions, offset)]; })), '5m': [] };
  const alt = analyzeChain(B, { chain: ['4H', '1H'] }), neu = analyzeChain(B, { chain: ['4H', '1H'], stand: asOf }), w = neu.levels['1H'].wurzel;
  if (w == null) continue; mitWurzel++;
  const l4 = strukturAnalyse(neu, { tf: '4H', asOf }).ls, lNeu = strukturAnalyse(neu, { tf: '1H', asOf }).ls;
  for (const l of strukturAnalyse(alt, { tf: '1H', asOf }).ls) {
    if (l.zeit >= w || lNeu.some(x => x.zeit === l.zeit && x.typ === l.typ)) continue;
    const k = `${l.typ}|${l.zeit}|${l.sweepZeit}`, in4 = l4.find(x => x.typ === l.typ && x.preis === l.preis);
    if (!seen.has(k)) seen.set(k, { stand: asOf, w, l, in4 });
  }
}
const r = [...seen.values()];
console.log(`${SYMBOL}: ${mitWurzel} Stände mit Wurzel von ${STAENDE.length}; ${r.length} verschiedene 1H-Inducements mit Pivot vor dem 4H-Trendstart, davon ${r.filter(x => x.in4).length} auch als 4H Inducement geführt, ${r.filter(x => !x.in4).length} nicht.`);
for (const x of r) console.log(`${x.in4 ? 'auch 4H ' : 'nur 1H  '} ${x.l.typ === 'high' ? 'Hoch' : 'Tief'} ${b(x.l.zeit)} @${x.l.preis} ${lsInducementTier(x.l.zeit, x.l.sweepZeit)}, geholt ${b(x.l.sweepZeit)} · 4H-Trendstart ${b(x.w)} · Stand ${b(x.stand)} replay=${x.stand}`);
await ctx.server.close();
