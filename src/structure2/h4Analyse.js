// „H4 Analyse“: auf der 4H-Ebene von Struktur 2.0 as-of alle gültigen 4H-LS, der Retest eines 4H-OB in Trendrichtung, der
// Sweep eines 4H-Pivots beim Retest, der folgende 1H-OB-Retest und die nächsten Targets/POIs (h4Targets.js).
// OBs = Zonen der Kette (detectZones), mit Chart-Kante (zoneEdge.js), Pivots = Zickzack der Ebene, Touch = candleTouchesOrderBlock.
import { candleTouchesOrderBlock, candleInvalidatesOrderBlock } from '../orderBlockDetection.js';
import { phaseAt } from './chain.js';
import { zigzag } from './timeline.js';
import { ownPhaseAt } from './level.js';
import { firstAfter, schlussZurueck } from './pivots.js';
import { h4Targets, zoneVorne } from './h4Targets.js';
import { zoneZu } from './zoneEdge.js';
import { poiStand } from './h4Poi.js';
import { instrumentConfig } from '../instrumentConfig.js';
import { pivotBeforeRangeOrigin } from '../liquiditySourceOwnership.js';

const geschlossen = (L, asOf) => L.candles.slice(0, firstAfter(L.candles, asOf - L.sec));

// 1H-Retest nach dem 4H-Retest: erste Kerze ab ab, in der eine gültige Zone in Trendrichtung berührt wird (auch eine davor begonnene, bei ab
// noch laufende Berührung). Brüche zählen ab knownAt: ein davor gebrochener OB ist tot (XAU 10.03.: 1H-OB 24.02. 01:00, gebrochen am 27.02. 17:00).
function ersterRetestAb(zones, candles, dir, ab) {
  let best = null;
  for (const z of zones) {
    if (z.dir !== dir) continue;
    let retest = null;
    for (let i = firstAfter(candles, z.knownAt - 1); i < candles.length; i++) {
      const jetzt = zoneZu(z, candles[i].time);
      if (candleInvalidatesOrderBlock(candles[i], jetzt)) { retest = null; break; }
      if (retest == null && candles[i].time >= ab && candleTouchesOrderBlock(candles[i], jetzt)) retest = candles[i].time;
    }
    if (retest != null && (!best || retest < best.retestZeit)) best = { ...zoneZu(z, candles.at(-1).time), retestZeit: retest };
  }
  return best;
}

// Ungetroffen bis asOf: keine Kerze nach dem Pivot hat seinen Preis überschritten.
const ungetroffen = (p, candles, bis = Infinity) => !candles.some(c => c.time > p.zeit && c.time < bis
  && (p.typ === 'high' ? c.high > p.preis : c.low < p.preis));

// Protected-Verlauf as-of: jedes Protected Pivot der Ebene bis es nachrückt, das letzte bis asOf. ursprung = das Pivot ist der
// Start des Trends selbst (Uptrend.low/Downtrend.high), kein nachgerücktes Protected. choch = der Schluss, der genau
// dieses Level gebrochen hat (choch-Event der Ebene); dann endet der Eintrag an der Bruchkerze. Ein nie gebrochenes bleibt Protected.
function protectedVerlauf(L, asOf) {
  const out = [];
  for (const r of L.segments) {
    if (r.knownAt > asOf || !r.protected || out.at(-1)?.zeit === r.protected.zeit) continue;
    if (out.length) out.at(-1).bis = r.knownAt;
    out.push({ ...r.protected, typ: r.richtung === 'down' ? 'high' : 'low', ursprung: r.protected.zeit === r.trendVon, bis: asOf, knownAt: r.knownAt, choch: null });
  }
  for (const e of L.events) {
    if (e.typ !== 'choch' || e.knownAt > asOf) continue;
    const p = out.findLast(x => x.preis === e.preis && x.typ === (e.richtung === 'up' ? 'high' : 'low') && x.knownAt <= e.knownAt && x.zeit < e.zeit);
    if (p) Object.assign(p, { choch: { zeit: e.zeit, knownAt: e.knownAt }, bis: e.zeit });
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

// Trend lief nach dem LS-Pivot und vor der Sweep-Kerze weiter: ein Pivot in Trendrichtung jenseits des ersten Pivots in
// Trendrichtung nach dem LS. piv = Zickzack der Ebene.
export function trendLiefWeiter(piv, ls, d, sweepZeit) {
  const typ = d < 0 ? 'low' : 'high';
  const [erstes, ...rest] = piv.filter(p => p.typ === typ && p.zeit > ls.zeit && p.zeit < sweepZeit);
  return rest.some(p => (p.preis - erstes.preis) * d > 0);
}

// 4H-LS gültig (trading/dob-setup.md, „LQ-Level vor dem Range-Extrem“ und R6): nach dem Trendstart und entweder vor dem Trend-Extrem
// oder der Trend lief danach weiter. Stand asOf (Schluss der Sweep-Kerze), Extreme ab der Sweep-Kerze zählen nicht.
export function lsGueltig(L, ls, trend, sweepZeit, asOf = sweepZeit + L.sec) {
  return lsImSchenkel(trendRanges(L, asOf, sweepZeit).at(-1), zigzag(L, { asOf }), ls, trend, sweepZeit);
}

function lsImSchenkel(range, piv, ls, trend, sweepZeit) {
  const imTrend = range?.richtung === trend;
  if (imTrend && ls.zeit <= range.start.zeit) return false;
  const current = { [trend === 'up' ? 'high' : 'low']: { pivotTime: range?.ende?.zeit } };
  return (imTrend && pivotBeforeRangeOrigin(current, `${trend}trend`, ls.zeit))
    || trendLiefWeiter(piv, ls, trend === 'up' ? 1 : -1, sweepZeit);
}

// LS aus einem früheren, beendeten Schenkel seiner Richtung, auch gegen den laufenden Trend (GBP 04.11.: High 16.09. aus dem Downtrend
// ab 21.08., gesweept im Uptrend). Regel des Schenkels: nach dessen Start, vor dessen Extrem. Der laufende Schenkel bleibt bei lsGueltig.
function imFrueherenSchenkel(L, p, schluss, sweepZeit) {
  const richtung = p.typ === 'high' ? 'down' : 'up';
  return trendRanges(L, schluss, sweepZeit).slice(0, -1)
    .some(r => r.richtung === richtung && r.ende && p.zeit > r.start.zeit && p.zeit < r.ende.zeit);
}

// Alle gültigen 4H-LS bis asOf, auch ohne OB-Retest (ein LS allein kann den Trend fortführen). Sweep = erste Kerze jenseits des Pivots;
// Pivot, Trend und Gültigkeit mit Stand am Schluss dieser Kerze, ein gezeigter LS verschwindet später nicht.
// frueherSchenkel: vorerst nur Anzeige, keine Bewertung (poiStand bekommt sie nicht).
function alleLs(L, candles, asOf) {
  const out = [];
  for (const p of L.pivots) {
    if (p.knownAt > asOf) continue;
    let i = firstAfter(candles, p.zeit);
    while (i < candles.length && !(p.typ === 'high' ? candles[i].high > p.preis : candles[i].low < p.preis)) i++;
    const k = candles[i], schluss = k && k.time + L.sec;
    if (!k || p.knownAt > schluss) continue;
    // Eigene Phase statt phaseAt: 4H liest die Richtung nicht vom Kind, und phaseAt je Pivot kostete mit 1H-Kind rund 1 s.
    const trend = ownPhaseAt(L, schluss, schluss).richtung;
    if (!zigzag(L, { asOf: schluss }).some(q => q.typ === p.typ && q.zeit === p.zeit)) continue;
    const laufend = trend === (p.typ === 'high' ? 'down' : 'up') && lsGueltig(L, p, trend, k.time);
    if (!laufend && !imFrueherenSchenkel(L, p, schluss, k.time)) continue;
    out.push({ typ: p.typ, zeit: p.zeit, preis: p.preis, sweepZeit: k.time,
      ...(!laufend && { frueherSchenkel: true }) });
  }
  return out;
}

// Trend mit Stand t. Eigene Phase zuerst, phaseAt je Kerze kostete mit 1H-Kind rund 1 s; nur ohne eigene Phase (Strukturstart, vom 1H
// geliehen) entscheidet phaseAt.
const trendZu = (L, t) => ownPhaseAt(L, t, t).richtung ?? phaseAt(L, t, { asOf: t }).richtung;

// Alles, was die Targets zum Stand t brauchen. Protected erreicht = eine Kerze nach dem Pivot hat seinen Preis berührt;
// Korrektur-Tief = tiefstes danach bestätigtes, ungetroffenes Pivot (Downtrend gespiegelt).
function targetKontext(L, candles, t, sweepZeit = t) {
  const c = candles.slice(0, firstAfter(candles, t - L.sec));
  const trend = trendZu(L, t), d = trend === 'up' ? 1 : -1, gegen = d > 0 ? 'low' : 'high';
  const letzteRange = vor => { const r = trendRanges(L, t, vor).at(-1); return r?.richtung === trend ? r : null; };
  const range = letzteRange(Infinity), piv = zigzag(L, { asOf: t });
  const protectedLevel = protectedVerlauf(L, t).at(-1);
  const erreicht = protectedLevel && c.find(k => k.time > protectedLevel.zeit && (d > 0 ? k.low <= protectedLevel.preis : k.high >= protectedLevel.preis));
  const korrekturTief = !erreicht ? null : L.pivots.filter(p => p.typ === gegen && p.knownAt <= t && p.zeit >= erreicht.time && ungetroffen(p, c))
    .reduce((a, p) => (!a || (p.preis - a.preis) * d < 0 ? p : a), null);
  return { range, sweepRange: letzteRange(sweepZeit), protectedLevel, protectedErreicht: !!erreicht, korrekturTief,
    lqLevel: piv.filter(p => p.typ === gegen && ungetroffen(p, c) && lsImSchenkel(trendRanges(L, t, t).at(-1), piv, p, trend, t)) };
}

// Wahrscheinlich ist die Seite der letzten Kraft (h4Poi.js); der Ersatz nach erreichtem Protected bleibt unwahrscheinlich.
const wahrscheinlichkeit = (t, kraft) => (t.ersatz ? 'unwahrscheinlich' : kraft == null ? 'neutral' : kraft === t.seite ? 'wahrscheinlich' : 'unwahrscheinlich');

export function h4Analyse(chain, { asOf, pip = instrumentConfig(chain.instrument).pip }) {
  if (!Number.isFinite(asOf)) throw new Error('structure2: h4Analyse braucht asOf (Sekunden)');
  const L = chain.levels['4H'];
  const trend = phaseAt(L, asOf, { asOf }).richtung;
  const prot = protectedVerlauf(L, asOf);
  const ranges = trendRanges(L, asOf);
  const c4 = geschlossen(L, asOf);
  // Ein LS zählt nur, wenn das Level hält (trading 03-htf-bias.md: bleibt der Kurs jenseits, ist es nur angelaufen): kein 4H-Schluss jenseits
  // ab der Kerze nach dem Sweep bis vor den ersten Gegen-OB (Umkehr, liquidität.md), ohne ihn bis asOf. Die LS-Reaktion des DOB
  // (evaluateLiquiditySweepReaction, Sweep-Extrem/Umkehr-OB) passt auf 4H nicht: ohne Umkehr-OB bleibt sie offen (GBP 24.07.: Low 08.07.
  // angelaufen, 05.11.: High 16.09. gehalten, beide ohne Umkehr-OB), und Regel A verwirft 04.11. am bullischen OB 04.11. 23:00.
  const obs4H = chain.zones.filter(z => z.tf === '4H' && z.knownAt <= asOf);
  const gehalten = l => {
    const d = l.typ === 'high' ? 1 : -1;
    const umkehr = Math.min(...obs4H.filter(z => z.dir === -d && z.startTime > l.sweepZeit).map(z => z.startTime));
    return schlussZurueck(c4, l.sweepZeit + L.sec, l.preis, -d, umkehr - 1) == null;
  };
  const ls = alleLs(L, c4, asOf).filter(gehalten);
  if (!trend) return { asOf, trend: null, ls, ob4H: null, retests: [], sweep: null, ob1H: null, targets: [], trendPoi: null, protected: prot, ranges };
  const d = trend === 'up' ? 1 : -1;
  const zonen = tf => chain.zones.filter(z => z.tf === tf && z.knownAt <= asOf);
  const zonen4H = zonen('4H');
  const piv = zigzag(L, { asOf });

  // Retest nur von OBs, die im laufenden Trend entstanden sind; sonst läuft eine Box aus dem Vorjahr durch den Chart (GBP 29.01. 19:00: 1H-OB vom 01.07.2025).
  const trendRange = ranges.at(-1)?.richtung === trend ? ranges.at(-1) : null;
  const imTrend = liste => liste.filter(z => trendRange && z.startTime >= trendRange.start.zeit);
  const st = poiStand({ candles: c4, sec: L.sec, zonen: zonen4H, ls: ls.filter(l => !l.frueherSchenkel), pip, trendAt: t => trendZu(L, t),
    kontext: (t, k) => targetKontext(L, c4, t, k.time), retestZonen: imTrend(zonen4H).filter(z => z.dir === d) });
  // Alle lebenden 4H-Retests in Trendrichtung; Anker für Sweep und 1H ist der mit der jüngsten ersten Berührung.
  const retests = st?.retests ?? [], ob4H = retests[0] ?? null;
  let sweep = null, ob1H = null;
  if (ob4H) {
    // Sweep = Docht der Retest-Kerze hinter ungetroffene Gegen-Pivots (Liquidity-Sinn „gesweept“).
    const k = c4.find(c => c.time === ob4H.retestZeit);
    const gegen = d < 0 ? 'high' : 'low';
    // Nur der Stand am Schluss der Sweep-Kerze: was danach bekannt wird, ändert den LS nicht mehr.
    const pivSweep = zigzag(L, { asOf: k.time + L.sec });
    const pivots = pivSweep.filter(p => p.typ === gegen && p.zeit < k.time && ungetroffen(p, c4, k.time)
      && (d < 0 ? k.high > p.preis : k.low < p.preis) && lsGueltig(L, p, trend, k.time));
    if (pivots.length) {
      const grenze = d < 0 ? Math.max(...pivots.map(p => p.preis)) : Math.min(...pivots.map(p => p.preis));
      const zurueck = schlussZurueck(c4, k.time, grenze, -d);
      sweep = { tf: '4H', zeit: k.time, pivots, zurueck };
    }
    const L1 = chain.levels['1H'];
    if (L1) ob1H = ersterRetestAb(imTrend(zonen('1H')), geschlossen(L1, asOf), d, ob4H.retestZeit);
  }

  const kurs = c4.at(-1)?.close;
  // Zonen von vor den Kerzen der Ebene fehlt die Touch-Historie. LQ-Level: gültig, als käme der Sweep jetzt (Stand asOf, kein Vorgriff).
  const letzte = c4.at(-1)?.time;
  const frei = zonen4H.filter(z => z.knownAt > c4[0]?.time && !c4.some(c => c.time >= z.knownAt
    && (candleTouchesOrderBlock(c, zoneZu(z, c.time)) || candleInvalidatesOrderBlock(c, zoneZu(z, c.time))))).map(z => zoneZu(z, letzte));
  const poi = st?.poi ? zoneZu(st.poi, letzte) : null;
  const targets = h4Targets({ ...targetKontext(L, c4, asOf), trend, kurs, zonen: frei, poi })
    .map(({ ersatz, ...t }) => (t.art === 'target' ? { ...t, wahrscheinlichkeit: wahrscheinlichkeit({ ...t, ersatz }, st?.kraft) }
      : { ...t, gold: st.gold, retestZeit: st.retestZeit, ob: { dir: poi.dir, startTime: poi.startTime, bottom: poi.bottom, top: poi.top } }));
  // POI der Trend-Seite (nächste Verteidigung): eigenes Feld, ohne Wirkung auf Targets und Wahrscheinlichkeit.
  const tp = st?.trendPoi.poi ? zoneZu(st.trendPoi.poi, letzte) : null;
  const trendPoi = tp && { seite: d > 0 ? 'long' : 'short', preis: zoneVorne(tp), gold: st.trendPoi.gold, retestZeit: st.trendPoi.retestZeit,
    ob: { dir: tp.dir, startTime: tp.startTime, bottom: tp.bottom, top: tp.top } };
  return { asOf, trend, ls, ob4H, retests, sweep, ob1H, targets, trendPoi, protected: prot, ranges };
}
