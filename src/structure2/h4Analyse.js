// „H4 Analyse“: auf der 4H-Ebene von Struktur 2.0 as-of der Retest eines 4H-OB in Trendrichtung, der
// Sweep eines 4H-Pivots beim Retest, der folgende 1H-OB-Retest und die nächsten zwei Ziele.
// OBs = Zonen der Kette (detectZones), Pivots = Zickzack der Ebene, Touch = candleTouchesOrderBlock.
import { candleTouchesOrderBlock, candleInvalidatesOrderBlock } from '../orderBlockDetection.js';
import { phaseAt } from './chain.js';
import { zigzag } from './timeline.js';
import { firstAfter, schlussZurueck } from './pivots.js';
import { pivotBeforeRangeOrigin } from '../liquiditySourceOwnership.js';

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

// CHoCH-Level-Verlauf as-of: jedes Protected Pivot der Ebene (= CHoCH-Level) bis es nachrückt, das letzte bis asOf. ursprung = das
// Pivot ist der Start des Trends selbst (Uptrend.low/Downtrend.high, Philip 01.12.), kein nachgerücktes Protected.
function chochVerlauf(L, asOf) {
  const out = [];
  for (const r of L.segments) {
    if (r.knownAt > asOf || !r.protected || out.at(-1)?.zeit === r.protected.zeit) continue;
    if (out.length) out.at(-1).bis = r.knownAt;
    out.push({ ...r.protected, typ: r.richtung === 'down' ? 'high' : 'low', ursprung: r.protected.zeit === r.trendVon, bis: asOf });
  }
  return out;
}

// Trend-Ranges as-of (Philip 01.12.: Uptrend.low/.high, Downtrend.high/.low): je Trend Start und Extrem, gezeichnet
// bis der nächste Trend beginnt bzw. bis asOf. Extrem = extremstes bekanntes Pivot in Trendrichtung seit dem Start,
// mit vor nur Pivots vor diesem Zeitpunkt.
function trendRanges(L, asOf, vor = Infinity) {
  const out = [];
  for (const r of L.segments) {
    if (r.knownAt > asOf || r.trendVon == null || (r.richtung !== 'up' && r.richtung !== 'down')) continue;
    if (out.at(-1)?.von === r.trendVon && out.at(-1).richtung === r.richtung) continue;
    if (out.length) out.at(-1).bis = r.knownAt;
    out.push({ richtung: r.richtung, von: r.trendVon, bis: asOf });
  }
  const kerze = t => L.candles.find(c => c.time === t);
  return out.map(({ richtung, von, bis }) => {
    const d = richtung === 'up' ? 1 : -1, typS = d > 0 ? 'low' : 'high', typE = d > 0 ? 'high' : 'low';
    const k = kerze(von);
    const start = { typ: typS, zeit: von, preis: k ? (d > 0 ? k.low : k.high) : null, bis };
    const ende = L.pivots.filter(p => p.typ === typE && p.zeit >= von && p.zeit < Math.min(bis, vor) && p.knownAt <= asOf)
      .reduce((a, p) => (!a || (d > 0 ? p.preis > a.preis : p.preis < a.preis) ? p : a), null);
    return { richtung, start, ende: ende && { typ: typE, zeit: ende.zeit, preis: ende.preis, bis } };
  }).filter(t => t.start.preis != null);
}

// LS nur auf dem Trend-Schenkel (trading/dob-setup.md, „LQ-Level vor dem Range-Extrem“ und R6): nach dem Trendstart, vor dem
// Trend-Extrem. Das Extrem gilt mit Stand vor der Sweep-Kerze, ein späteres macht den Pivot nicht nachträglich gültig.
function aufTrendSchenkel(L, asOf, trend, sweepZeit) {
  const range = trendRanges(L, asOf, sweepZeit).at(-1);
  if (range?.richtung !== trend) return () => false;
  const current = { [trend === 'up' ? 'high' : 'low']: { pivotTime: range.ende?.zeit } };
  return p => p.zeit > range.start.zeit && pivotBeforeRangeOrigin(current, `${trend}trend`, p.zeit);
}

export function h4Analyse(chain, { asOf }) {
  if (!Number.isFinite(asOf)) throw new Error('structure2: h4Analyse braucht asOf (Sekunden)');
  const L = chain.levels['4H'];
  const trend = phaseAt(L, asOf, { asOf }).richtung;
  const prot = chochVerlauf(L, asOf);
  const ranges = trendRanges(L, asOf);
  if (!trend) return { trend: null, ob4H: null, sweep: null, ob1H: null, ziele: [], choch: prot, ranges };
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
    const schenkel = aufTrendSchenkel(L, asOf, trend, k.time);
    const pivots = piv.filter(p => p.typ === gegen && p.zeit < k.time && schenkel(p) && ungetroffen(p, c4, k.time)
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
  return { trend, ob4H, sweep, ob1H, ziele, choch: prot, ranges };
}
