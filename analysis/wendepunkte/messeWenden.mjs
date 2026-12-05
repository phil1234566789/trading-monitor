// Wendepunkt-Messung (Brain-Task wendepunkt-messung-…): jede Wende der Zickzack-Linie einer Struktur-2.0-Ebene in einem Monat, mit dem
// Stand an der Wende-Kerze (kein Vorgriff) und dem, was Struktur 2.0 später für die Strecke zeigt.
//   node analysis/wendepunkte/messeWenden.mjs <GBPUSD|EURUSD> <4H|1H|M5> <JJJJ-MM> [range]   → local-data/wendepunkte/roh[-range]/<inst>-<tf>-<monat>.jsonl
// Mit "range": Wenden der Range-ZigZag der H4 Analyse (analyse.ranges, Linie Trendstart → Extrem, h4AnalyseZigzag.js). Kandidat = jede neue
// Trend-Range in knownAt-Reihenfolge wie trendRanges(); Wende = Trendstart, bekannt erst mit dem Segment, das den Trend zeigt.
// Zickzack = zigzag(level) aus timeline.js, die Linie des Phasen-Panes. Kandidat = jedes Pivot, das bei seiner Bestätigung (knownAt) das
// Ende dieser Linie ist; ob es Wende blieb, zeigt erst die Linie am Ende ("hielt"). So zählen auch die Wenden, die später überboten wurden.
import fs from 'node:fs';
import { strukturAnalyse, phaseAt, zigzag, m5Zonen, BAR_SEC, lsInducementTier, candleTouchesOrderBlock, candleInvalidatesOrderBlock, zoneZu }
  from '../../src/chartTechnik/index.ts';
import { instrumentConfig } from '../../src/instrumentConfig.js';
import { ladeKerzen, kette, berlin, offset, phaseText } from './daten.mjs';

const [inst, TF, monat, DEF] = process.argv.slice(2);
const RANGE = DEF === 'range';
const VON = Date.parse(`${monat}-01T00:00Z`) / 1000;
const BIS = (d => (d.setUTCMonth(d.getUTCMonth() + 1), d.getTime() / 1000))(new Date(VON * 1000));
const PIP = instrumentConfig(inst).pip;
const HTF = { '4H': [], '1H': ['4H'], M5: ['4H', '1H'] }[TF];
const OB_TFS = { '4H': ['4H', '1H'], '1H': ['4H', '1H', 'M15'], M5: ['4H', '1H', 'M15', 'M5'] }[TF];

const K = ladeKerzen(inst);
// M5 wie das Chart-Pane (~10 Wochen vor dem Stand), plus zwei Wochen nach Monatsende für das spätere Bild der Strecke.
// Range: die Erkennung kommt Wochen nach dem Trendstart, deshalb M5 länger nach Monatsende (Kind-Phase der 1H).
const chain = kette(inst, K, { m5Von: VON - 70 * 86400, m5Bis: BIS + (RANGE ? 60 : 14) * 86400 });
const L = chain.levels[TF], sec = L.sec, cs = L.candles;
const M5 = K['5m'];
const idxAt = (arr, t) => { let lo = 0, hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m].time < t) lo = m + 1; else hi = m; } return lo; };
const kerze = t => cs[idxAt(cs, t)];
const pips = x => x == null ? null : Math.round(x / PIP * 10) / 10;
const DIR = { up: 1, down: -1 };

// Bewegungsrichtung, die eine Phase anzeigt: Trend in seine Richtung, Korrektur/unbestätigt gegen sie, Konsolidierung keine.
const bewegung = p => !p?.phase ? 0 : p.phase === 'up' || p.phase === 'down' ? DIR[p.phase]
  : p.phase === 'korrektur' || p.phase === 'unbestaetigt' ? -DIR[p.richtung] : 0;
const phase = (lvl, t, asOf) => { const p = phaseAt(lvl, t, { asOf }); return { phase: p.phase, richtung: p.richtung, status: p.status }; };

// Session an der Wende (Minuten Berlin, sessions-Tabelle).
function session(t) {
  const m = Math.floor(((t + offset(t) * 60) % 86400) / 60);
  return m < 420 ? 'Asia' : m >= 630 && m < 780 ? 'MMM' : m >= 840 && m < 1320 ? 'NY' : m >= 1380 ? 'Spread Hour' : m >= 420 && m < 630 ? 'London' : 'Zwischen';
}

// Zeit des Extrems innerhalb der Pivot-Kerze (M5), für die Session: eine 4H-Kerze ab 23:00 hat ihr Tief selten in der Spread Hour.
function extremZeit(w) {
  for (let i = idxAt(M5, w.zeit); i < M5.length && M5[i].time < w.zeit + sec; i++) if (M5[i][w.typ] === w.preis) return M5[i].time;
  return w.zeit;
}

// Kausale Kandidaten: Pivots in knownAt-Reihenfolge, Zickzack inkrementell wie zigzag() (zwei gleichartige → das extremere).
// Range-Linie: Trendstarts als Punkte, dazu das letzte Extrem (Start eines Trends = Extrem des vorigen, siehe trendRanges()).
const rangePunkte = asOf => {
  const rs = strukturAnalyse(chain, { tf: TF, asOf }).ranges;
  return [...rs.map(r => ({ typ: r.start.typ, zeit: r.start.zeit, preis: r.start.preis })), ...(rs.at(-1)?.ende ? [rs.at(-1).ende] : [])];
};
let finalListe = RANGE ? null : zigzag(L);
let final = new Set((finalListe ?? []).map(p => `${p.typ}|${p.zeit}`));
const kand = [];
if (RANGE) {
  // Wie trendRanges(): Segmente in Reihenfolge, neue Range bei neuem (Richtung, trendVon); kausal sortiert nach knownAt.
  const starts = [];
  let last = null;
  for (const r of [...L.segments].filter(r => r.knownAt < Infinity).sort((a, b) => a.knownAt - b.knownAt)) {
    if (r.trendVon == null || (r.richtung !== 'up' && r.richtung !== 'down')) continue;
    if (last && last.von === r.trendVon && last.richtung === r.richtung) continue;
    last = { richtung: r.richtung, von: r.trendVon };
    const c = kerze(r.trendVon), d = r.richtung === 'up' ? 1 : -1;
    if (!c || c.time !== r.trendVon) continue;
    const p = { typ: d > 0 ? 'low' : 'high', zeit: r.trendVon, preis: d > 0 ? c.low : c.high, knownAt: r.knownAt };
    const vor = starts.filter(q => q.typ === p.typ).at(-1), gegen = starts.filter(q => q.typ !== p.typ).at(-1);
    starts.push(p);
    if (p.zeit >= VON && p.zeit < BIS && p.zeit >= (chain.levels['4H'].start ?? -Infinity)) kand.push({ p, vor, gegen });
  }
  // Gehalten = der Trendstart steht noch in den Ranges, wenn die nächste neue Range erscheint. Ein Endstand (asOf Jahresende) taugt nicht:
  // strukturAnalyse rechnet im Fenster (imFenster), ältere Ranges fallen dort heraus.
  const naechstBekannt = p => starts.find(q => q.knownAt > p.knownAt)?.knownAt ?? cs.at(-1).time + sec;
  const gehalten = starts.filter(p => p.zeit >= VON - 30 * 86400 && p.zeit < BIS + 30 * 86400)
    .filter(p => rangePunkte(naechstBekannt(p)).some(q => q.typ === p.typ && q.zeit === p.zeit));
  finalListe = gehalten.sort((a, b) => a.zeit - b.zeit);
  final = new Set(finalListe.map(p => `${p.typ}|${p.zeit}`));
} else {
  const zz = [];
  for (const p of [...L.pivots].filter(p => p.knownAt < Infinity).sort((a, b) => a.knownAt - b.knownAt || a.zeit - b.zeit)) {
    const last = zz.at(-1);
    if (last?.typ === p.typ) { if (!(p.typ === 'high' ? p.preis > last.preis : p.preis < last.preis)) continue; zz[zz.length - 1] = p; }
    else zz.push(p);
    const vor = zz.filter(q => q.typ === p.typ).at(-2), gegen = zz.filter(q => q.typ !== p.typ).at(-1);
    if (p.zeit >= VON && p.zeit < BIS && p.zeit >= (chain.levels['4H'].start ?? -Infinity)) kand.push({ p, vor, gegen });
  }
}

// Erste Berührung eines Preises auf den Kerzen der Ebene nach t (Docht jenseits), für LQ-Sweeps.
const ersteJenseits = (preis, typ, ab, bis) => {
  for (let i = idxAt(cs, ab); i < cs.length && cs[i].time < bis; i++) if (typ === 'high' ? cs[i].high > preis : cs[i].low < preis) return cs[i].time;
  return null;
};

// OB an der Wende: Zone in Wende-Richtung, vor der Wende-Kerze bekannt und ungebrochen, von der Wende-Kerze berührt.
const zonen = [...chain.zones, ...(TF === 'M5' ? m5Zonen(chain) : [])].filter(z => OB_TFS.includes(z.tf));
function obAnWende(w, d) {
  const k = kerze(w.zeit);
  const out = [];
  for (const z of zonen) {
    if (z.dir !== d || z.knownAt > w.zeit || z.knownAt < w.zeit - 120 * 86400) continue;
    const zk = BAR_SEC[z.tf] <= sec ? L.candles : chain.levels[z.tf]?.candles ?? cs;
    let beruehrt = 0, tot = false;
    for (let i = idxAt(zk, z.knownAt); i < zk.length && zk[i].time < w.zeit; i++) {
      const zz = zoneZu(z, zk[i].time);
      if (candleInvalidatesOrderBlock(zk[i], zz)) { tot = true; break; }
      if (candleTouchesOrderBlock(zk[i], zz)) beruehrt++;
    }
    if (tot || !candleTouchesOrderBlock(k, zoneZu(z, k.time))) continue;
    out.push({ tf: z.tf, frisch: beruehrt === 0, start: z.startTime, bottom: z.bottom, top: z.top });
  }
  return out;
}

// LQ-Sweep an der Wende: ein ungetroffenes Pivot dieser oder einer höheren Ebene, das die Wende-Kerze per Docht holt und
// hinter dem sie wieder schließt. Stufe nach liquidität.md (lsInducementTier).
function sweepAnWende(w) {
  const k = kerze(w.zeit), out = [];
  for (const tf of [TF, ...HTF]) {
    for (const q of chain.levels[tf].pivots) {
      if (q.typ !== w.typ || q.knownAt > w.zeit || q.zeit < w.zeit - 60 * 86400 || q.zeit >= w.zeit) continue;
      const jenseits = q.typ === 'high' ? k.high > q.preis && k.close <= q.preis : k.low < q.preis && k.close >= q.preis;
      if (!jenseits || ersteJenseits(q.preis, q.typ, q.zeit + BAR_SEC[tf], w.zeit) != null) continue;
      out.push({ tf, zeit: q.zeit, preis: q.preis, stufe: lsInducementTier(q.zeit, k.time) });
    }
  }
  return out;
}

// HTF-Stand, gecacht je geschlossener Kerze der Ebene darunter (4H je volle Stunde, 1H je M5); Phase exakt zum Zeitpunkt.
const cache = new Map();
function analyseZu(tf, t) {
  const key = `${tf}|${t}`;
  if (!cache.has(key)) { cache.set(key, kompakt(strukturAnalyse(chain, { tf, asOf: t }), tf, t)); if (cache.size > 4000) cache.delete(cache.keys().next().value); }
  return cache.get(key);
}
function kompakt(a, tf, t) {
  const r = a.ranges.at(-1), prot = a.protected.at(-1);
  const t_ = s => a.targets.find(x => x.art === 'target' && x.seite === s);
  const poi = a.targets.find(x => x.art === 'poi');
  const kraft = a.targets.find(x => x.wahrscheinlichkeit === 'wahrscheinlich')?.seite ?? null;
  const lsJung = a.ls.filter(l => !l.frueherSchenkel && l.sweepZeit <= t && l.sweepZeit > t - 5 * BAR_SEC[tf] * 6)
    .map(l => ({ typ: l.typ, zeit: l.zeit, preis: l.preis, sweepZeit: l.sweepZeit, stufe: lsInducementTier(l.zeit, l.sweepZeit) }));
  return {
    trend: a.trend, range: r && r.ende ? { richtung: r.richtung, start: r.start.preis, ende: r.ende.preis, startZeit: r.start.zeit, endeZeit: r.ende.zeit } : null,
    protected: prot ? { typ: prot.typ, preis: prot.preis, zeit: prot.zeit, gebrochen: !!prot.choch } : null,
    targetLong: t_('long') ? { preis: t_('long').preis, w: t_('long').wahrscheinlichkeit } : null,
    targetShort: t_('short') ? { preis: t_('short').preis, w: t_('short').wahrscheinlichkeit } : null,
    poi: poi ? { seite: poi.seite, preis: poi.preis, gold: poi.gold, ob: poi.ob } : null,
    trendPoi: a.trendPoi ? { seite: a.trendPoi.seite, preis: a.trendPoi.preis, gold: a.trendPoi.gold, ob: a.trendPoi.ob } : null,
    kraft, retest: a.obRetest ? { start: a.obRetest.startTime, retestZeit: a.obRetest.retestZeit, bottom: a.obRetest.bottom, top: a.obRetest.top } : null,
    sweep: a.sweep ? { zeit: a.sweep.zeit, pivots: a.sweep.pivots.length } : null, lsJung,
  };
}
const fib = (r, preis) => r ? Math.round((r.ende - preis) / (r.ende - r.start) * 1000) / 1000 : null;

// Kontext einer Ebene (eigene oder höhere) zum Zeitpunkt t mit Preis der Wende.
function kontext(tf, t, preis) {
  const lvl = chain.levels[tf];
  const at = tf === TF ? t : Math.floor(t / (tf === '4H' ? 3600 : 300)) * (tf === '4H' ? 3600 : 300);
  const a = analyseZu(tf, at);
  const inZone = ob => ob && preis >= ob.bottom - PIP && preis <= ob.top + PIP;
  return { ...phase(lvl, t, t), ...a, fib: fib(a.range, preis), amPoi: inZone(a.poi?.ob), amTrendPoi: inZone(a.trendPoi?.ob),
    poiAbstand: a.poi ? pips(Math.abs(a.poi.preis - preis)) : null };
}

// Kausaler Trade der Wende: Entry = Schluss der Kerze, die das Pivot bestätigt; SL = Pivot; TP = Target der Wende-Seite zum selben Stand.
// Simuliert auf M5, Ziel und Stopp in derselben M5-Kerze = Verlust. Kein Spread.
function trade(w, d, tgt) {
  const ek = cs[idxAt(cs, w.knownAt - sec)];
  if (!ek || !tgt) return { status: 'kein Target' };
  const entry = ek.close, sl = w.preis, tp = tgt.preis, risk = (entry - sl) * d, reward = (tp - entry) * d;
  if (risk <= 0 || reward <= 0) return { status: 'Target schon erreicht', entry };
  let mfe = 0;
  for (let i = idxAt(M5, w.knownAt); i < M5.length && M5[i].time < w.knownAt + 45 * 86400; i++) {
    const c = M5[i], slHit = d > 0 ? c.low <= sl : c.high >= sl, tpHit = d > 0 ? c.high >= tp : c.low <= tp;
    if (slHit) return { status: 'loss', entry, sl, tp, rr: reward / risk, r: -1, riskPips: pips(risk), mfeR: mfe, dauerH: (c.time - w.knownAt) / 3600 };
    if (tpHit) return { status: 'win', entry, sl, tp, rr: reward / risk, r: reward / risk, riskPips: pips(risk), mfeR: reward / risk, dauerH: (c.time - w.knownAt) / 3600 };
    mfe = Math.max(mfe, ((d > 0 ? c.high : c.low) - entry) * d / risk);
  }
  return { status: 'offen', entry, sl, tp, rr: reward / risk, riskPips: pips(risk) };
}

fs.mkdirSync(`local-data/wendepunkte/roh${RANGE ? '-range' : ''}`, { recursive: true });
const out = fs.createWriteStream(`local-data/wendepunkte/roh${RANGE ? '-range' : ''}/${inst}-${TF}-${monat}.jsonl`);
for (const { p: w, vor, gegen } of kand) {
  const d = w.typ === 'low' ? 1 : -1, tW = w.zeit + sec, k = kerze(w.zeit);
  const hielt = final.has(`${w.typ}|${w.zeit}`);
  // Strecke nach der Wende: bis zum nächsten Punkt der endgültigen Linie (hielt) bzw. bis zum Pivot, das sie überbot.
  const naechstes = finalListe.find(q => q.zeit > w.zeit);
  const ende = naechstes?.zeit ?? tW + 20 * sec;
  const mitte = Math.floor((w.zeit + ende) / 2 / sec) * sec + sec;
  const spaeter = phase(L, Math.max(tW, mitte), Infinity);
  // Verzug ab der Wende-Kerze, gelesen an der Live-Kante der Ebene: erkannt = zeigt die Bewegung der Strecke (Trend oder Korrektur),
  // trend = zeigt einen Trend in Wende-Richtung, endbild = zeigt das, was Str 2.0 später für die Strecke zeigt. Gesucht bis zum Ende der
  // übernächsten Strecke: eine Trend-Erkennung erst im Folgeschenkel ist genau der späte Fall.
  const ende2 = finalListe.find(q => q.zeit > ende)?.zeit ?? ende + 20 * sec;
  const ziel = phaseText(spaeter);
  let erkannt = null, erkanntTrend = null, erkanntEnd = null;
  for (let i = idxAt(cs, w.zeit) + 1; i < cs.length && cs[i].time <= Math.max(ende2, tW + 6 * sec); i++) {
    const t = cs[i].time + sec, live = phaseAt(L, t, { asOf: t });
    if (erkannt == null && bewegung(live) === d) erkannt = t;
    if (erkanntTrend == null && (live.phase === 'up' || live.phase === 'down') && DIR[live.phase] === d) erkanntTrend = t;
    if (erkanntEnd == null && phaseText(live) === ziel) erkanntEnd = t;
    if (erkannt != null && erkanntTrend != null && erkanntEnd != null) break;
  }
  const bars = t => (t == null ? null : Math.round((t - tW) / sec));
  // Bruch des Wende-Pivots per Schluss nach der Bestätigung; Gegen-Pivot der Linie per Schluss gebrochen, bevor das passiert.
  let bruch = null, gegenBruch = null;
  for (let i = idxAt(cs, w.knownAt); i < cs.length && cs[i].time < w.knownAt + 60 * 86400; i++) {
    const c = cs[i];
    if (!gegenBruch && gegen && (d > 0 ? c.close > gegen.preis : c.close < gegen.preis)) gegenBruch = c.time;
    if ((d > 0 ? c.close < w.preis : c.close > w.preis)) { bruch = c.time; break; }
  }
  const eigen = kontext(TF, tW, w.preis), eigenK = kontext(TF, w.knownAt, w.preis);
  const tgt = d > 0 ? eigenK.targetLong : eigenK.targetShort;
  const rec = {
    inst, tf: TF, typ: w.typ, seite: d > 0 ? 'long' : 'short', zeit: w.zeit, berlin: berlin(w.zeit), knownAt: w.knownAt, berlinBekannt: berlin(w.knownAt),
    preis: w.preis, session: session(extremZeit(w)), hielt,
    label: vor ? (d > 0 ? (w.preis > vor.preis ? 'HL' : 'LL') : (w.preis > vor.preis ? 'HH' : 'LH')) : null,
    schenkelPips: gegen ? pips(Math.abs(gegen.preis - w.preis)) : null,
    kerze: { dochtPips: pips(d > 0 ? Math.min(k.open, k.close) - k.low : k.high - Math.max(k.open, k.close)) },
    phaseWende: { ...eigen, ...phase(L, tW, tW) }, phaseBekannt: phase(L, w.knownAt, w.knownAt),
    phaseSpaeter: spaeter, bewegungSpaeter: bewegung(spaeter), bewegungWende: bewegung(phase(L, tW, tW)),
    erkanntBars: bars(erkannt), erkanntTrendBars: bars(erkanntTrend), erkanntEndBars: bars(erkanntEnd),
    schenkelBars: Math.round((ende - w.zeit) / sec), schenkel2Bars: Math.round((ende2 - w.zeit) / sec),
    ob: obAnWende(w, d), sweep: sweepAnWende(w),
    lsWende: eigenK.lsJung.filter(l => l.typ === w.typ && l.sweepZeit >= w.zeit - 2 * sec && l.sweepZeit <= w.zeit),
    bruchZeit: bruch, bruchH: bruch == null ? null : (bruch - w.knownAt) / 3600, gegenGebrochen: !!gegenBruch && (!bruch || gegenBruch < bruch),
    htf: Object.fromEntries(HTF.map(tf => [tf, kontext(tf, tW, w.preis)])),
    targetBeiBestaetigung: tgt, trade: trade(w, d, tgt),
  };
  // Range-Wenden werden erst Tage nach der Wende-Kerze bekannt: Stand zum Erkennungszeitpunkt für Endboss und Kreuztabelle.
  if (RANGE) rec.bekannt = { targetLong: eigenK.targetLong, targetShort: eigenK.targetShort, htf: Object.fromEntries(HTF.map(tf => [tf, kontext(tf, w.knownAt, w.preis)])) };
  out.write(JSON.stringify(rec) + '\n');
}
out.end();
console.log(inst, TF, monat, kand.length);
