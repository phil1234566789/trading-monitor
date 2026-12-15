// Erzeugt src/chartTechnik/caseCandles/m15KantenBeispiele.js: Beispiele für M15-OB-Kanten als LQ-Level der M5 Analyse (20 mit LS, 10 ohne).
// M5-Reihe = die der M5-LS-Beispiele (m5LsBeispiele.js), dazu die M15-Kerzen desselben Zeitraums. Jeder Stand wird nachgerechnet.
// Aufruf: node analysis/m5-ls-reaktion/m15KantenBeispiele.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ladeTs3, root } from '../ts3-jahressuche/ts3Laden.mjs';
import { M5_LS_KERZEN } from '../../src/chartTechnik/caseCandles/m5LsBeispiele.js';

const reihen = {}, alle = [];
for (const s of ['XAUUSD', 'GBPUSD']) {
  const ctx = await ladeTs3(s), { strukturAnalyse, analyzeChain } = ctx.lib;
  const m5 = M5_LS_KERZEN[s].map(([time, open, high, low, close]) => ({ time, open, high, low, close })), VON = m5[0].time, BIS = m5.at(-1).time + 300;
  const m15 = ctx.candles['15m'].filter(c => c.time >= VON && c.time < BIS).map(({ time, open, high, low, close }) => ({ time, open, high, low, close }));
  reihen[s] = m15.map(c => [c.time, c.open, c.high, c.low, c.close]);
  const zu = (asOf, messung) => strukturAnalyse(analyzeChain({ instrument: s, '5m': m5.filter(c => c.time + 300 <= asOf), '15m': m15.filter(c => c.time + 900 <= asOf) }), { tf: 'M5', asOf, messung }).ls;
  const zeigt = (asOf, l) => zu(asOf).some(x => x.obTf === 'M15' && x.typ === l.typ && x.zeit === l.zeit && x.sweepZeit === l.sweepZeit);
  const tod = l => m5.find(c => c.time >= l.reaktion.umkehrObBekannt && (l.typ === 'high' ? c.close > l.preis : c.close < l.preis))?.time ?? null;
  for (const l of zu(BIS, 'kandidaten').filter(l => l.obTf === 'M15')) {
    const r = l.reaktion, basis = { s, typ: l.typ, zeit: l.zeit, preis: l.preis, sweepZeit: l.sweepZeit };
    if (l.frueherSchenkel) continue;
    const probe = (stand, da, grund) => { if (stand <= BIS && zeigt(stand, l) === da) alle.push({ ...basis, stand, da, grund, umkehrOb: r.umkehrOb }); };
    if (r.status === 'in') {
      const t = tod(l);
      if (t == null || t > r.umkehrObBekannt) probe(r.umkehrObBekannt, true, 'in');
      probe(l.sweepZeit + 300, false, 'offen');
      if (t != null) probe(t + 300, false, 'tot');
    } else if (r.status === 'out') probe(r.umkehrObBekannt ?? l.sweepZeit + 3600, false, r.grund);
  }
  await ctx.server.close();
}
const nimm = (liste, n) => {
  const gruppen = [...Map.groupBy(liste.sort((a, b) => b.sweepZeit - a.sweepZeit), b => `${b.s}:${b.typ}:${b.grund}`).values()], wahl = [], kerzen = new Set();
  for (let i = 0; wahl.length < n && i < 100; i++) for (const g of gruppen) {
    const b = g.find(x => !kerzen.has(`${x.s}:${x.sweepZeit}`));
    if (!b || wahl.length >= n) continue;
    kerzen.add(`${b.s}:${b.sweepZeit}`); g.splice(g.indexOf(b), 1); wahl.push(b);
  }
  return wahl;
};
const wahl = [...nimm(alle.filter(b => b.da), 20), ...nimm(alle.filter(b => !b.da), 10)];
console.log('Kandidaten', alle.length, 'mit LS', alle.filter(b => b.da).length, 'gewählt', wahl.length, '\n' + wahl.map(b => `${b.s.slice(0, 3)} ${b.typ} ${b.da ? 'LS' : 'kein LS'} ${b.grund} ${new Date(b.stand * 1000).toISOString().slice(5, 16)}Z`).join('\n'));
fs.writeFileSync(path.join(root, 'src/chartTechnik/caseCandles/m15KantenBeispiele.js'),
  `// M15-Kerzen zum Zeitraum der M5-LS-Beispiele (Gold, GBP) und Stände für die M15-OB-Kanten-Fälle (strukturAnalyse.cases.js). Erzeugt von\n// analysis/m5-ls-reaktion/m15KantenBeispiele.mjs. Kerze = [time, open, high, low, close].\nexport const M15_KANTEN_KERZEN = ${JSON.stringify(reihen).replaceAll('],[', '],\n[')};\nexport const M15_KANTEN_BEISPIELE = ${JSON.stringify(wahl).replaceAll('},{', '},\n{')};\n`);
process.exit(0);
