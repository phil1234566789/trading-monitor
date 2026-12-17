// Struktur 2.0: Ebenenkette top-down (marktstruktur.md, „Top-down — jede Zeitebene für sich“).
// Jede Ebene rechnet auf eigenen Pivots; die Ebene darüber liest daraus nur die Richtung der Kind-
// Ebene: Läuft das Kind bestätigt gegen sie, zeigt sie „Korrektur“, solange ihr Protected Pivot hält.
import { detectOrderBlocksWithEdge } from '../orderBlockDetection.js';
import { obMinimum } from '../../instrumentConfig.js';
import { analyzeLevel, ownPhaseAt, DIR } from './level.js';
import { internerZickzack } from './internerZickzack.js';
import { BAR_SEC, BAR_KEY, firstAfter } from './pivots.js';
import { zoneZu } from './zoneEdge.js';

// 4H ist die oberste Ebene (marktstruktur.md, Top-down): ohne Eltern, Start über die eigene Startregel.
export const DEFAULT_CHAIN = ['4H', '1H', 'M5'];
// Fraktal-Periode je Ebene (Regler für die Messung).
export const DEFAULT_PERIODEN = { '4H': 2, '1H': 2, M15: 2, M5: 2 };
// Ohne Konsolidierung auf allen Ebenen: Sie steht meist erst fest, wenn sie vorbei ist; gleiche Pivots zählen
// als normale LH/LL bzw. HH/HL. M5 seit Philips Entscheid (Brain-Task m5-analyse…) auch.
export const OHNE_KONSOLIDIERUNG = ['4H', '1H', 'M5'];
// HTF liest den langfristigen Trend nur aus eigener Struktur, LTF spekuliert früh auf die Wende (Philip, 01.12.):
// 4H schützt den Ursprung des Bruchschenkels statt des letzten Gegen-Pivots, und ein Kind-Trend macht dort keine
// Korrektur (XAU 4H 04.–07.05.: 1H aufwärts, 4H bleibt Abwärts bis Range-Low oder Bruch des LH 17.04.).
export const HTF_EBENEN = ['4H'];
// Schenkel-Wende (marktstruktur.md › Interner Schenkel): Bruch des Startpunkts eines internen Schenkels in Trendrichtung
// dreht den Swing-Trend. Nur 1H entschieden; M5/M15 offen, 4H unverändert.
export const SCHENKEL_EBENEN = ['1H'];
// Strukturstart je Asset (Philip, 01.12.): Die oberste Ebene rechnet erst ab diesem Pivot, davor bleibt das
// Pane leer. Von Hand gepflegt; ohne Eintrag startet sie mit den geladenen Kerzen.
export const STRUKTUR_START = {
  XAUUSD: Date.parse('2026-01-28T23:00+01:00') / 1000,
  GBPUSD: Date.parse('2026-01-05T23:00+01:00') / 1000,
  EURUSD: Date.parse('2026-01-05T11:00+01:00') / 1000,
};
// Top-down-Wurzel (nur mit stand), gelesen wird die Ebene ab level.wurzel (h4Analyse.js, imFenster):
// 1H ab dem Start des aktuellen 4H-Trends (jüngster 4H-Trend-Abschnitt). 1H rechnet weiter über alle Kerzen (wenige ms), nur die
// Analyse liest ab der Wurzel.
// M5 ab dem ersten M5-Pivot des neuesten 1H-Swing-Schenkels = dem Extrem in dessen Startkerze (ab der 1H-Kerze selbst kippt M5). M5
// rechnet nur den Vorlauf davor mit, damit die Struktur an der Wurzel steht (2 Tage = wie 45 Tage, analysis/top-down-wurzel).
// Beginnt ab der Wurzel kein eigener Trend der Ebene, bleibt auf 1H der dort laufende Trend ganz drin (leseAb). M5 zeigt dann keinen Trend,
// bis ab der Wurzel ein eigener bestätigt ist (marktstruktur.md › Top-down); imFenster (h4Analyse.js) blendet den alten aus. Der intern-Zickzack
// liest dieselbe Regel auf seinen eigenen Trends, bleibt also eigenständig (DOB-Kraftquelle).
export const WURZEL_VORLAUF_SEC = { M5: 2 * 86400 };
export const WURZEL_OHNE_ALTTREND = ['M5'];
const letztes = (L, stand, pred) => L?.segments.findLast(r => r.knownAt <= stand && pred(r));
export const eigenerTrend = (L, w, stand) => L.segments.some(r => r.knownAt <= stand && r.trendVon >= w);
export const leseAb = (L, w, stand) => (WURZEL_OHNE_ALTTREND.includes(L.tf) || eigenerTrend(L, w, stand) ? w
  : Math.min(w, letztes(L, stand, r => r.von <= w)?.trendVon ?? w));
export function wurzel(tf, levels, bars, stand) {
  if (tf === '1H') return letztes(levels['4H'], stand, r => r.phase === 'up' || r.phase === 'down')?.von ?? null;
  if (tf !== 'M5') return null;
  const r = letztes(levels['1H'], stand, x => x.trendVon != null && (x.richtung === 'up' || x.richtung === 'down'));
  if (!r) return null;
  const k = (bars[BAR_KEY.M5] ?? []).filter(c => c.time >= r.trendVon && c.time < r.trendVon + BAR_SEC['1H']);
  return k.reduce((a, c) => (!a || (r.richtung === 'up' ? c.low < a.low : c.high > a.high) ? c : a), null)?.time ?? null;
}
const ZONE_TFS = [['4H', '4H'], ['1H', '1H'], ['M15', '15M']];
// OB-Label je Ebene für detectZones (M5 wie m5Zonen).
const ZONE_LABEL = { ...Object.fromEntries(ZONE_TFS), M5: '5m' };

// HTF-OBs als POI- und Ziel-Kandidaten, bekannt ab Schluss der FVG-Kerze nach C2.
// Geometrie und Star-/Session-Kante wie beim Chart-OB; die Kante trägt ihren Gültigkeitsbeginn (kante.knownAt), jeder Verbraucher
// liest sie über zoneZu zum eigenen Zeitpunkt. Die Session-Kante braucht markierte Kerzen (htfObCandles), die Star-Kante nicht.
function detectZones(bars, instrument, tfs = ZONE_TFS) {
  const out = [];
  for (const [tf, label] of tfs) {
    const candles = bars[BAR_KEY[tf]];
    if (!candles?.length) continue;
    const idx = new Map(candles.map((c, i) => [c.time, i]));
    // Schwelle aus obMinimum wie Chart/DOB-POI (dobHtfObPoi.js), sonst wiche die Zone still ab.
    for (const o of detectOrderBlocksWithEdge(candles, label, false, obMinimum(instrument, label))) {
      const i = idx.get(o.startTime);
      // Schluss der Folgekerze statt Uhrzeit + 2 Kerzen: übers Wochenende (30.01. 19:00 → 01.02.) kam die Zone sonst zu früh.
      out.push({ tf, dir: o.dir, startTime: o.startTime, knownAt: candles[i + 1].time + BAR_SEC[tf],
        top: o.top, bottom: o.bottom, ...(o.edge ? { kante: o.edge } : {}) });
    }
  }
  return out;
}

// M5-OBs nur für die M5 Analyse (h4Analyse.js), einmal je Kette: in chain.zones änderten sie die Drehungen aller Ebenen.
export const m5Zonen = chain => (chain._m5Zonen ??= detectZones({ '5m': chain.levels.M5?.candles ?? [] }, chain.instrument, [['M5', '5m']]));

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

function findDrehungen(level, parent, alleZonen) {
  // In der M5-Analyse fällt M15 vorerst ganz weg, auch als POI der Drehung (Philip, 16.12.: „lass M15 zeug erst mal weg“; dob-setup.md).
  const zones = level.tf === 'M5' ? alleZonen.filter(z => z.tf !== 'M15') : alleZonen;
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
    // Zone gilt, solange zwischen ihrem Bekanntwerden und dem CHoCH kein Schluss jenseits der Zone liegt; vor dem Gültigkeitsbeginn
    // der Kante zählt die ursprüngliche Geometrie, danach die Kante.
    const schlussJenseits = (z, von, b) => (x => x !== undefined && (d < 0 ? x > z.top : x < z.bottom))((d < 0 ? maxClose : minClose)(von, b));
    const gebrochen = z => {
      const von = firstAfter(cs, z.knownAt - level.sec);
      if (!z.kante) return schlussJenseits(z, von, bis);
      const ab = Math.max(von, firstAfter(cs, z.kante.knownAt - 1));
      return schlussJenseits(z, von, Math.min(bis, ab - 1)) || schlussJenseits(zoneZu(z, Infinity), ab, bis);
    };
    const zone = zones.find(z => z.dir === d && z.knownAt <= ext.zeit && (d < 0 ? ext.preis >= z.bottom : ext.preis <= z.top) && !gebrochen(z));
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
        poi: zone ? (({ tf, bottom, top }) => ({ art: 'zone', tf, bottom, top }))(zoneZu(zone, e.zeit)) : { art: 'ls', zeit: ls.zeit, preis: ls.preis } });
    }
  }
  return out;
}

const TF_ALIAS = { '15M': 'M15', '15m': 'M15', '1h': '1H', '4h': '4H' };
function normZone(x) {
  // Schon erkannte Zonen (kettenVerlauf reicht die Zonen der Basis weiter) bleiben dasselbe Objekt, samt Schlüsselreihenfolge.
  if (x.knownAt != null && BAR_SEC[x.tf]) return x;
  const tf = TF_ALIAS[x.tf] ?? x.tf;
  if (!BAR_SEC[tf]) throw new Error(`structure2: Zone mit unbekannter Zeitebene ${x.tf}`);
  return { knownAt: x.startTime + 2 * BAR_SEC[tf], ...x, tf };
}

// Experiment (Branch, nicht main): diese Ebenen tragen zusätzlich den intern-zickzack (level.intern, internerZickzack.js).
// Phase, Hysterese und BOS der Ebene bleiben unberührt.
const INTERN_EBENEN = ['1H', 'M5'];

// stand: Zeitpunkt, für den die Kette gebaut wird (Kerzen bis dahin); schaltet die Top-down-Wurzel ein. Ohne stand rechnet jede Ebene
// über alle ihre Kerzen (Abfragen zu vielen Zeitpunkten auf einer Kette).
export function analyzeChain(bars, { chain = DEFAULT_CHAIN, perioden = DEFAULT_PERIODEN, zones, instrument = bars.instrument, internEbenen = INTERN_EBENEN, stand = null } = {}) {
  const levels = {};
  const start = STRUKTUR_START[instrument];
  let m5Obs;
  for (const tf of chain) {
    const periode = { ...DEFAULT_PERIODEN, ...perioden }[tf] ?? 2;
    let candles = bars[BAR_KEY[tf]] ?? [];
    // periode Kerzen vor dem Start bleiben drin, sonst kann das Start-Pivot kein Fraktal werden.
    if (start && tf === chain[0]) candles = candles.filter(c => c.time >= start - periode * BAR_SEC[tf]);
    const wM5 = stand != null && tf === 'M5' ? wurzel(tf, levels, bars, stand) : null;
    if (wM5 != null) candles = candles.filter(c => c.time >= wM5 - WURZEL_VORLAUF_SEC.M5);
    // OBs der Ebene für die LS-Prüfung der Docht-Drehung im internen Zickzack (internerZickzack.js); Schenkel-Wende und level.intern
    // lesen dieselben Schenkel.
    const mitIntern = internEbenen.includes(tf) || SCHENKEL_EBENEN.includes(tf);
    const obs = mitIntern && instrument ? detectZones({ [BAR_KEY[tf]]: candles }, instrument, [[tf, ZONE_LABEL[tf]]]) : null;
    if (tf === 'M5' && obs) m5Obs = obs;
    const ebene = rows => analyzeLevel(rows, { tf, periode, konsolidierung: !OHNE_KONSOLIDIERUNG.includes(tf),
      protectedSchenkel: HTF_EBENEN.includes(tf), internerSchenkel: SCHENKEL_EBENEN.includes(tf), obs });
    levels[tf] = ebene(candles);
    if (internEbenen.includes(tf)) levels[tf].intern = internerZickzack(levels[tf], { obs });
    levels[tf].htf = HTF_EBENEN.includes(tf);
    if (start && tf === chain[0]) levels[tf].start = start;
    const w = wM5 ?? (stand != null && tf === '1H' ? wurzel(tf, levels, bars, stand) : null);
    if (w != null) { levels[tf].wurzel = leseAb(levels[tf], w, stand); if (levels[tf].intern) levels[tf].intern.wurzel = levels[tf].wurzel; }
  }
  // Vorgegebene Zonen (z. B. ob_zones) wie erkannte behandeln; ohne Instrument keine Erkennung, sonst
  // fiele XAU still auf die Forex-Pip-Schwelle zurück.
  const z = zones ? zones.map(normZone) : instrument ? detectZones(bars, instrument) : [];
  chain.forEach((tf, i) => {
    const parent = levels[chain[i - 1]] ?? null;
    levels[tf].child = levels[chain[i + 1]] ?? null;
    levels[tf].drehungen = findDrehungen(levels[tf], parent, z);
  });
  // M15 ist keine Ebene, liefert aber Zonen und den Kind-Retest der H1 Analyse (h4Analyse.js); dafür bleiben die Kerzen hier.
  return { kette: [...chain], levels, zones: z, instrument, kerzen: { M15: bars[BAR_KEY.M15] ?? [] }, ...(m5Obs ? { _m5Zonen: m5Obs } : {}) };
}

// Richtung der Kind-Ebene für die Eltern: eigener Trend, nach einer Drehung deren Richtung,
// bis die Kind-Ebene selbst etwas Neueres bestätigt.
function childDir(C, t, asOf) {
  const own = ownPhaseAt(C, t, asOf);
  const dr = C.drehungen.filter(x => x.zeit <= t && x.knownAt <= asOf).at(-1);
  // Nur ein BESTÄTIGTER Trend des Kindes zählt (marktstruktur.md, Top-down). Korrektur, unbestätigt und
  // Konsolidierung sind neutral (eine Kind-Korrektur machte die Eltern sonst still zur Korrektur).
  const base = own.phase === 'up' || own.phase === 'down' ? own.richtung : null;
  if (!dr) return base;
  const ownKnown = C.segments.filter(r => r.knownAt <= asOf && r.von <= t).reduce((m, r) => Math.max(m, r.knownAt), -Infinity);
  return ownKnown > dr.knownAt ? base : dr.richtung;
}

// Richtungsfolge des Kindes zum Stand asOf: [{von, dir}], dir null = neutral. Einmal je asOf gerechnet,
// weil die Hysterese unten je Abfrage rückwärts nach dem letzten bestätigten Kind-Signal sucht.
function childRuns(C, asOf) {
  if (C._runs?.asOf === asOf) return C._runs.runs;
  const punkte = [...new Set([
    ...C.segments.filter(r => r.knownAt <= asOf).map(r => r.von),
    ...C.drehungen.filter(x => x.knownAt <= asOf).map(x => x.zeit),
  ])].sort((a, b) => a - b);
  const runs = [];
  for (const p of punkte) {
    const dir = childDir(C, p, asOf);
    if (runs.at(-1)?.dir !== dir) runs.push({ von: p, dir });
  }
  C._runs = { asOf, runs };
  return runs;
}

// Hysterese (Koordinator, 01.12.): Ein neutrales Kind ändert die Eltern-Phase nicht. Maßgeblich ist das
// letzte bestätigte Kind-Signal seit Beginn des Eltern-Trends, sofern kein Eltern-BOS danach kam.
function letztesKindSignal(level, t, asOf, trendVon) {
  const runs = childRuns(level.child, asOf);
  let i = -1;
  for (let lo = 0, hi = runs.length; lo < hi; ) { const m = (lo + hi) >> 1; if (runs[m].von <= t) { i = m; lo = m + 1; } else hi = m; }
  while (i >= 0 && runs[i].dir === null) i--;
  if (i < 0 || runs[i].von < (trendVon ?? -Infinity)) return null;
  const tau = runs[i].von;
  const bos = level.events.some(e => e.typ === 'bos' && e.knownAt <= asOf && e.zeit > tau && e.zeit <= t);
  return bos ? null : runs[i].dir;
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
  // Vor dem Strukturstart keine Phase, auch nicht von der Kind-Ebene geliehen.
  if (t < level.start) return own;
  if (!own.phase) {
    const cp = phaseAt(C, t, { asOf });
    return cp.phase ? live(cp) : own;
  }
  // Unbestätigt löst sich nur über eigene Schlüsse (BOS oder Bruch des Rücklauf-Pivots); eine Drehung
  // der Kind-Ebene beendet nur eine Korrektur der Eltern (Koordinator-Entscheidung E/I, 30.11.).
  if (own.phase === 'konsolidierung' || own.phase === 'unbestaetigt') return own;
  const cd = letztesKindSignal(level, t, asOf, own.trendVon);
  // Live-Kante: nach dem letzten bestätigten eigenen Pivot liest die Ebene die Kind-Ebene mit.
  const anKante = t > lastPivotZeit(level, asOf);
  if (!cd) return anKante ? live(own) : own;
  if (cd !== own.richtung && !level.htf) return live({ ...own, phase: 'korrektur' });
  // Ein bestätigtes Kind in Elternrichtung beendet keine Korrektur mehr: das Ende steht am Gegen-Pivot der
  // Ebene selbst (Korrekturregel 01.12.), sonst färbte 1H ↓ die 4H-Korrektur 03.03. wieder auf Abwärts.
  return anKante ? live(own) : own;
}
