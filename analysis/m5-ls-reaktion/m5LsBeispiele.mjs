// Erzeugt src/chartTechnik/caseCandles/m5LsBeispiele.js: 20 positive und 10 negative Beispiele für den M5-LS der M5 Analyse (LS nur mit
// LS-Reaktion IN, Level = Zickzack-Pivot oder OB-Kante). Je Asset eine M5-Reihe (03.–12.12.2026), die Stände schneiden sie wie der Replay ab.
// Jeder Stand wird nachgerechnet. Aufruf: node analysis/m5-ls-reaktion/m5LsBeispiele.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ladeTs3, root } from '../ts3-jahressuche/ts3Laden.mjs';

const VON = Date.parse('2026-12-03T00:00:00Z') / 1000, BIS = Date.parse('2026-12-12T00:00:00Z') / 1000, reihen = {}, alle = [];
const stunde = t => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', hour: '2-digit', hourCycle: 'h23' }).format(t * 1000));
for (const s of ['XAUUSD', 'GBPUSD']) {
  const ctx = await ladeTs3(s), { strukturAnalyse, analyzeChain } = ctx.lib;
  const m5 = ctx.candles['5m'].filter(c => c.time >= VON && c.time < BIS).map(({ time, open, high, low, close }) => ({ time, open, high, low, close }));
  reihen[s] = m5.map(c => [c.time, c.open, c.high, c.low, c.close]);
  const zu = (asOf, messung) => strukturAnalyse(analyzeChain({ instrument: s, '5m': m5.filter(c => c.time + 300 <= asOf) }), { tf: 'M5', asOf, messung }).ls;
  const zeigt = (asOf, l) => zu(asOf).some(x => x.typ === l.typ && x.zeit === l.zeit && x.sweepZeit === l.sweepZeit);
  const tod = l => m5.find(c => c.time >= l.reaktion.umkehrObBekannt && (l.typ === 'high' ? c.close > l.preis : c.close < l.preis))?.time ?? null;
  for (const l of zu(BIS, 'kandidaten')) {
    const h = stunde(l.sweepZeit), r = l.reaktion, basis = { s, typ: l.typ, zeit: l.zeit, preis: l.preis, sweepZeit: l.sweepZeit, kante: !!l.obKante };
    if (h < 8 || h >= 21 || l.frueherSchenkel || l.sweepZeit < VON + 3 * 86400) continue;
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
// Je Gruppe reihum über Asset, Seite und Art (Pivot/OB-Kante), jede Sweep-Kerze nur einmal.
const nimm = (liste, n) => {
  const gruppen = [...Map.groupBy(liste.sort((a, b) => b.sweepZeit - a.sweepZeit), b => `${b.s}:${b.typ}:${b.kante}`).values()], wahl = [], kerzen = new Set();
  for (let i = 0; wahl.length < n && i < 100; i++) for (const g of gruppen) {
    const b = g.find(x => !kerzen.has(`${x.s}:${x.sweepZeit}`));
    if (!b || wahl.length >= n) continue;
    kerzen.add(`${b.s}:${b.sweepZeit}`); g.splice(g.indexOf(b), 1); wahl.push(b);
  }
  return wahl;
};
const wahl = [...nimm(alle.filter(b => b.da), 20), ...nimm(alle.filter(b => b.grund === 'offen'), 3), ...nimm(alle.filter(b => b.grund === 'tot'), 3),
  ...nimm(alle.filter(b => b.grund === 'sweepReactionInterrupted'), 2), ...nimm(alle.filter(b => b.grund === 'sweepExtremeBroken'), 2)];
console.log('Kandidaten', alle.length, 'gewählt', wahl.length, '\n' + wahl.map(b => `${b.s.slice(0, 3)} ${b.typ} ${b.kante ? 'Kante' : 'Pivot'} ${b.da ? 'LS' : 'kein LS'} ${b.grund} ${new Date(b.stand * 1000).toISOString().slice(5, 16)}Z`).join('\n'));
fs.writeFileSync(path.join(root, 'src/chartTechnik/caseCandles/m5LsBeispiele.js'),
  `// M5-Kerzen 03.–12.12.2026 (Gold, GBP) und Stände für die M5-LS-Fälle (strukturAnalyse.cases.js). Erzeugt von analysis/m5-ls-reaktion/m5LsBeispiele.mjs.\n// Kerze = [time, open, high, low, close].\nexport const M5_LS_KERZEN = ${JSON.stringify(reihen).replace(/\],\[/g, '],\n[')};\nexport const M5_LS_BEISPIELE = ${JSON.stringify(wahl).replace(/\},\{/g, '},\n{')};\n`);
process.exit(0);
