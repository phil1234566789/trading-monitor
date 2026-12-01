// Struktur 2.0: Ebenenkette top-down (marktstruktur.md, „Top-down — jede Zeitebene für sich“).
// Jede Ebene rechnet auf eigenen Pivots; die Ebene darüber liest daraus nur die Richtung der Kind-
// Ebene: Läuft das Kind bestätigt gegen sie, zeigt sie „Korrektur“, solange ihr Protected Pivot hält.
import { detectOrderBlocks } from '../orderBlockDetection.js';
import { obMinimum } from '../instrumentConfig.js';
import { analyzeLevel, ownPhaseAt, DIR } from './level.js';
import { BAR_SEC, BAR_KEY, firstAfter } from './pivots.js';

export const DEFAULT_CHAIN = ['D1', '4H', '1H', 'M5'];
// Fraktal-Periode je Ebene (Regler für die Messung). D1 = 4, weil Philip seine D1-Struktur (Pseudochart
// „D1-Struktur“, August hält nicht) aus daily_structure_pivots (Williams-Periode 4) liest; mit 2/2 käme
// das Hoch 13.08. 4.449,69 dazu und der August würde zum bestätigten Aufwärtstrend.
export const DEFAULT_PERIODEN = { D1: 4, '4H': 2, '1H': 2, M15: 2, M5: 2 };
const ZONE_TFS = [['4H', '4H'], ['1H', '1H'], ['M15', '15M']];

// HTF-OBs als POI- und Ziel-Kandidaten, bekannt ab Schluss der FVG-Kerze nach C2.
// ponytail: Geometrie zum Entstehungszeitpunkt (C1/C2); die später nachgezogene Star-/Session-Kante
// (applyPendingEdge) hängt von Zukunftskerzen ab und bräche as-of. Kann vom Chart-OB um diese Kante abweichen.
function detectZones(bars, instrument) {
  const out = [];
  for (const [tf, label] of ZONE_TFS) {
    const candles = bars[BAR_KEY[tf]];
    if (!candles?.length) continue;
    const idx = new Map(candles.map((c, i) => [c.time, i]));
    // Schwelle aus obMinimum wie Chart/DOB-POI (dobHtfObPoi.js), sonst wiche die Zone still ab.
    for (const o of detectOrderBlocks(candles, label, false, obMinimum(instrument, label))) {
      const i = idx.get(o.startTime), c1 = candles[i - 1], c2 = candles[i];
      out.push({ tf, dir: o.dir, startTime: o.startTime, knownAt: o.startTime + 2 * BAR_SEC[tf],
        top: o.dir > 0 ? c1.high : c2.high, bottom: o.dir > 0 ? c2.low : c1.low });
    }
  }
  return out;
}

// Drehung am POI (dob-setup.md, Korrektur bestätigt): CHoCH der Ebene, dessen altes Extrem an einem
// POI reagiert hat. POI = Gegen-OB-Zone oder ein bis dahin unberührtes Pivot der Ebene darüber (LS).
// Bereichs-Extrem in O(1) (Sparse Table): die lineare Suche je CHoCH × Zone wuchs quadratisch
// (16.000 M5-Kerzen: 600 ms statt ~30 ms).
function rangeTable(values, pick) {
  const t = [values];
  for (let k = 1; 1 << k <= values.length; k++) {
    const prev = t[k - 1], h = 1 << (k - 1);
    t.push(prev.slice(0, values.length - (1 << k) + 1).map((v, i) => pick(v, prev[i + h])));
  }
  return (a, b) => { // inklusiv; leerer Bereich → undefined
    if (a > b) return undefined;
    const k = 31 - Math.clz32(b - a + 1);
    return pick(t[k][a], t[k][b - (1 << k) + 1]);
  };
}

function findDrehungen(level, parent, zones) {
  const out = [];
  const cs = level.candles;
  const maxClose = rangeTable(cs.map(c => c.close), Math.max), minClose = rangeTable(cs.map(c => c.close), Math.min);
  const pc = parent?.candles ?? [];
  const maxHigh = rangeTable(pc.map(c => c.high), Math.max), minLow = rangeTable(pc.map(c => c.low), Math.min);
  for (const e of level.events) {
    if (e.typ !== 'choch' || !e.ext) continue;
    const d = DIR[e.richtung];
    const ext = e.ext;
    const bis = firstAfter(cs, e.zeit - 1) - 1; // letzte Kerze vor dem CHoCH
    // Zone gilt, solange zwischen ihrem Bekanntwerden und dem CHoCH kein Schluss jenseits der Zone liegt.
    const zone = zones.find(z => z.dir === d && z.knownAt <= ext.zeit
      && (d < 0 ? ext.preis >= z.bottom : ext.preis <= z.top)
      && !((x => x !== undefined && (d < 0 ? x > z.top : x < z.bottom))(
        (d < 0 ? maxClose : minClose)(firstAfter(cs, z.knownAt - level.sec), bis))));
    let ls = null;
    if (!zone && parent) {
      const typ = d < 0 ? 'high' : 'low';
      const extBar = Math.floor(ext.zeit / parent.sec) * parent.sec;
      const vorExt = firstAfter(pc, extBar - 1) - 1;
      ls = parent.pivots.find(p => p.typ === typ && p.knownAt <= ext.zeit
        && (d < 0 ? ext.preis > p.preis : ext.preis < p.preis)
        && !((x => x !== undefined && (d < 0 ? x > p.preis : x < p.preis))(
          (d < 0 ? maxHigh : minLow)(p.idx + 1, vorExt))));
    }
    if (zone || ls) {
      out.push({ typ: 'drehung', zeit: e.zeit, knownAt: e.knownAt, richtung: e.richtung, preis: e.preis,
        poi: zone ? { art: 'zone', tf: zone.tf, bottom: zone.bottom, top: zone.top } : { art: 'ls', zeit: ls.zeit, preis: ls.preis } });
    }
  }
  return out;
}

const TF_ALIAS = { '15M': 'M15', '15m': 'M15', '1h': '1H', '4h': '4H', '1d': 'D1', '1D': 'D1' };
function normZone(x) {
  const tf = TF_ALIAS[x.tf] ?? x.tf;
  if (!BAR_SEC[tf]) throw new Error(`structure2: Zone mit unbekannter Zeitebene ${x.tf}`);
  return { knownAt: x.startTime + 2 * BAR_SEC[tf], ...x, tf };
}

export function analyzeChain(bars, { chain = DEFAULT_CHAIN, perioden = DEFAULT_PERIODEN, pivots1D, zones, instrument = bars.instrument } = {}) {
  const levels = {};
  for (const tf of chain) {
    levels[tf] = analyzeLevel(bars[BAR_KEY[tf]] ?? [], { tf, periode: { ...DEFAULT_PERIODEN, ...perioden }[tf] ?? 2, pivots: tf === 'D1' ? pivots1D : undefined });
  }
  // Vorgegebene Zonen (z. B. ob_zones) wie erkannte behandeln; ohne Instrument keine Erkennung, sonst
  // fiele XAU still auf die Forex-Pip-Schwelle zurück.
  const z = zones ? zones.map(normZone) : instrument ? detectZones(bars, instrument) : [];
  chain.forEach((tf, i) => {
    const parent = levels[chain[i - 1]] ?? null;
    levels[tf].child = levels[chain[i + 1]] ?? null;
    levels[tf].drehungen = findDrehungen(levels[tf], parent, z);
  });
  return { kette: [...chain], levels, zones: z };
}

// Richtung der Kind-Ebene für die Eltern: eigener Trend, nach einer Drehung deren Richtung,
// bis die Kind-Ebene selbst etwas Neueres bestätigt.
function childDir(C, t, asOf) {
  const own = ownPhaseAt(C, t, asOf);
  const dr = C.drehungen.filter(x => x.zeit <= t && x.knownAt <= asOf).at(-1);
  // Nur ein Kind im eigenen Trend zählt gegen die Eltern. Läuft das Kind in Korrektur, unbestätigt oder
  // Konsolidierung, bewegt es sich nicht bestätigt gegen sie (XAU 4H-Korrektur Feb. machte D1 sonst still zur Korrektur).
  // Eine Konsolidierung erbt die Richtung davor, wenn das Kind davor im Trend war (XAU 4H 04.–05.03.),
  // sonst bleibt sie neutral (Konsolidierung nach Korrektur, XAU 4H Februar).
  const vor = own.phase === 'konsolidierung' ? ownPhaseAt(C, own.von - 1, asOf) : own;
  const base = vor.phase === 'up' || vor.phase === 'down' ? vor.richtung : null;
  if (!dr) return base;
  const ownKnown = C.segments.filter(r => r.knownAt <= asOf && r.von <= t).reduce((m, r) => Math.max(m, r.knownAt), -Infinity);
  return ownKnown > dr.knownAt ? base : dr.richtung;
}

function lastPivotZeit(level, asOf) {
  let z = -Infinity;
  for (const p of level.pivots) if (p.knownAt <= asOf && p.zeit > z) z = p.zeit;
  return z;
}

export function phaseAt(level, t, { asOf = Infinity } = {}) {
  const own = ownPhaseAt(level, t, asOf);
  const C = level.child;
  if (!C) return own;
  const live = r => ({ ...r, status: 'live', quelle: C.tf });
  if (!own.phase) {
    const cp = phaseAt(C, t, { asOf });
    return cp.phase ? live(cp) : own;
  }
  // Unbestätigt löst sich nur über eigene Schlüsse (BOS oder Bruch des Rücklauf-Pivots); eine Drehung
  // der Kind-Ebene beendet nur eine Korrektur der Eltern (Koordinator-Entscheidung E/I, 30.11.).
  if (own.phase === 'konsolidierung' || own.phase === 'unbestaetigt') return own;
  const cd = childDir(C, t, asOf);
  if (!cd) return own;
  if (cd !== own.richtung) return live({ ...own, phase: 'korrektur' });
  const res = own.phase === 'korrektur' ? live({ ...own, phase: own.richtung }) : own;
  return t > lastPivotZeit(level, asOf) ? live(res) : res;
}
