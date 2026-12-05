// Target-Messung (Ergänzung zur Wendepunkt-Messung): an regelmäßigen Ständen einer Ebene die Str-2.0-Targets (Long/Short mit Einstufung)
// und alle Target-Kandidaten je Richtung, mit dem Stand zu diesem Zeitpunkt (kein Vorgriff). Welcher Kandidat zuerst erreicht wird, rechnet
// auswertungTargets.mjs auf M5-Kerzen.
//   node analysis/wendepunkte/messeTargets.mjs <GBPUSD|EURUSD> <4H|1H|M5> <JJJJ-MM>   → local-data/wendepunkte/targets/<inst>-<tf>-<monat>.jsonl
// Stände: 4H/1H jede geschlossene Kerze, M5 jede halbe Stunde (die Kandidaten-Statistik braucht keine dichteren Stände; die M5-Wenden liefern die dichten).
import fs from 'node:fs';
import { strukturAnalyse, phaseAt, zigzag, m5Zonen, candleTouchesOrderBlock, candleInvalidatesOrderBlock, zoneZu } from '../../src/chartTechnik/index.ts';
import { ladeKerzen, kette, phaseText } from './daten.mjs';

const [inst, TF, monat] = process.argv.slice(2);
const VON = Date.parse(`${monat}-01T00:00Z`) / 1000;
const BIS = (d => (d.setUTCMonth(d.getUTCMonth() + 1), d.getTime() / 1000))(new Date(VON * 1000));
const SCHRITT = { '4H': 14400, '1H': 3600, M5: 1800 }[TF];
const FIBS = [0.382, 0.5, 0.618, 0.786];

const chain = kette(inst, ladeKerzen(inst), { m5Von: VON - 70 * 86400, m5Bis: BIS });
const L = chain.levels[TF], sec = L.sec;
const start = chain.levels['4H'].start ?? -Infinity;
const zonen = (TF === 'M5' ? m5Zonen(chain) : chain.zones).filter(z => z.tf === TF);
// Erste Berührung bzw. erster Bruch je Zone auf den Kerzen der Ebene: danach ist sie kein freies Target mehr.
const weg = new Map(zonen.map(z => {
  const i0 = L.candles.findIndex(c => c.time >= z.knownAt);
  let t = Infinity;
  if (i0 >= 0) for (let i = i0; i < L.candles.length; i++) {
    const c = L.candles[i], zz = zoneZu(z, c.time);
    if (candleTouchesOrderBlock(c, zz) || candleInvalidatesOrderBlock(c, zz)) { t = c.time; break; }
  }
  return [z, t];
}));

const idx = t => { let lo = 0, hi = L.candles.length; while (lo < hi) { const m = (lo + hi) >> 1; if (L.candles[m].time < t) lo = m + 1; else hi = m; } return lo; };
const out = fs.createWriteStream(`local-data/wendepunkte/targets/${inst}-${TF}-${monat}.jsonl`);
let n = 0;
for (let t = Math.ceil(Math.max(VON, start) / SCHRITT) * SCHRITT; t < BIS; t += SCHRITT) {
  const geschl = L.candles.slice(0, idx(t - sec + 1));
  const letzte = geschl.at(-1);
  if (!letzte || t - (letzte.time + sec) > 3 * 3600) continue; // Wochenende/Lücke: kein neuer Stand
  const kurs = letzte.close;
  const a = strukturAnalyse(chain, { tf: TF, asOf: t });
  if (!a.trend) continue;
  const tg = s => a.targets.find(x => x.art === 'target' && x.seite === s);
  const r = a.ranges.at(-1);
  // Kandidaten je Richtung (+1 = über dem Kurs). Pivot: nächstes ungetroffenes Pivot der Linie; Trend-Extrem; OB: nächste freie Zone der
  // Gegenseite mit näherer und fernerer Kante (orderblöcke.md); Fib: Retracement-Level des laufenden Trends (fibonacci.md).
  const kand = d => {
    const k = [];
    const piv = zigzag(L, { asOf: t }).filter(p => p.typ === (d > 0 ? 'high' : 'low') && (p.preis - kurs) * d > 0
      && !geschl.slice(idx(p.zeit) + 1).some(c => (d > 0 ? c.high > p.preis : c.low < p.preis)));
    const nah = piv.reduce((x, p) => (!x || Math.abs(p.preis - kurs) < Math.abs(x.preis - kurs) ? p : x), null);
    if (nah) k.push({ typ: 'Pivot', preis: nah.preis });
    if (r?.ende && (r.ende.preis - kurs) * d > 0) k.push({ typ: 'Trend-Extrem', preis: r.ende.preis });
    if (r?.ende && (r.start.preis - kurs) * d > 0) k.push({ typ: 'Trendstart', preis: r.start.preis });
    const frei = zonen.filter(z => z.dir === -d && z.knownAt <= t && weg.get(z) >= t).map(z => zoneZu(z, t))
      .filter(z => ((d > 0 ? z.bottom : z.top) - kurs) * d > 0);
    const ob = frei.reduce((x, z) => (!x || Math.abs((d > 0 ? z.bottom : z.top) - kurs) < Math.abs((d > 0 ? x.bottom : x.top) - kurs) ? z : x), null);
    if (ob) k.push({ typ: 'OB nähere Kante', preis: d > 0 ? ob.bottom : ob.top }, { typ: 'OB fernere Kante', preis: d > 0 ? ob.top : ob.bottom });
    if (r?.ende) for (const f of FIBS) {
      const p = r.ende.preis + f * (r.start.preis - r.ende.preis);
      if ((p - kurs) * d > 0) k.push({ typ: `Fib ${String(f).replace('.', ',')}`, preis: p });
    }
    return k;
  };
  const kompakt = x => x && { preis: x.preis, w: x.wahrscheinlichkeit, ersatz: !!x.ersatz };
  const poi = a.targets.find(x => x.art === 'poi');
  out.write(JSON.stringify({
    inst, tf: TF, t, kurs, trend: a.trend, phase: phaseText(phaseAt(L, t, { asOf: t })),
    long: kompakt(tg('long')), short: kompakt(tg('short')),
    poiGold: poi?.gold ?? null, trendPoiGold: a.trendPoi?.gold ?? null, retest: !!a.obRetest, sweep: !!a.sweep,
    fibKurs: r?.ende ? (r.ende.preis - kurs) / (r.ende.preis - r.start.preis) : null,
    kandLong: kand(1), kandShort: kand(-1),
  }) + '\n');
  n++;
}
out.end();
console.log(inst, TF, monat, n);
