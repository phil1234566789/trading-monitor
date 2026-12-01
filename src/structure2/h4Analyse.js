// „H4 Analyse“: auf der 4H-Ebene von Struktur 2.0 as-of der Retest eines 4H-OB in Trendrichtung, der
// Sweep eines 4H-Pivots beim Retest, der folgende 1H-OB-Retest und die nächsten zwei Ziele.
// OBs = Zonen der Kette (detectZones), Pivots = Zickzack der Ebene, Touch = candleTouchesOrderBlock.
import { candleTouchesOrderBlock, candleInvalidatesOrderBlock } from '../orderBlockDetection.js';
import { phaseAt } from './chain.js';
import { zigzag } from './timeline.js';
import { firstAfter, schlussZurueck } from './pivots.js';

const geschlossen = (L, asOf) => L.candles.slice(0, firstAfter(L.candles, asOf - L.sec));

// Retest einer gültigen Zone in Trendrichtung = erste Kerze einer Folge berührender Kerzen. Ohne ab der
// jüngste Retest (4H), mit ab der erste ab diesem Zeitpunkt (1H nach dem 4H-Retest).
function letzterRetest(zones, candles, dir, ab = -Infinity) {
  let best = null;
  for (const z of zones) {
    if (z.dir !== dir) continue;
    let retest = null, vorher = false;
    for (let i = firstAfter(candles, Math.max(z.knownAt, ab) - 1); i < candles.length; i++) {
      if (candleInvalidatesOrderBlock(candles[i], z)) { retest = null; break; }
      const t = candleTouchesOrderBlock(candles[i], z);
      if (t && !vorher && (ab === -Infinity || retest == null)) retest = candles[i].time;
      vorher = t;
    }
    if (retest != null && (!best || (ab === -Infinity ? retest > best.retestZeit : retest < best.retestZeit))) best = { ...z, retestZeit: retest };
  }
  return best;
}

// Ungetroffen bis asOf: keine Kerze nach dem Pivot hat seinen Preis überschritten.
const ungetroffen = (p, candles, bis = Infinity) => !candles.some(c => c.time > p.zeit && c.time < bis
  && (p.typ === 'high' ? c.high > p.preis : c.low < p.preis));

// Protected-Verlauf as-of: jedes Protected Pivot der Ebene bis es nachrückt, das letzte bis asOf.
function protectedVerlauf(L, asOf) {
  const out = [];
  for (const r of L.segments) {
    if (r.knownAt > asOf || !r.protected || out.at(-1)?.zeit === r.protected.zeit) continue;
    if (out.length) out.at(-1).bis = r.knownAt;
    out.push({ ...r.protected, typ: r.richtung === 'down' ? 'high' : 'low', bis: asOf });
  }
  return out;
}

export function h4Analyse(chain, { asOf }) {
  if (!Number.isFinite(asOf)) throw new Error('structure2: h4Analyse braucht asOf (Sekunden)');
  const L = chain.levels['4H'];
  const trend = phaseAt(L, asOf, { asOf }).richtung;
  const prot = protectedVerlauf(L, asOf);
  if (!trend) return { trend: null, ob4H: null, sweep: null, ob1H: null, ziele: [], protected: prot };
  const d = trend === 'up' ? 1 : -1;
  const c4 = geschlossen(L, asOf);
  const zonen = tf => chain.zones.filter(z => z.tf === tf && z.knownAt <= asOf);
  const piv = zigzag(L, { asOf });

  const ob4H = letzterRetest(zonen('4H'), c4, d);
  let sweep = null, ob1H = null;
  if (ob4H) {
    // Sweep = Docht der Retest-Kerze hinter ungetroffene Gegen-Pivots (Liquidity-Sinn „gesweept“).
    const k = c4.find(c => c.time === ob4H.retestZeit);
    const gegen = d < 0 ? 'high' : 'low';
    const pivots = piv.filter(p => p.typ === gegen && p.zeit < k.time && ungetroffen(p, c4, k.time)
      && (d < 0 ? k.high > p.preis : k.low < p.preis));
    if (pivots.length) {
      const grenze = d < 0 ? Math.max(...pivots.map(p => p.preis)) : Math.min(...pivots.map(p => p.preis));
      const zurueck = schlussZurueck(c4, k.time, grenze, -d);
      sweep = { tf: '4H', zeit: k.time, pivots, zurueck };
    }
    const L1 = chain.levels['1H'];
    if (L1) ob1H = letzterRetest(zonen('1H'), geschlossen(L1, asOf), d, ob4H.retestZeit);
  }

  const kurs = c4.at(-1)?.close;
  const ziele = piv.filter(p => p.typ === (d < 0 ? 'low' : 'high') && (d < 0 ? p.preis < kurs : p.preis > kurs) && ungetroffen(p, c4))
    .sort((a, b) => (a.preis - b.preis) * d).slice(0, 2);
  return { trend, ob4H, sweep, ob1H, ziele, protected: prot };
}
