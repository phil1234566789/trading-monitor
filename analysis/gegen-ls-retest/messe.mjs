// Lebender M5-LS als Anzeige-Frage (nur Messung): Kommt nach einem M5-LS dessen nächstes Target vor dem Target der Gegenseite?
// Ereignis = jeder LS der Lib (strukturAnalyse.ls, ohne früheren Schenkel) am Schluss seiner Sweep-Kerze (knownAt, kein Vorgriff).
// Das nächste Target des LS ist das Str-2.0-Target auf seiner Seite zu diesem Stand: dasselbe, das poiStand als lsZiel festhält und an dem
// die Kraft (Einstufung „wahrscheinlich“) endet. Dazu die Einstufung der Lib, Trends 4H/1H/M5. Wer zuerst, rechnet auswertung.mjs.
//   node analysis/gegen-ls-retest/messe.mjs <GBPUSD|EURUSD> <JJJJ-MM>   → local-data/gegen-ls-retest/<inst>-<monat>.jsonl
import fs from 'node:fs';
import { strukturAnalyse, phaseAt } from '../../src/chartTechnik/index.ts';
import { ladeKerzen, kette } from '../wendepunkte/daten.mjs';

const [inst, monat] = process.argv.slice(2);
const VON = Date.parse(`${monat}-01T00:00Z`) / 1000;
const BIS = (d => (d.setUTCMonth(d.getUTCMonth() + 1), d.getTime() / 1000))(new Date(VON * 1000));
const chain = kette(inst, ladeKerzen(inst), { m5Von: VON - 70 * 86400, m5Bis: BIS });
const L = chain.levels.M5, K = L.candles;
const trend = (tf, t) => phaseAt(chain.levels[tf], t, { asOf: t })?.richtung ?? null;

// Vorfilter, damit strukturAnalyse nicht an jeder Kerze läuft: Sweep-Kerzen wie in alleLs (erste Kerze nach dem Pivot jenseits seines Preises,
// Pivot bis Kerzenschluss bekannt). Was davon ein LS ist, entscheidet allein die Lib.
const sweeps = new Set();
for (const p of L.pivots) {
  let lo = 0, hi = K.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (K[m].time <= p.zeit) lo = m + 1; else hi = m; }
  let i = lo;
  while (i < K.length && !(p.typ === 'high' ? K[i].high > p.preis : K[i].low < p.preis)) i++;
  if (i < K.length && K[i].time >= VON && K[i].time < BIS && p.knownAt <= K[i].time + 300) sweeps.add(K[i].time);
}

const out = fs.createWriteStream(`local-data/gegen-ls-retest/${inst}-${monat}.jsonl`);
let n = 0;
for (const zeit of [...sweeps].sort((a, b) => a - b)) {
  const t = zeit + 300;
  const a = strukturAnalyse(chain, { tf: 'M5', asOf: t });
  const ls = a.ls.filter(l => l.sweepZeit === zeit && !l.frueherSchenkel);
  if (!ls.length) continue;
  const seite = ls[0].typ === 'high' ? 'short' : 'long';
  const tg = s => a.targets.find(x => x.art === 'target' && x.seite === s);
  const kompakt = x => x && { preis: x.preis, w: x.wahrscheinlichkeit };
  out.write(JSON.stringify({ inst, t, seite, kurs: K.find(c => c.time === zeit).close, lsPreise: ls.map(l => l.preis),
    trend: { '4H': trend('4H', t), '1H': trend('1H', t), M5: a.trend }, long: kompakt(tg('long')), short: kompakt(tg('short')) }) + '\n');
  n++;
}
out.end();
console.log(inst, monat, sweeps.size, n);
