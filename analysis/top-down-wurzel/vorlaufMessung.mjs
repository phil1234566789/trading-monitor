// Wie viel Vorlauf braucht die Top-down-Wurzel (chain.js, WURZEL_VORLAUF_SEC), damit die Struktur an der Wurzel dieselbe ist wie mit der
// ganzen Historie? Je Stand: Kette ohne stand (alle Kerzen), daraus die Wurzeln; dann Ketten mit stand und verschiedenen Vorläufen.
// Verglichen werden die Swing-Ranges ab der Wurzel, Trend, LS, Targets, Trend-POI. Nur lesen.
// Aufruf: node analysis/top-down-wurzel/vorlaufMessung.mjs [XAUUSD] [Anzahl Stände]
import { performance } from 'node:perf_hooks';
import { ladeTs3 } from '../ts3-jahressuche/ts3Laden.mjs';

const [SYMBOL = 'XAUUSD', N = '40'] = process.argv.slice(2);
const ctx = await ladeTs3(SYMBOL), lib = ctx.lib;
const { analyzeChain, strukturAnalyse, swingRanges, PANE_LOAD, BAR_SEC, markIgnoredCandles, htfObCandles, WURZEL_VORLAUF_SEC } = lib;
const offset = s => ctx.berlin.berlinOffsetMinutes(s * 1000), TF = { '4h': '4H', '1h': '1H', '15m': 'M15', '5m': 'M5' };
const b = t => (t == null ? '–' : new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(t * 1000).replace(',', ''));
const m5 = ctx.candles['5m'], von = Date.parse('2026-03-02T00:00Z') / 1000, kand = m5.filter(c => c.time >= von && !c.ignored && new Date(c.time * 1000).getUTCHours() >= 7 && new Date(c.time * 1000).getUTCHours() < 19);
const STAENDE = Array.from({ length: Number(N) }, (_, i) => kand[Math.floor((i + 0.5) * kand.length / Number(N))].time + 300);
const bars = asOf => Object.fromEntries(PANE_LOAD.map(([bar, n]) => { const sec = BAR_SEC[TF[bar]];
  const rows = markIgnoredCandles(ctx.candles[bar].filter(c => c.time + sec <= asOf).slice(-n), ctx.sessions, offset); return [bar, bar === '5m' ? rows : htfObCandles(rows, ctx.sessions, offset)]; }));
const rng = r => `${r.richtung} ${b(r.start.zeit)}→${b(r.ende?.zeit)}`;
function bild(chain, tf, asOf, ab) {
  const a = strukturAnalyse(chain, { tf, asOf });
  return { trend: a.trend ?? '–', swing: swingRanges(chain, { tf, asOf }).filter(r => r.start.zeit >= ab).map(rng).join(' | '),
    ls: a.ls.filter(l => l.zeit >= ab).map(l => `${l.typ}@${l.preis}/${b(l.sweepZeit)}`).join(' | '),
    targets: a.targets.map(t => `${t.art} ${t.seite} ${t.preis} ${t.wahrscheinlichkeit ?? ''}`).join(' | '), poi: a.trendPoi ? `${a.trendPoi.preis}` : '–' };
}
const REF = 45 * 86400, VORLAUF = [600, 43200, 86400, 2 * 86400, 5 * 86400];
const name = m => `M5-Vorlauf ${(m / 86400).toFixed(2)} T`;
const diff = Object.fromEntries(VORLAUF.map(v => [name(v), { 'M5 trend': 0, 'M5 swing': 0, 'M5 ls': 0, 'M5 targets': 0, 'M5 poi': 0, 'ms Kette': 0, 'ms M5-Analyse': 0 }]));
const heute = { kette: 0, a4: 0, a1: 0, a5: 0 }, neu = { a4: 0, a1: 0 }, tage = { '1H': [], M5: [] }, bsp = [];
const zeit = f => { const t = performance.now(); const r = f(); return [r, performance.now() - t]; };
let n = 0;
for (const asOf of STAENDE) {
  const B = { instrument: SYMBOL, ...bars(asOf) };
  const [voll, tk] = zeit(() => analyzeChain(B)); heute.kette += tk;
  for (const [k, tf] of [['a4', '4H'], ['a1', '1H'], ['a5', 'M5']]) heute[k] += zeit(() => strukturAnalyse(voll, { tf, asOf }))[1];
  WURZEL_VORLAUF_SEC.M5 = REF;
  const ref = analyzeChain(B, { stand: asOf }), w1 = ref.levels['1H'].wurzel, w5 = ref.levels.M5.wurzel;
  if (w1 == null || w5 == null) { console.log(`${b(asOf)}: keine Wurzel (1H ${b(w1)}, M5 ${b(w5)})`); continue; }
  n++; tage['1H'].push((asOf - w1) / 86400); tage.M5.push((asOf - w5) / 86400);
  const soll = bild(ref, 'M5', asOf, w5);
  for (const v of VORLAUF) {
    WURZEL_VORLAUF_SEC.M5 = v; const d = diff[name(v)];
    const [c, t1] = zeit(() => analyzeChain(B, { stand: asOf })); d['ms Kette'] += t1;
    if (v === 2 * 86400) { neu.a4 += zeit(() => strukturAnalyse(c, { tf: '4H', asOf }))[1]; neu.a1 += zeit(() => strukturAnalyse(c, { tf: '1H', asOf }))[1]; }
    const [ist, t2] = zeit(() => bild(c, 'M5', asOf, w5)); d['ms M5-Analyse'] += t2;
    for (const f of Object.keys(soll)) if (soll[f] !== ist[f]) { d[`M5 ${f}`]++; if (v >= 86400 && bsp.length < 60) bsp.push(`${name(v)} · ${b(asOf)} M5 ${f} (Wurzel ${b(w5)})\n   lang: ${soll[f]}\n   kurz: ${ist[f]}`); }
  }
}
const r = x => Math.round(x / STAENDE.length), q = (a, p) => [...a].sort((x, y) => x - y)[Math.floor(p * (a.length - 1))].toFixed(1);
for (const d of Object.values(diff)) { d['ms Kette'] = r(d['ms Kette']); d['ms M5-Analyse'] = r(d['ms M5-Analyse']); }
console.log(`\n${SYMBOL}, ${n} Stände mit Wurzel von ${STAENDE.length} (${b(STAENDE[0])} bis ${b(STAENDE.at(-1))})`);
console.log(`heute je Stand: Kette ${r(heute.kette)} ms, Analyse 4H ${r(heute.a4)} / 1H ${r(heute.a1)} / M5 ${r(heute.a5)} ms; mit Wurzel: Analyse 4H ${r(neu.a4)} / 1H ${r(neu.a1)} ms`);
for (const tf of ['1H', 'M5']) console.log(`Tage von der Wurzel ${tf} bis zum Stand: Median ${q(tage[tf], 0.5)}, 90 % ${q(tage[tf], 0.9)}, max ${q(tage[tf], 1)}`);
console.log('Abweichungen gegen 45 Tage Vorlauf:'); console.table(diff); console.log(bsp.join('\n'));
await ctx.server.close();
