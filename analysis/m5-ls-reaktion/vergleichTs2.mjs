// Vergleich der LS: TS2.0 (LS-Reaktion im Chart, filterLsReactionCandidates) gegen die M5 Analyse (strukturAnalyse M5). Je bestandenem
// TS2.0-Setup wird die M5 Analyse an dessen Erkennungszeit gefragt. Schreibt .debug/m5-ls-reaktion/<symbol>.json und
// analysis/m5-ls-reaktion/vergleich-<symbol>.md. Ohne H1-Level der Marktstruktur (nur M5-Setups).
// Aufruf: node analysis/m5-ls-reaktion/vergleichTs2.mjs XAUUSD 2026-01-01 2026-12-14
import fs from 'node:fs';
import path from 'node:path';
import { ladeTs3, root } from '../ts3-jahressuche/ts3Laden.mjs';

const [SYMBOL = 'XAUUSD', VON = '2026-01-01', BIS = '2026-12-14'] = process.argv.slice(2);
const von = Date.parse(`${VON}T00:00:00Z`) / 1000, bis = Date.parse(`${BIS}T00:00:00Z`) / 1000;
const ctx = await ladeTs3(SYMBOL), load = p => ctx.server.ssrLoadModule(p);
const [{ filterLsReactionCandidates }, { setup1Inputs, detectSetup1 }, { TRADE_SETUP_OB_SWEEP_PROFILE }, { buildHistoricalDailyAnchors }, ts3, forex]
  = await Promise.all(['/src/lsReaction.js', '/src/setup1Detection.js', '/src/tradeSetup.js', '/src/dailyPivotAnchors.js', '/src/tradeSetup3.js', '/src/forexCandles.js'].map(load));
const { markIgnoredCandles, strukturAnalyse, hasUninterruptedSweepReaction, m5Zonen } = ctx.lib, offset = s => ctx.berlin.berlinOffsetMinutes(s * 1000);
const d1 = await forex.fetchInitialCandles(SYMBOL, '1D', 600, Date.now());
const k = ts3.tradeSetup3Suche({ symbol: SYMBOL, candles: ctx.candles, sessions: ctx.sessions }), sessionConfigs = ctx.sessions.map(s => ({ ...s, instrument: SYMBOL }));
const bar = t => Math.floor(t / 300) * 300, m5Alle = ctx.candles['5m'];

// 1. TS2.0: Fenster wie der Chart (2500 M5), alle 2000 Kerzen ein Stand; jedes Setup wird an seiner eigenen Erkennungszeit beurteilt.
const ts2 = new Map();
const staende = m5Alle.filter((c, i) => c.time >= von && c.time < bis && i % 2000 === 0).map(c => c.time);
staende.push(Math.min(bis, m5Alle.at(-1).time + 300));
for (const at of staende) {
  const zu = (rows, sec) => rows.filter(c => c.time + sec <= at);
  const h1 = zu(ctx.candles['1h'], 3600).slice(-2500), d = zu(d1, 86400).slice(-300), m5Bis = zu(m5Alle, 300);
  if (h1.length < 300 || m5Bis.length < 2500) continue;
  const anker = buildHistoricalDailyAnchors(d, h1).findLast(a => a.knownAt <= h1.at(-Math.ceil(2500 / 12) - 24).time);
  const n = Math.min(15000, Math.max(2500, anker ? h1.filter(c => c.time >= anker.structureStartTime - 3600).length * 12 : 2500));
  const m5 = m5Bis.slice(-n), inputs = setup1Inputs(SYMBOL, markIgnoredCandles(m5.slice(-2500), ctx.sessions, offset), { sweepSourceProfile: TRADE_SETUP_OB_SWEEP_PROFILE });
  const { shorts, longs } = detectSetup1(inputs, [], []);
  const setups = [...shorts, ...longs].filter(s => hasUninterruptedSweepReaction(s, inputs.setupObs, inputs.clean)).map(s => ({ ...s, instrument: SYMBOL }));
  const res = filterLsReactionCandidates({ instrument: SYMBOL, m5Candles: m5, h1Candles: h1, d1Candles: d, evaluatedAt: at, settings: {}, sessionConfigs, sweepSourceProfile: TRADE_SETUP_OB_SWEEP_PROFILE, setups });
  for (const a of res.assessments) {
    if (a.status !== 'passed' || a.setup.obStartTime < von) continue;
    const quellen = (a.passedSources?.length ? a.passedSources : [{ level: a.setup.ls, timeframe: '5M' }]).filter(q => q.timeframe === '5M');
    if (quellen.length) ts2.set(`${a.setup.dir}:${a.setup.obStartTime}`, { dir: a.setup.dir, obStart: a.setup.obStartTime, bekannt: a.setup.obStartTime + 600,
      quellen: quellen.map(q => ({ preis: q.level.price, zeit: q.level.pivotTime, touch: bar(q.level.fineTouchedTime ?? q.level.touchedTime), art: q.level.sourceKind ?? 'liquidity' })) });
  }
  console.error(`${SYMBOL} TS2.0 bis ${new Date(at * 1000).toISOString().slice(0, 10)}: ${ts2.size} LS`);
}

// 2. M5 Analyse an der Erkennungszeit jedes TS2.0-Setups. Kandidaten = alle gültigen Level der M5 Analyse samt Reaktion, ungefiltert.
const zeilen = [], nurM5 = new Map(), heuteWeg = new Map(), heuteNeu = new Map(), key = l => `${l.typ}:${l.zeit}:${l.sweepZeit}`;
let i = 0;
for (const s of [...ts2.values()].sort((a, b) => a.bekannt - b.bekannt)) {
  const chain = k.kette(s.bekannt), typ = s.dir === 1 ? 'high' : 'low', touchs = new Set(s.quellen.map(q => q.touch));
  const a = strukturAnalyse(chain, { tf: 'M5', asOf: s.bekannt }), alt = strukturAnalyse(chain, { tf: 'M5', asOf: s.bekannt, messung: 'vorher' });
  const kand = strukturAnalyse(chain, { tf: 'M5', asOf: s.bekannt, messung: 'kandidaten' }).ls.filter(l => l.typ === typ);
  const trifft = l => s.quellen.some(q => q.zeit === l.zeit && q.preis === l.preis && q.touch === l.sweepZeit);
  const ls = a.ls.filter(l => l.typ === typ), q = s.quellen[0], c = kand.find(trifft);
  const pivots = chain.levels.M5.pivots, obs = m5Zonen(chain);
  const levelDa = s.quellen.some(x => x.art === 'orderBlock' ? obs.some(z => z.startTime === x.zeit && z.dir === -s.dir && z.knownAt <= s.bekannt)
    : pivots.some(p => p.zeit === x.zeit && p.preis === x.preis && p.knownAt <= s.bekannt));
  const befund = ls.some(trifft) ? 'gleich' : ls.some(l => touchs.has(l.sweepZeit)) ? 'gleiche Sweep-Kerze, anderes Level'
    : c && c.reaktion.status === 'in' ? 'fehlt: Reaktion IN, aber Schluss jenseits des Levels (LS schon tot)'
      : c ? `fehlt: Reaktion der M5 Analyse ${c.reaktion.status === 'out' ? 'OUT' : 'offen'}`
        : levelDa ? 'fehlt: Level da, Gültigkeit der Struktur 2.0 verwirft es (Q10)'
          : q.art === 'orderBlock' ? 'fehlt: OB der Kante gibt es in der M5 Analyse nicht' : 'fehlt: kein Pivot des M5-Zickzacks an diesem Level';
  zeilen.push({ dir: s.dir, bekannt: s.bekannt, obStart: s.obStart, preis: q.preis, zeit: q.zeit, touch: q.touch, art: q.art, befund });
  // Umgekehrt: frische M5-LS (Sweep in den letzten 12 h), die TS2.0 an dieser Sweep-Kerze nie als bestanden führt. Dazu alt gegen neu.
  const frisch = l => l.sweepZeit >= s.bekannt - 12 * 3600, hat = (liste, l) => liste.some(x => key(x) === key(l));
  for (const l of a.ls.filter(frisch)) { nurM5.set(key(l), { ...l, gesehen: s.bekannt }); if (!hat(alt.ls, l)) heuteNeu.set(key(l), { ...l, gesehen: s.bekannt }); }
  for (const l of alt.ls.filter(frisch)) if (!hat(a.ls, l)) heuteWeg.set(key(l), { ...l, gesehen: s.bekannt });
  if (++i % 100 === 0) console.error(`${SYMBOL} M5 Analyse ${i}/${ts2.size}`);
}
const ts2Touch = new Set([...ts2.values()].flatMap(s => s.quellen.map(q => `${s.dir === 1 ? 'high' : 'low'}:${q.touch}`)));
const nur = [...nurM5.values()].filter(l => !ts2Touch.has(`${l.typ}:${l.sweepZeit}`)).sort((a, b) => a.sweepZeit - b.sweepZeit);
// Ein LS, der an einem späteren Stand doch erscheint, ist nicht weg, nur später da.
for (const x of heuteWeg.keys()) if (nurM5.has(x)) heuteWeg.delete(x);
fs.mkdirSync(path.join(root, '.debug', 'm5-ls-reaktion'), { recursive: true });
fs.writeFileSync(path.join(root, '.debug', 'm5-ls-reaktion', `${SYMBOL}.json`), JSON.stringify({ SYMBOL, VON, BIS, zeilen, nur, heuteWeg: [...heuteWeg.values()], heuteNeu: [...heuteNeu.values()] }));

const berlin = t => new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(t * 1000);
const link = t => `https://phil1234566789.github.io/trading-monitor/#/?instrument=${SYMBOL}&bar=5m&replay=${bar(t) + 300}`;
const name = SYMBOL === 'XAUUSD' ? 'Gold' : SYMBOL.slice(0, 3), px = p => p.toFixed(SYMBOL === 'XAUUSD' ? 2 : 5);
const zahl = Map.groupBy(zeilen, z => z.befund), reihen = ['gleich', 'gleiche Sweep-Kerze, anderes Level', ...[...zahl.keys()].filter(b => b.startsWith('fehlt')).sort()];
const lsTabelle = liste => ['| Seite | Level | Level-Zeit | Sweep-Kerze | Art | Chart |', '|---|---|---|---|---|---|',
  ...liste.sort((a, b) => a.sweepZeit - b.sweepZeit).map(l => `| ${name} ${l.typ === 'high' ? 'Hoch' : 'Tief'} | ${px(l.preis)} | ${berlin(l.zeit)} | ${berlin(l.sweepZeit)} | ${l.obKante ? 'OB-Kante' : 'Pivot'} | [Chart](${link(l.gesehen)}) |`), ''];
const md = [`# LS-Vergleich TS2.0 gegen M5 Analyse · ${name} ${VON} bis ${BIS}`, '',
  'TS2.0 = bestandene LS-Reaktion-Setups des Charts (nur M5-Quellen, ohne H1-Level). Die M5 Analyse wird an der Erkennungszeit jedes Setups gefragt (Umkehr-OB + 2 Kerzen).',
  'M5 Analyse: LS nur mit Reaktion IN, Level = Zickzack-Pivots und OB-Kanten, Ende mit dem ersten Schluss jenseits des Levels.', '',
  `| Befund | Anzahl | Anteil |`, '|---|---|---|', ...reihen.filter(b => zahl.has(b)).map(b => `| ${b} | ${zahl.get(b).length} | ${(100 * zahl.get(b).length / zeilen.length).toFixed(1)} % |`), `| **TS2.0-LS gesamt** | ${zeilen.length} | |`, '',
  `Umgekehrt: ${nur.length} frische M5-LS, die TS2.0 an dieser Sweep-Kerze nicht als bestanden führt. Gegenüber der M5 Analyse vor dem Umbau (an diesen Ständen, Sweep in den letzten 12 h): ${heuteNeu.size} LS neu, ${heuteWeg.size} fallen weg.`, '',
  ...reihen.filter(b => b !== 'gleich' && zahl.has(b)).flatMap(b => [`## ${b} (${zahl.get(b).length})`, '', '| Richtung | Level | Level-Zeit | Sweep-Kerze | Umkehr-OB | Art | Chart |', '|---|---|---|---|---|---|---|',
    ...zahl.get(b).map(z => `| ${name}-${z.dir === 1 ? 'Short (Hoch)' : 'Long (Tief)'} | ${px(z.preis)} | ${berlin(z.zeit)} | ${berlin(z.touch)} | ${berlin(z.obStart)} | ${z.art === 'orderBlock' ? 'OB-Kante' : 'Pivot'} | [Chart](${link(z.bekannt)}) |`), '']),
  `## Nur in der M5 Analyse (${nur.length})`, '', ...lsTabelle(nur),
  `## Vor dem Umbau gezeigt, jetzt nicht mehr (${heuteWeg.size})`, '', ...lsTabelle([...heuteWeg.values()]),
  `## Neu gegenüber vor dem Umbau (${heuteNeu.size})`, '', ...lsTabelle([...heuteNeu.values()])];
fs.writeFileSync(path.join(root, 'analysis', 'm5-ls-reaktion', `vergleich-${SYMBOL.toLowerCase()}.md`), md.join('\n'));
console.log(md.slice(0, 18).join('\n'));
await ctx.server.close();
process.exit(0);
