// Auswertung der Wendepunkt-Messung: liest local-data/wendepunkte/roh/*.jsonl, schreibt ergebnis-<tf>.json (Kennzahlen, versioniert)
// und artifact/wenden-<tf>.json (kompakte Zeilen fürs Artifact).   node analysis/wendepunkte/auswertung.mjs [range]
// Mit "range": Wenden der Range-ZigZag (roh-range/), Dateien mit Endung -range.
// Bewertung nach Winrate zuerst (CLAUDE.md), Max-DD daneben, ΣR nur als Beiwert. Ein Merkmal gilt erst als Befund, wenn es in beiden
// Halbjahren UND beiden Assets in dieselbe Richtung vom Basiswert abweicht (Gegenprüfung gegen Zufallstreffer der Merkmalssuche).
import fs from 'node:fs';
import { phaseText } from './daten.mjs';

const X = process.argv[2] === 'range' ? '-range' : '';
const ROH = `local-data/wendepunkte/roh${X}`, HIER = 'analysis/wendepunkte';
const SITE = 'https://phil1234566789.github.io/trading-monitor/';
const BAR = { '4H': '4h', '1H': '1h', M5: '5m' };
const HALB = Date.parse('2026-07-01T00:00Z') / 1000;
const MIN_N = { '4H': 15, '1H': 30, M5: 80 };

const zeilen = tf => fs.readdirSync(ROH).filter(f => f.includes(`-${tf}-`)).flatMap(f => fs.readFileSync(`${ROH}/${f}`, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse))
  .sort((a, b) => a.knownAt - b.knownAt);

const d = w => (w.seite === 'long' ? 1 : -1);
const DIR = { up: 1, down: -1 };
// Lage der Wende zur Phase: mit dem Trend (Wende setzt den Trend fort), gegen ihn, oder ohne Trend.
const zumTrend = (w, p) => !p?.richtung ? 'ohne Trend' : DIR[p.richtung] === d(w) ? 'Wende mit Trend' : 'Wende gegen Trend';
const fibBand = f => f == null ? 'kein Range' : f < 0 ? 'neues Extrem (<0)' : f < 0.382 ? '0–0,382' : f < 0.5 ? '0,382–0,5' : f <= 0.667 ? '0,5–0,667' : f <= 0.786 ? '0,667–0,786' : f <= 1 ? '0,786–1' : 'jenseits Trendstart (>1)';
const stufe = arr => ['major', 'medium', 'minor'].find(s => arr.some(x => x.stufe === s)) ?? null;

// Merkmale je Wende, alle mit Stand an der Wende-Kerze bzw. bei Bestätigung (≤ Entry).
function merkmale(w) {
  const p = w.phaseWende, m = {
    'Phase (eigene Ebene)': phaseText(p),
    'Lage zum Trend': zumTrend(w, p),
    'Phase × Lage': `${phaseText(p)} · ${zumTrend(w, p)}`,
    // Fib nur für Wenden mit dem Trend (Ende einer Gegenbewegung): eine Wende gegen den Trend sitzt am Trend-Extrem, ihr Fib ist ~0.
    'Fib der Korrektur-Wende': zumTrend(w, p) === 'Wende mit Trend' ? fibBand(p.fib) : '– (keine Korrektur-Wende)',
    'OB an der Wende': w.ob.length ? 'ja' : 'nein',
    'OB frisch (erste Berührung)': w.ob.some(o => o.frisch) ? 'ja' : 'nein',
    'OB-TF (höchster)': ['4H', '1H', 'M15', 'M5'].find(t => w.ob.some(o => o.tf === t)) ?? 'kein OB',
    'LQ-Sweep an der Wende': stufe(w.sweep) ?? 'kein Sweep',
    'Gültiger LS (Str 2.0)': w.lsWende.length ? (stufe(w.lsWende) ?? 'ja') : 'nein',
    'Am POI der Gegenseite': p.amPoi ? 'ja' : 'nein',
    'Am Trend-POI': p.amTrendPoi ? 'ja' : 'nein',
    'Kraft (Str 2.0) zeigt Wende-Seite': p.kraft == null ? 'keine Kraft' : p.kraft === w.seite ? 'ja' : 'nein',
    'Live-Phase zeigt schon Wende-Richtung': w.bewegungWende === d(w) ? 'ja' : w.bewegungWende === 0 ? 'neutral' : 'nein',
    'Session': w.session,
    'Pivot-Label': w.label ?? '–',
  };
  for (const [tf, h] of Object.entries(w.htf)) {
    m[`${tf}: Phase`] = phaseText(h);
    m[`${tf}: Lage zum Trend`] = zumTrend(w, h);
    m[`${tf}: Kraft zeigt Wende-Seite`] = h.kraft == null ? 'keine Kraft' : h.kraft === w.seite ? 'ja' : 'nein';
    m[`${tf}: Major Inducement (LS jung)`] = h.lsJung.some(l => l.stufe === 'major') ? (h.lsJung.some(l => l.stufe === 'major' && (l.typ === 'low' ? 1 : -1) === d(w)) ? 'Major in Wende-Richtung' : 'Major gegen Wende') : 'kein Major';
    m[`${tf}: am POI`] = h.amPoi || h.amTrendPoi ? 'ja' : 'nein';
    m[`${tf}: Fib`] = zumTrend(w, h) === 'Wende mit Trend' ? fibBand(h.fib) : '– (keine Korrektur-Wende)';
  }
  if (w.htf['4H'] && w.htf['1H']) m['4H × 1H Lage'] = `4H ${zumTrend(w, w.htf['4H']).replace('Wende ', '')} · 1H ${zumTrend(w, w.htf['1H']).replace('Wende ', '')}`;
  return m;
}

// Kennzahlen einer Gruppe: Hielt-Quote, Gegenpivot-Bruch, Trade-WR, Max-DD (R, chronologisch), ΣR.
function kennzahlen(ws) {
  const tr = ws.filter(w => w.trade.status === 'win' || w.trade.status === 'loss');
  let sum = 0, peak = 0, dd = 0;
  for (const w of tr) { sum += w.trade.r; peak = Math.max(peak, sum); dd = Math.max(dd, peak - sum); }
  const wins = tr.filter(w => w.trade.status === 'win').length;
  const q = (n, k) => (k ? Math.round(n / k * 1000) / 10 : null);
  return { n: ws.length, hielt: q(ws.filter(w => w.hielt).length, ws.length), gegenBruch: q(ws.filter(w => w.gegenGebrochen).length, ws.length),
    trades: tr.length, wr: q(wins, tr.length), maxDD: Math.round(dd * 10) / 10, sumR: Math.round(sum * 10) / 10,
    rrMedian: tr.length ? Math.round(tr.map(w => w.trade.rr).sort((a, b) => a - b)[tr.length >> 1] * 100) / 100 : null };
}

const gruppiere = (ws, f) => ws.reduce((m, w) => ((m[f(w)] ??= []).push(w), m), {});

function auswerten(tf) {
  const ws = zeilen(tf);
  if (!ws.length) return null;
  ws.forEach(w => { w.m = merkmale(w); });
  const basis = kennzahlen(ws);
  const teile = { 'H1 2026': w => w.zeit < HALB, 'H2 2026': w => w.zeit >= HALB, GBPUSD: w => w.inst === 'GBPUSD', EURUSD: w => w.inst === 'EURUSD' };
  const basisTeil = Object.fromEntries(Object.entries(teile).map(([k, f]) => [k, kennzahlen(ws.filter(f))]));
  // Gegenprüfung: Abweichung vom Basiswert des jeweiligen Teils, in allen vier Teilen gleiches Vorzeichen (Trade-WR).
  const pruefe = sel => {
    const teil = Object.fromEntries(Object.entries(teile).map(([k, f]) => [k, kennzahlen(sel.filter(f))]));
    const delta = Object.entries(teil).map(([k, x]) => (x.trades >= 8 && basisTeil[k].wr != null && x.wr != null ? x.wr - basisTeil[k].wr : null));
    const stabil = delta.every(x => x != null && x > 0) ? 'besser' : delta.every(x => x != null && x < 0) ? 'schlechter' : null;
    return { teil, stabil };
  };
  const merkmalNamen = Object.keys(ws[0].m);
  const einzel = merkmalNamen.map(name => ({ name, werte: Object.entries(gruppiere(ws, w => w.m[name]))
    .map(([wert, sel]) => ({ wert, ...kennzahlen(sel), ...pruefe(sel) })).sort((a, b) => b.n - a.n) }));
  // Paare zweier Merkmale (ohne die zusammengesetzten), nur mit genug Trades; Liste der stabil besseren/schlechteren.
  const basisNamen = merkmalNamen.filter(n => !n.includes('×') && n !== 'Pivot-Label');
  const paare = [];
  for (let i = 0; i < basisNamen.length; i++) for (let j = i + 1; j < basisNamen.length; j++) {
    for (const [wert, sel] of Object.entries(gruppiere(ws, w => `${w.m[basisNamen[i]]} ‖ ${w.m[basisNamen[j]]}`))) {
      const k = kennzahlen(sel);
      if (k.trades < MIN_N[tf]) continue;
      const pr = pruefe(sel);
      if (pr.stabil) paare.push({ merkmale: `${basisNamen[i]} ‖ ${basisNamen[j]}`, wert, ...k, ...pr });
    }
  }
  paare.sort((a, b) => b.wr - a.wr);
  // Erkennungsverzug (nur gehaltene Wenden): Kerzen ab der Wende, bis die Live-Kante die Bewegung, einen Trend in Wende-Richtung bzw.
  // das spätere Endbild der Strecke zeigt; null = nicht bis zum Ende der übernächsten Strecke.
  const gehalten = ws.filter(w => w.hielt);
  const verteilung = key => {
    const v = gehalten.map(w => w[key]).filter(x => x != null).sort((a, b) => a - b);
    const p = q => (v.length ? v[Math.min(v.length - 1, Math.floor(q * v.length))] : null);
    const imSchenkel = gehalten.filter(w => w[key] != null && w[key] <= w.schenkelBars).length;
    return { median: p(0.5), p25: p(0.25), p75: p(0.75), nie: gehalten.length - v.length, imSchenkel, n: gehalten.length };
  };
  // Kategorien fürs Balkenbild, je Wende eine: schon an der Wende-Kerze, im Schenkel, erst im Folgeschenkel, nicht bis zu dessen Ende.
  // trend: nur Strecken, die Str 2.0 später selbst als Trend in Wende-Richtung zeigt (ein Rücksetzer soll keinen Trend zeigen).
  // endbild: alle Strecken, live dieselbe Phase wie später.
  const trendSpaeter = w => (w.phaseSpaeter.phase === 'up' || w.phaseSpaeter.phase === 'down') && DIR[w.phaseSpaeter.phase] === d(w);
  const kat = (w, jetzt, bars) => jetzt ? 'sofort' : bars == null ? 'nie' : bars <= w.schenkelBars ? 'imSchenkel' : 'folge';
  const zaehle = (sel, f) => Object.fromEntries(['sofort', 'imSchenkel', 'folge', 'nie'].map(k => [k, sel.filter(w => f(w) === k).length]));
  const echte = gehalten.filter(trendSpaeter);
  const kategorien = {
    trend: { n: echte.length, ...zaehle(echte, w => kat(w, phaseText(w.phaseWende) === phaseText(w.phaseSpaeter), w.erkanntTrendBars)) },
    endbild: { n: gehalten.length, ...zaehle(gehalten, w => kat(w, phaseText(w.phaseWende) === phaseText(w.phaseSpaeter), w.erkanntEndBars)) },
  };
  const median = xs => (x => x.length ? x[x.length >> 1] : null)(xs.filter(x => x != null).sort((a, b) => a - b));
  kategorien.trend.median = median(echte.map(w => w.erkanntTrendBars));
  kategorien.trend.schenkelMedian = median(echte.map(w => w.schenkelBars));
  // Ohne Deckel (verzugVoll.mjs): wann die Live-Kante den Trend der Strecke zum ersten Mal zeigt, wenn nicht schon bis zum Folgeschenkel.
  const spaet = echte.filter(w => w.erkanntTrendBars == null).map(w => w.erkanntTrendVollBars);
  kategorien.trend.spaetMedian = median(spaet);
  kategorien.trend.spaetP75 = (x => x.length ? x[Math.floor(x.length * 0.75)] : null)(spaet.filter(x => x != null).sort((a, b) => a - b));
  kategorien.trend.spaetNie60Tage = spaet.filter(x => x == null).length;
  // Wie sah die Live-Phase an der Wende aus, wenn die Strecke später Trend war?
  kategorien.trend.anDerWende = Object.entries(gruppiere(echte, w => phaseText(w.phaseWende))).map(([k, v]) => ({ k, n: v.length })).sort((a, b) => b.n - a.n);
  const erkennung = { gehalten: gehalten.length, kategorien, bewegung: verteilung('erkanntBars'), trend: verteilung('erkanntTrendBars'), endbild: verteilung('erkanntEndBars'),
    schenkelMedian: (x => x[x.length >> 1])(gehalten.map(w => w.schenkelBars).sort((a, b) => a - b)),
    spaeterJePhase: Object.entries(gruppiere(gehalten, w => `${phaseText(w.phaseWende)} → ${phaseText(w.phaseSpaeter)}`))
      .map(([k, v]) => ({ k, n: v.length, endMedian: (x => x.length ? x[x.length >> 1] : null)(v.map(w => w.erkanntEndBars).filter(x => x != null).sort((a, b) => a - b)) }))
      .sort((a, b) => b.n - a.n).slice(0, 14) };
  return { tf, basis, basisTeil, einzel, paare: [...paare.filter(p => p.stabil === 'besser').slice(0, 25), ...paare.filter(p => p.stabil === 'schlechter').sort((a, b) => a.wr - b.wr).slice(0, 15)], erkennung, ws };
}

// Kompakte Zeile fürs Artifact (Spalten wie Philips Excel: Datum, Asset, Seite, Zeit, 4H/1H/M5-Analyse, Targets, POI).
const kurzZiel = t => (t ? `${t.preis.toFixed(5)}${t.w === 'wahrscheinlich' ? '' : t.w === 'unwahrscheinlich' ? ' (schwach)' : ''}` : '');
function zeile(w) {
  const ebene = (h, tf) => h && { p: phaseText(h), f: h.fib, k: h.kraft, tl: kurzZiel(h.targetLong), ts: kurzZiel(h.targetShort),
    poi: h.poi ? `${h.poi.seite} ${h.poi.preis.toFixed(5)}${h.poi.gold ? ' gold' : ''} · ${h.poiAbstand} Pips` : '', amPoi: h.amPoi || h.amTrendPoi,
    ls: h.lsJung?.map(l => `${l.typ === 'low' ? 'Low' : 'High'} ${l.stufe}`).join(', ') ?? '', tf };
  return { i: w.inst, tf: w.tf, s: w.seite, z: w.zeit, b: w.berlin, bk: w.berlinBekannt, px: w.preis, se: w.session, h: w.hielt, lb: w.label,
    sp: w.phaseSpaeter && phaseText(w.phaseSpaeter), v: w.erkanntBars, vt: w.erkanntTrendBars ?? w.erkanntTrendVollBars ?? null, ve: w.erkanntEndBars, sb: w.schenkelBars,
    ob: w.ob.map(o => `${o.tf}${o.frisch ? ' frisch' : ''}`).join(', '), sw: w.sweep.map(x => `${x.tf} ${x.stufe}`).join(', '),
    ls: w.lsWende.map(l => l.stufe).join(', '), br: w.bruchH, gb: w.gegenGebrochen,
    e: ebene(w.phaseWende, w.tf), H4: ebene(w.htf['4H'], '4H'), H1: ebene(w.htf['1H'], '1H'),
    t: w.trade.status, r: w.trade.r ?? null, rr: w.trade.rr ? Math.round(w.trade.rr * 100) / 100 : null,
    link: `${SITE}#/?instrument=${w.inst}&bar=${BAR[w.tf]}&replay=${w.knownAt}` };
}

fs.mkdirSync(`${HIER}/artifact`, { recursive: true });
for (const tf of ['4H', '1H', 'M5']) {
  const a = auswerten(tf);
  if (!a) continue;
  const { ws, ...kennz } = a;
  fs.writeFileSync(`${HIER}/ergebnis${X}-${tf}.json`, JSON.stringify(kennz, null, 1));
  fs.writeFileSync(`${HIER}/artifact/ergebnis${X}-${tf}.json`, JSON.stringify(kennz));
  fs.writeFileSync(`${HIER}/artifact/wenden${X}-${tf}.json`, JSON.stringify(ws.map(zeile)));
  console.log(tf, JSON.stringify(kennz.basis), JSON.stringify(kennz.erkennung.trend), kennz.paare.length);
}
