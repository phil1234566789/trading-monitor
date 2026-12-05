// Nachlauf zu messeWenden.mjs: Für gehaltene Wenden, deren Strecke Str 2.0 später als Trend in Wende-Richtung zeigt, die live aber bis zum
// Ende des Folgeschenkels keinen solchen Trend zeigte, die erste Live-Anzeige ohne Deckel suchen (bis 60 Tage).
//   node analysis/wendepunkte/verzugVoll.mjs <GBPUSD|EURUSD> <4H|1H|M5> <JJJJ-MM> [range]   → ergänzt erkanntTrendVollBars in der Roh-Datei
import fs from 'node:fs';
import { phaseAt } from '../../src/chartTechnik/index.ts';
import { ladeKerzen, kette } from './daten.mjs';

const [inst, TF, monat, DEF] = process.argv.slice(2);
const datei = `local-data/wendepunkte/roh${DEF === 'range' ? '-range' : ''}/${inst}-${TF}-${monat}.jsonl`;
const rows = fs.readFileSync(datei, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
const DIR = { up: 1, down: -1 };
const offen = rows.filter(w => w.hielt && DIR[w.phaseSpaeter.phase] === (w.seite === 'long' ? 1 : -1) && w.erkanntTrendBars == null);
if (offen.length) {
  const von = Date.parse(`${monat}-01T00:00Z`) / 1000;
  // Wie messeWenden.mjs, M5 bis 60 Tage nach Monatsende, damit 1H die Kind-Phase für die ganze Suche hat.
  const chain = kette(inst, ladeKerzen(inst), { m5Von: von - 70 * 86400, m5Bis: von + 92 * 86400 });
  const L = chain.levels[TF], sec = L.sec;
  for (const w of offen) {
    const d = w.seite === 'long' ? 1 : -1, tW = w.zeit + sec;
    w.erkanntTrendVollBars = null;
    for (const c of L.candles) {
      if (c.time <= w.zeit) continue;
      const t = c.time + sec;
      if (t > tW + 60 * 86400) break;
      const p = phaseAt(L, t, { asOf: t });
      if ((p.phase === 'up' || p.phase === 'down') && DIR[p.phase] === d) { w.erkanntTrendVollBars = Math.round((t - tW) / sec); break; }
    }
  }
  fs.writeFileSync(datei, rows.map(r => JSON.stringify(r)).join('\n') + '\n');
}
console.log(inst, TF, monat, offen.length);
