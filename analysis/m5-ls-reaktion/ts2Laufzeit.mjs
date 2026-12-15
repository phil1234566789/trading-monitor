// Laufzeit der LS-Reaktion im Chart („TS2.0“) je Chartfenster, aufgeteilt nach Schritten, daneben die M5-Analyse am selben Stand.
// Eingaben wie der Chart: M5 ab dem D1-Anker (höchstens 15000, mindestens 2500), H1 2500, D1 300. Ohne H1-Level der Marktstruktur
// (nur M5-Setups). Aufruf: node analysis/m5-ls-reaktion/ts2Laufzeit.mjs [XAUUSD] [ISO-Stände, Komma]
import { performance } from 'node:perf_hooks';
import { ladeTs3 } from '../ts3-jahressuche/ts3Laden.mjs';

const SYMBOL = process.argv[2] ?? 'XAUUSD';
const STAENDE = (process.argv[3] ?? '2026-05-14T14:30:00Z,2026-06-09T19:40:00Z,2026-09-14T08:10:00Z,2026-12-14T15:00:00Z').split(',').map(s => Date.parse(s) / 1000);
const ctx = await ladeTs3(SYMBOL), load = p => ctx.server.ssrLoadModule(p);
const [{ filterLsReactionCandidates }, { setup1Inputs, detectSetup1 }, { TRADE_SETUP_OB_SWEEP_PROFILE }, { prepareM5StructureContext }, { buildHistoricalDailyAnchors }, ts3]
  = await Promise.all(['/src/lsReaction.js', '/src/setup1Detection.js', '/src/tradeSetup.js', '/src/m5StructureContext.js', '/src/dailyPivotAnchors.js', '/src/tradeSetup3.js'].map(load));
const { markIgnoredCandles, strukturAnalyse, hasUninterruptedSweepReaction } = ctx.lib, offset = s => ctx.berlin.berlinOffsetMinutes(s * 1000);
const d1 = await (await load('/src/forexCandles.js')).fetchInitialCandles(SYMBOL, '1D', 600, Date.now());
const zeit = async f => { const t = performance.now(); const r = await f(); return [r, performance.now() - t]; };
const k = ts3.tradeSetup3Suche({ symbol: SYMBOL, candles: ctx.candles, sessions: ctx.sessions });
const sessionConfigs = ctx.sessions.map(s => ({ ...s, instrument: SYMBOL }));
const out = [];
for (const at of STAENDE) {
  const bis = (rows, sec) => rows.filter(c => c.time + sec <= at);
  const h1 = bis(ctx.candles['1h'], 3600).slice(-2500), d = bis(d1, 86400).slice(-300), m5Alle = bis(ctx.candles['5m'], 300);
  // Wie m5HistoryCount (lsReactionContextLoader.js): Anker, der am Anfang des Chartfensters galt.
  const anker = buildHistoricalDailyAnchors(d, h1).findLast(a => a.knownAt <= h1.at(-Math.ceil(2500 / 12) - 24).time);
  const n = Math.min(15000, Math.max(2500, anker ? h1.filter(c => c.time >= anker.structureStartTime - 3600).length * 12 : 2500));
  const m5 = m5Alle.slice(-n), chart = markIgnoredCandles(m5.slice(-2500), ctx.sessions, offset);
  const [setups, tSetup] = await zeit(() => {
    const inputs = setup1Inputs(SYMBOL, chart, { sweepSourceProfile: TRADE_SETUP_OB_SWEEP_PROFILE }), { shorts, longs } = detectSetup1(inputs, [], []);
    return [...shorts, ...longs].filter(s => hasUninterruptedSweepReaction(s, inputs.setupObs, inputs.clean)).map(s => ({ ...s, instrument: SYMBOL }));
  });
  const eingabe = { instrument: SYMBOL, m5Candles: m5, h1Candles: h1, d1Candles: d, evaluatedAt: at, settings: {}, sessionConfigs, sweepSourceProfile: TRADE_SETUP_OB_SWEEP_PROFILE };
  const [res, tPolicy] = await zeit(() => filterLsReactionCandidates({ ...eingabe, setups, includeChain: true }));
  const [, tKontext] = await zeit(() => prepareM5StructureContext({ ...eingabe }));
  const [chain, tKette] = await zeit(() => k.kette(at));
  const [, tAlt] = await zeit(() => strukturAnalyse(k.kette(at), { tf: 'M5', asOf: at, ohneLsReaktion: true }));
  const [a, tAnalyse] = await zeit(() => strukturAnalyse(chain, { tf: 'M5', asOf: at }));
  const gruende = {}; for (const x of res.assessments) if (x.status === 'unknown') gruende[x.reason] = (gruende[x.reason] ?? 0) + 1;
  console.log(new Date(at * 1000).toISOString(), 'Anker', anker && new Date(anker.structureStartTime * 1000).toISOString(), 'M5 ab', new Date(m5[0].time * 1000).toISOString(), gruende);
  out.push({ stand: new Date(at * 1000).toISOString().slice(0, 16), m5: m5.length, setups: setups.length, passed: res.counts.passed, unmet: res.counts.unmet, unknown: res.counts.unknown,
    'Setups ms': Math.round(tSetup), 'LS-Reaktion ms': Math.round(tPolicy), 'ein Strukturkontext ms': Math.round(tKontext), 'M5-Analyse Kette ms': Math.round(tKette), 'M5-Analyse vorher ms (mit Kette)': Math.round(tAlt), 'M5-Analyse LS ms': Math.round(tAnalyse), 'M5-Analyse-LS': a.ls.length });
}
console.table(out);
await ctx.server.close();
process.exit(0);
