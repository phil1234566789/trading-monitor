// Ursachensuche: die Trades, die im Lauf .debug/<B> gegenüber .debug/<A> neu sind (LQ-Sweep + DOB v6). Je Trade Sweep-Quelle, Lage des
// Levels zu OB1, Trends, Suchrichtung, Inducements, SL und Verlauf bis zum Ausgang. Nur lesen.
// Aufruf: node analysis/top-down-wurzel/m15LongUrsachen.mjs [A=ts3-lq-wurzel] [B=ts3-lq-wurzel-m15-kraft]
import fs from 'node:fs';
import path from 'node:path';
import { ladeTs3, root } from '../ts3-jahressuche/ts3Laden.mjs';
import { tradeSetup3LqSweepTrades } from '../../src/tradeSetup3LqSweepAuswahl.js';
const [A = 'ts3-lq-wurzel', B = 'ts3-lq-wurzel-m15-kraft', SYMBOL = 'XAUUSD'] = process.argv.slice(2);
const lies = d => fs.readdirSync(path.join(root, '.debug', d)).filter(f => f.startsWith(`${SYMBOL}-`)).flatMap(f => JSON.parse(fs.readFileSync(path.join(root, '.debug', d, f), 'utf8')).rows);
const id = r => `${r.direction}:${r.ob1.startTime}:${r.ob2.startTime}`, alt = new Set(tradeSetup3LqSweepTrades(lies(A)).map(id)), alle = tradeSetup3LqSweepTrades(lies(B));
const ctx = await ladeTs3(SYMBOL), { analyzeChain, strukturAnalyse, m5Suchrichtung, lsInducementTier, PANE_LOAD, BAR_SEC, markIgnoredCandles, htfObCandles } = ctx.lib;
const offset = s => ctx.berlin.berlinOffsetMinutes(s * 1000), TF = { '4h': '4H', '1h': '1H', '15m': 'M15', '5m': 'M5' };
const b = t => (t == null ? '–' : new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(t * 1000).replace(',', ''));
const kette = asOf => analyzeChain({ instrument: SYMBOL, ...Object.fromEntries(PANE_LOAD.map(([bar, n]) => { const sec = BAR_SEC[TF[bar]];
  const rows = markIgnoredCandles(ctx.candles[bar].filter(c => c.time + sec <= asOf).slice(-n), ctx.sessions, offset); return [bar, bar === '5m' ? rows : htfObCandles(rows, ctx.sessions, offset)]; })) }, { stand: asOf });
const zeile = (r, neu) => {
  const asOf = (Math.floor(r.entryTime / 300) + 1) * 300, c = kette(asOf), a4 = strukturAnalyse(c, { tf: '4H', asOf }), a1 = strukturAnalyse(c, { tf: '1H', asOf }), a5 = strukturAnalyse(c, { tf: 'M5', asOf });
  const s = m5Suchrichtung(c, { asOf }), l = r.ls, risiko = r.entryPrice - r.stopPrice, d = r.direction === 'long' ? 1 : -1;
  const nach = ctx.candles['5m'].filter(k => k.time >= Math.floor(r.entryTime / 300) * 300 && k.time <= (r.r2.recognizedAt ?? r.entryTime + 86400));
  const mfe = Math.max(0, ...nach.map(k => (d > 0 ? k.high - r.entryPrice : r.entryPrice - k.low))) / Math.abs(risiko);
  // Inducements gegen den Trade: lebende LS der Gegenseite (Long: geholte Hochs) auf 4H/1H, Major zuerst.
  const gegen = [['4H', a4], ['1H', a1]].flatMap(([tf, a]) => a.ls.filter(x => x.typ === (d > 0 ? 'high' : 'low')).map(x => `${tf} ${lsInducementTier(x.zeit, x.sweepZeit)} ${b(x.zeit)}@${x.preis}`));
  const andere = a5.ls.filter(x => x.typ === l.typ && !(x.zeit === l.zeit && x.preis === l.preis) && x.sweepZeit >= r.ob1.recognizedAt - 6 * 3600);
  return [`${neu ? 'NEU ' : 'alt '} Gold-${d > 0 ? 'Long' : 'Short'} ${b(r.entryTime)} (${r.r2.status}) replay=${asOf + 300}`,
    `  Sweep: ${l.obKante ? (l.obTf ?? 'M5') + '-OB-Kante' : 'Pivot'} ${b(l.zeit)} @${l.preis}, geholt ${b(l.sweepZeit)}, Level-Alter ${((l.sweepZeit - l.zeit) / 3600).toFixed(1)} h, Sweep bis Entry ${Math.round((r.entryTime - l.sweepZeit) / 60)} min, Regel ${l.regel}`,
    `  OB1 ${b(r.ob1.startTime)} ${r.ob1.bottom}–${r.ob1.top}; Level in OB1: ${l.preis >= r.ob1.bottom && l.preis <= r.ob1.top}; Level-OB beginnt mit OB1: ${Math.abs(l.zeit - r.ob1.startTime) < 900}; Sweep-Kerze = OB1-Retest: ${l.sweepZeit === r.ob1RetestZeit}; Extrem ${r.extrem.preis} (${(l.preis - r.extrem.preis).toFixed(2)} unter dem Level)`,
    `  andere lebende ${l.typ}-LS der M5 Analyse (Sweep ab 6 h vor OB1): ${andere.map(x => `${x.obKante ? (x.obTf ?? 'M5') + '-Kante' : 'Pivot'} ${b(x.zeit)}@${x.preis} sw ${b(x.sweepZeit)}`).join(' | ') || 'keine'}`,
    `  Trend 4H ${a4.trend} / 1H ${a1.trend} / M5 ${a5.trend}; h1Swing ok ${r.ok.h1Swing}; Suchrichtung ${s ? s.richtungen.join('+') : '–'}${s?.inducement ? ` (${s.inducement.tf} Major ${b(s.inducement.zeit)})` : ''}`,
    `  Inducements gegen den Trade: ${gegen.join(' | ') || 'keine'}`,
    `  Kraft M5: ${a5.targets.filter(t => t.art === 'target').map(t => `${t.seite} ${t.wahrscheinlichkeit}`).join(' / ')}`,
    `  Entry ${r.entryPrice}, SL ${r.stopPrice} (${Math.abs(risiko).toFixed(2)} $), Entry-OB ${r.entryObArt} ${b(r.entryOb.startTime)}, BOS vor DOB ${r.bosVorDob}; Ausgang ${b(r.r2.recognizedAt)} nach ${Math.round(((r.r2.recognizedAt ?? r.entryTime) - r.entryTime) / 60)} min, bestes Stück vorher ${mfe.toFixed(2)} R`].join('\n');
};
for (const r of alle) console.log(zeile(r, !alt.has(id(r))) + '\n');
await ctx.server.close(); process.exit(0);
