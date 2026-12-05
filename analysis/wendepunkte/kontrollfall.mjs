// Philips Handfall als Kontrolle: Stand von Struktur 2.0 auf 4H/1H/M5 zu einem Zeitpunkt (Berlin), in den Spalten seiner Tabelle.
//   node analysis/wendepunkte/kontrollfall.mjs EURUSD "2026-11-02 18:55"  → analysis/wendepunkte/artifact/kontrollfall.json
// Weicht die Messung von Philips Notiz ab, wird das gemeldet, nicht angepasst.
import fs from 'node:fs';
import { strukturAnalyse, phaseAt, zigzag } from '../../src/chartTechnik/index.ts';
import { ladeKerzen, kette, berlin, offset, phaseText } from './daten.mjs';

const [inst, zeit] = process.argv.slice(2);
// Berlin → UTC: Offset am Zeitpunkt selbst (CET/CEST), Datum als UTC lesen und Offset abziehen.
const roh = Date.parse(zeit.replace(' ', 'T') + 'Z') / 1000;
const t = roh - offset(roh) * 60;
const chain = kette(inst, ladeKerzen(inst), { m5Von: t - 70 * 86400, m5Bis: t + 14 * 86400 });
// Stand am Schluss der M5-Kerze, die zur genannten Zeit läuft.
const asOf = Math.floor(t / 300) * 300 + 300;
const f5 = x => x?.toFixed(5);
const stand = tf => {
  const a = strukturAnalyse(chain, { tf, asOf }), p = phaseAt(chain.levels[tf], asOf, { asOf });
  const tg = s => a.targets.find(x => x.art === 'target' && x.seite === s);
  const poi = a.targets.find(x => x.art === 'poi');
  const kurs = chain.levels[tf].candles.filter(c => c.time + chain.levels[tf].sec <= asOf).at(-1)?.close;
  const piv = zigzag(chain.levels[tf], { asOf }).slice(-4).map(q => `${q.typ} ${f5(q.preis)} ${berlin(q.zeit)}`);
  return { tf, analyse: phaseText(p), trend: a.trend, kurs: f5(kurs),
    targets: ['long', 'short'].map(s => tg(s) && `${s} ${f5(tg(s).preis)} (${tg(s).wahrscheinlichkeit})`).filter(Boolean),
    poi: poi && `${poi.seite}-POI ${f5(poi.preis)}${poi.gold ? ' gold' : ''}, ${Math.round(Math.abs(poi.preis - kurs) / 1e-4 * 10) / 10} Pips vom Kurs`,
    trendPoi: a.trendPoi && `${a.trendPoi.seite}-POI ${f5(a.trendPoi.preis)}${a.trendPoi.gold ? ' gold' : ''}, ${Math.round(Math.abs(a.trendPoi.preis - kurs) / 1e-4 * 10) / 10} Pips`,
    retest: a.obRetest && `Retest ${a.obRetest.dir > 0 ? 'bull' : 'bear'} ${tf}-OB ${f5(a.obRetest.bottom)}–${f5(a.obRetest.top)} seit ${berlin(a.obRetest.retestZeit)}`,
    ls: a.ls.filter(l => !l.frueherSchenkel).slice(-3).map(l => `${l.typ === 'high' ? 'High' : 'Low'} ${f5(l.preis)} (${berlin(l.zeit)}) gesweept ${berlin(l.sweepZeit)}`),
    protected: a.protected.at(-1) && `${a.protected.at(-1).typ} ${f5(a.protected.at(-1).preis)}${a.protected.at(-1).choch ? ' gebrochen' : ''}`,
    zickzack: piv };
};
const out = { inst, berlin: berlin(asOf - 300), asOf, ebenen: ['4H', '1H', 'M5'].map(stand) };
fs.writeFileSync('analysis/wendepunkte/artifact/kontrollfall.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
