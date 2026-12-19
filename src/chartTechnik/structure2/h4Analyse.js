// „H4/H1/M5 Analyse“: auf einer Ebene von Struktur 2.0 (4H, 1H oder M5) as-of alle gültigen LS, der Retest eines OB der Ebene in Trendrichtung,
// der Sweep eines Pivots beim Retest, der folgende Retest auf dem Kind-TF und die nächsten Targets/POIs (h4Targets.js). Kommentare unten
// sprechen von 4H/1H; für die H1 Analyse gilt dasselbe eine Ebene tiefer (1H/M15), für M5 ohne Kind-Retest.
// OBs = Zonen der Kette (detectZones), mit Chart-Kante (zoneEdge.js), Pivots = Zickzack der Ebene, Touch = candleTouchesOrderBlock.
import { candleTouchesOrderBlock, candleInvalidatesOrderBlock } from '../orderBlockDetection.js';
import { phaseAt, m5Zonen, eigenerTrend, WURZEL_OHNE_ALTTREND } from './chain.js';
import { zigzag } from './timeline.js';
import { ownPhaseAt } from './level.js';
import { BAR_SEC, firstAfter, schlussZurueck } from './pivots.js';
import { h4Targets, zoneVorne } from './h4Targets.js';
import { zoneZu, wegBis } from './zoneEdge.js';
import { poiStand } from './h4Poi.js';
import { retestPivotTod } from './retestPivotTod.js';
import { instrumentConfig } from '../../instrumentConfig.js';
import { pivotBeforeRangeOrigin } from '../rangeOrigin.js';
import { evaluateLiquiditySweepReaction, LS_REACTION_EXTREME_PERIOD } from '../liquiditySweepReaction.js';
import { detectLiquidityLevels, lsInducementTier } from '../liquidityDetection.js';
import { lqLevelGueltig } from './lqLevelGueltig.js';
import { lsReaktionStand } from './lsReaktionStand.js';

const geschlossen = (L, asOf) => L.candles.slice(0, firstAfter(L.candles, asOf - L.sec));

// Kind-TF des Retests je Ebene. 1H → M15: die Kette hat 4H/1H/M15-Zonen, M5-Zonen rechnet sie nicht; Philip hat 15m oder M5 noch nicht
// entschieden (Brain-Task h1-analyse…), M15 ist die Zonen-Ebene direkt darunter wie 1H unter 4H. M5 hat keine Zonen-Ebene darunter.
export const KIND_TF = { '4H': '1H', '1H': 'M15' };
// M5-Pivot an einer Spread-Hour-Kerze (ignored, markIgnoredCandles): nie LS, nie Target (trading marktsessions-kontext.md#spread-hour-2300-0000-uhr,
// target-findung.md#spread-hour-pivots-als-target, Philip). 4H/1H sind HTF, dort zählt die Spread Hour nicht. Die Kerze bleibt in Struktur und Pivots.
const spreadHour = (L, p) => L.tf === 'M5' && L.candles[firstAfter(L.candles, p.zeit) - 1]?.ignored === true;
const zonenDer = (chain, tf) => (tf === 'M5' ? m5Zonen(chain) : chain.zones).filter(z => z.tf === tf);
// Rückblick der Analyse je Ebene; 4H ohne (rechnet ab STRUKTUR_START). 1H über das ganze geladene Jahr kostete 10–50 s je Stand und zeichnete
// über hundert Ranges; die Ebene wird ab dem Fensteranfang gelesen, als begänne ihre Struktur dort.
// ponytail: festes Fenster, ältere 1H-LS/-Ranges fehlen; Index nach Zeit in trendRanges/targetKontext, falls 1H mehr Rückblick braucht.
// M5: 5 Tage (effektiv 5–10, weil ein laufender Trend ganz drin bleibt) rechneten je Stand max. 160 ms (GBP/XAU, 14.000 M5), 10 Tage bis 700 ms.
export const FENSTER_SEC = { '1H': 30 * 86400, M5: 5 * 86400 };

// Jeder Stand rechnete alles ab der ersten Kerze neu (O(n²) über alle Stände; XAU, jeder 4H-Schluss: 147 s). Was nur von der Ebene und
// einem Zeitpunkt t abhängt (Fenster, Trend und Target-Kontext zu t), rechnet die Analyse einmal je (Ebene, t); jeder Eintrag liest nur bis t.
const memo = (cache, L, key, f) => {
  let m = cache.get(L);
  if (!m) cache.set(L, (m = new Map()));
  if (!m.has(key)) m.set(key, f());
  return m.get(key);
};
const fenster = new WeakMap(), trends = new WeakMap(), kontexte = new WeakMap(), p2Pivots = new WeakMap();

// LS-Reaktion eines M5-LS mit Stand asOf (dieselbe Funktion wie TS1.1/TS2.0): OBs der Kette, Kerzen ohne ignorierte, P2-Pivots einmal je
// Fenster. Gelesen wird nur bis asOf: Pivots brauchen ihre Bestätigungskerzen, OBs ihren knownAt.
function lsReaktionM5(chain, L, c4, asOf) {
  const clean = c4.some(c => c.ignored) ? c4.filter(c => !c.ignored) : c4, obs = zonenDer(chain, 'M5').filter(z => z.knownAt <= asOf);
  const alle = memo(p2Pivots, L, 0, () => detectLiquidityLevels(L.candles, LS_REACTION_EXTREME_PERIOD));
  const m5 = lsReaktionStand(clean, obs, alle);
  return l => {
    const r = evaluateLiquiditySweepReaction({ dir: l.typ === 'high' ? 1 : -1, ls: { price: l.preis, touchedTime: l.sweepZeit } }, m5);
    return { status: r.status, grund: r.reason ?? null, umkehrOb: r.reactionOb?.startTime ?? null, umkehrObBekannt: r.reactionOb?.knownAt ?? null, extrem: r.extreme ? { zeit: r.extreme.time, preis: r.extreme.price } : null, extremGebrochen: r.extremeBrokenAt ?? null };
  };
}

function imFenster(L, tf, asOf) {
  if (!FENSTER_SEC[tf]) return L;
  // Top-down-Wurzel der Kette (chain.js) ersetzt das feste Fenster; der intern-Zickzack der Ebene trägt dieselbe Wurzel.
  // Ohne eigenen Trend ab der Wurzel (WURZEL_OHNE_ALTTREND) fallen Phasen und BOS des alten Trends weg: kein Trend, keine Ranges, keine LS.
  if (L.wurzel != null) {
    const w = L.wurzel, alt = WURZEL_OHNE_ALTTREND.includes(tf) && !eigenerTrend(L, w, asOf);
    return memo(fenster, L, `${w}|${alt}`, () => ({ ...L, candles: L.candles.filter(c => c.time >= w), pivots: L.pivots.filter(p => p.zeit >= w),
      segments: L.segments.filter(r => r.von >= w && !(alt && r.trendVon != null && r.trendVon < w)), events: L.events.filter(e => e.zeit >= w && !(alt && e.von != null && e.von < w)) }));
  }
  // Ab dem Segment, das am Fensteranfang lief, samt dessen Trendstart: ein länger laufender Trend bleibt ganz drin.
  const r = L.segments.findLast(x => x.von <= asOf - FENSTER_SEC[tf]);
  if (!r) return L;
  const von = Math.min(r.von, r.trendVon ?? r.von);
  return memo(fenster, L, von, () => ({ ...L, candles: L.candles.filter(c => c.time >= von), pivots: L.pivots.filter(p => p.zeit >= von),
    segments: L.segments.filter(r => r.von >= von), events: L.events.filter(e => e.zeit >= von) }));
}
const kindKerzen = (chain, tf) => chain.levels[tf] ?? (chain.kerzen?.[tf] && { candles: chain.kerzen[tf], sec: BAR_SEC[tf] });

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
    // Läuft ein älterer Trend weiter (nurKorrektur, level.js), war alles seit seinem Start nur Korrektur.
    while (out.length && out.at(-1).von >= r.trendVon) out.pop();
    if (out.length) out.at(-1).bis = Math.min(out.at(-1).bis, r.knownAt);
    out.push({ richtung: r.richtung, von: r.trendVon, bis: asOf });
  }
  const kerze = t => { const c = L.candles[firstAfter(L.candles, t) - 1]; return c?.time === t ? c : undefined; };
  return out.map(({ richtung, von, bis }) => {
    const d = richtung === 'up' ? 1 : -1, typS = d > 0 ? 'low' : 'high', typE = d > 0 ? 'high' : 'low';
    const k = kerze(von);
    const start = { typ: typS, zeit: von, preis: k ? (d > 0 ? k.low : k.high) : null, bis };
    const ende = L.pivots.filter(p => p.typ === typE && p.zeit >= von && p.zeit < Math.min(bis, vor) && p.knownAt <= asOf)
      .reduce((a, p) => (!a || (d > 0 ? p.preis > a.preis : p.preis < a.preis) ? p : a), null);
    return { richtung, start, ende: ende && { typ: typE, zeit: ende.zeit, preis: ende.preis, bis } };
  }).filter(t => t.start.preis != null).map((t, i, a) => {
    // Das Ende ist nie weniger extrem als der Start des Folgetrends (Gleich-Hoch ohne Fraktal, EUR M5 24.11. 15:35).
    const n = a[i + 1]?.start, d = t.richtung === 'up' ? 1 : -1;
    return n && n.zeit < vor && (!t.ende || (n.preis - t.ende.preis) * d > 0) ? { ...t, ende: { typ: n.typ, zeit: n.zeit, preis: n.preis, bis: t.start.bis } } : t;
  });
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
// frueherSchenkel: für die M5-Kraft und das Setup LQ-Sweep + DOB ohne Belang; nur die POI-Rechnung (poiStand, ls) lässt sie weg.
// candles: geschlossene Kerzen von L (Anfang von L.candles). Je Pivot sucht der nächste Stand die Sweep-Kerze dort weiter, wo der vorige
// aufhörte; steht sie fest, ist der Eintrag (Stand an ihrem Schluss) fertig und wird nicht neu gerechnet.
const lsJePivot = new WeakMap();
function alleLs(L, candles, asOf) {
  const out = [];
  for (const p of L.pivots) {
    if (p.knownAt > asOf || spreadHour(L, p)) continue;
    const s = memo(lsJePivot, L, p, () => ({ i: firstAfter(L.candles, p.zeit), eintrag: undefined }));
    if (s.eintrag === undefined) {
      while (s.i < candles.length && !(p.typ === 'high' ? candles[s.i].high > p.preis : candles[s.i].low < p.preis)) s.i++;
      if (s.i < candles.length) s.eintrag = lsEintrag(L, p, candles[s.i]);
    }
    // Ein früherer Stand nach einem späteren (fortgeschriebene Kette, kettenVerlauf.js): die Sweep-Kerze liegt dann noch hinter candles.
    if (s.eintrag && s.i < candles.length) out.push({ ...s.eintrag });
  }
  return out;
}

// LS-Eintrag des Pivots p mit Sweep-Kerze k, Stand am Schluss von k; null = kein gültiger LS. OB-Kanten sind kein LQ-Level (dob-setup.md).
// intern: Das Level steht nicht im Swing-Zickzack, erfüllt sonst aber jede Regel (interner LQ-Sweep). Entschieden am Sweep, danach fest.
function lsEintrag(L, p, k) {
  const schluss = k.time + L.sec;
  if (p.knownAt > schluss) return null;
  // Eigene Phase statt phaseAt: 4H liest die Richtung nicht vom Kind, und phaseAt je Pivot kostete mit 1H-Kind rund 1 s.
  const trend = ownPhaseAt(L, schluss, schluss).richtung;
  const intern = !zigzag(L, { asOf: schluss }).some(q => q.typ === p.typ && q.zeit === p.zeit) && { intern: true };
  // M5: Gültigkeit nach den TS2.0-Regeln auf Struktur 2.0 (lqLevelGueltig.js); gegen die aktuelle Range = frueherSchenkel.
  if (L.tf === 'M5') {
    const g = lqLevelGueltig(p, trendRanges(L, schluss, k.time), protectedVerlauf(L, schluss), () => trendLiefWeiter(zigzag(L, { asOf: schluss }), p, p.typ === 'high' ? -1 : 1, k.time));
    return g.gueltig ? { typ: p.typ, zeit: p.zeit, preis: p.preis, sweepZeit: k.time, regel: g.regel, ...intern, ...(g.regel !== 'trend' && { frueherSchenkel: true }) } : null;
  }
  const laufend = trend === (p.typ === 'high' ? 'down' : 'up') && lsGueltig(L, p, trend, k.time);
  if (!laufend && !imFrueherenSchenkel(L, p, schluss, k.time)) return null;
  return { typ: p.typ, zeit: p.zeit, preis: p.preis, sweepZeit: k.time, ...intern, ...(!laufend && { frueherSchenkel: true }) };
}

// Trend mit Stand t. Eigene Phase zuerst, phaseAt je Kerze kostete mit 1H-Kind rund 1 s; nur ohne eigene Phase (Strukturstart, vom 1H
// geliehen) entscheidet phaseAt.
const trendZu = (L, t) => memo(trends, L, t, () => ownPhaseAt(L, t, t).richtung ?? phaseAt(L, t, { asOf: t }).richtung);

// Trend-Extrem für Target und Fib: läuft eine geschlossene Kerze über das bestätigte Pivot hinaus, zählt ihr Extrem sofort.
// Sonst „erreicht“ der Kurs ein altes Extrem ein zweites Mal und beendet damit einen laufenden Retest (h4Poi.js). Gleichstand zählt nicht.
function weitestesExtrem(ende, candles) {
  const hoch = ende.typ === 'high', weiter = (preis, als) => (hoch ? preis > als : preis < als);
  let e = ende;
  for (let i = firstAfter(candles, ende.zeit); i < candles.length; i++) {
    const preis = hoch ? candles[i].high : candles[i].low;
    if (weiter(preis, e.preis)) e = { ...ende, zeit: candles[i].time, preis };
  }
  return e;
}

// Alles, was Targets, POI und Fib zum Stand t brauchen; range.ende = laufendes Trend-Extrem. Protected erreicht = eine Kerze nach dem Pivot hat seinen Preis berührt;
// Korrektur-Tief = tiefstes danach bestätigtes, ungetroffenes Pivot (Downtrend gespiegelt).
// candles: geschlossene Kerzen der Ebene L bis mindestens t; gelesen wird nur bis t, daher einmal je (L, t).
const targetKontext = (L, candles, t) => memo(kontexte, L, t, () => targetKontextNeu(L, candles, t));
function targetKontextNeu(L, candles, t) {
  const c = candles.slice(0, firstAfter(candles, t - L.sec));
  const trend = trendZu(L, t), d = trend === 'up' ? 1 : -1, gegen = d > 0 ? 'low' : 'high';
  const r = trendRanges(L, t).at(-1), range = r?.richtung === trend ? { ...r, ende: r.ende && weitestesExtrem(r.ende, c) } : null, piv = zigzag(L, { asOf: t });
  const protectedLevel = protectedVerlauf(L, t).at(-1);
  const erreicht = protectedLevel && c.find(k => k.time > protectedLevel.zeit && (d > 0 ? k.low <= protectedLevel.preis : k.high >= protectedLevel.preis));
  const korrekturTief = !erreicht ? null : L.pivots.filter(p => p.typ === gegen && p.knownAt <= t && p.zeit >= erreicht.time && ungetroffen(p, c))
    .reduce((a, p) => (!a || (p.preis - a.preis) * d < 0 ? p : a), null);
  const schenkel = trendRanges(L, t, t).at(-1);
  return { range, protectedLevel, protectedErreicht: !!erreicht, korrekturTief, keinTarget: p => spreadHour(L, p),
    lqLevel: piv.filter(p => p.typ === gegen && !spreadHour(L, p) && ungetroffen(p, c) && lsImSchenkel(schenkel, piv, p, trend, t)) };
}

// Dasselbe Extrem, das h4Targets als Trend-Target nimmt, für Leser außerhalb der Targets (Trade-Setup 3.0, Bedingung 6). null = keins.
export function trendExtrem(chain, { tf = '4H', asOf }) {
  const L = imFenster(chain.levels[tf], tf, asOf), { range, keinTarget } = targetKontext(L, geschlossen(L, asOf), asOf);
  return range?.ende && !keinTarget(range.ende) ? range.ende : null;
}

// Wahrscheinlich ist die Seite der letzten Kraft, auf M5 die mit mehr LS (h4Poi.js, zaehlen); der Ersatz nach erreichtem Protected
// bleibt unwahrscheinlich.
const wahrscheinlichkeit = (t, kraft) => (t.ersatz ? 'unwahrscheinlich' : kraft == null ? 'neutral' : kraft === t.seite ? 'wahrscheinlich' : 'unwahrscheinlich');

// Top-down nur für M5: zeigen 4H und 1H wie M5 in eine Richtung und lebt ein M5-LS in diese Richtung, gibt der Retest des Gegen-POI
// keine Kraft (XAU 17.11. 13:10, test/m5GegenKraftBeiLs.test.js). 4H und 1H bleiben ohne Sperre, ihr Gegen-Target ist die Info nach unten.
const hoehereTfMit = (chain, t, d) => ['4H', '1H'].every(tf => phaseAt(chain.levels[tf], t, { asOf: t }).richtung === (d > 0 ? 'up' : 'down'));

// BOS der Ebene as-of im Fenster der Analyse: Trend-BOS samt den bestätigenden nach einem CHoCH und die BOS des laufenden
// Gegenschenkels (level.js, schenkelBos). nr zählt je Schenkel ab 1, auch über den Fensteranfang hinweg (nur Anzeige).
// Eigene Funktion statt Feld der Analyse: deren Ergebnis ist Philips abgenommener Stand (structure2H4Abnahme), jedes neue Feld kippte ihn.
export function strukturBos(chain, { tf = '4H', asOf }) {
  const L = chain.levels[tf], ab = imFenster(L, tf, asOf).candles[0]?.time ?? Infinity, nr = new Map();
  return [...L.events.filter(e => e.typ === 'bos' && e.level), ...(L.schenkelBos ?? [])].filter(e => e.knownAt <= asOf)
    .sort((a, b) => a.zeit - b.zeit)
    .map(e => { const k = `${e.richtung}|${e.von}`; nr.set(k, (nr.get(k) ?? 0) + 1); return { e, nr: nr.get(k) }; })
    .filter(({ e }) => e.zeit >= ab)
    .map(({ e, nr }) => ({ typ: e.richtung === 'up' ? 'high' : 'low', zeit: e.level.zeit, preis: e.level.preis, bis: e.zeit, nr }));
}

// Interne BOS (internerZickzack.js) im Fenster der Analyse, as-of; nr zählt je internem Schenkel.
export function internBos(chain, { tf = '4H', asOf }) {
  const F = chain.levels[tf]?.intern, ab = F ? imFenster(F, tf, asOf).candles[0]?.time ?? Infinity : Infinity;
  return F ? F.bos.filter(b => b.knownAt <= asOf && b.zeit >= ab) : [];
}

// Swing-Zickzack einer Ebene für Linie, Fib-Striche und Beschriftung, ohne die übrige Analyse (die braucht die höheren Ebenen): die laufende Range
// endet am selben Extrem, an dem Target und Fib-Schwelle messen; strukturAnalyse().ranges behält das bestätigte Pivot.
export function swingRanges(chain, { tf = '4H', asOf }) {
  if (!chain.levels[tf]) return [];
  const L = imFenster(chain.levels[tf], tf, asOf), ranges = trendRanges(L, asOf), { range } = targetKontext(L, geschlossen(L, asOf), asOf);
  return range ? [...ranges.slice(0, -1), range] : ranges;
}

// Trend-Ranges des intern-zickzacks (chain.js, level.intern), im selben Fenster wie die Analyse; ohne intern-zickzack leer.
export function internRanges(chain, { tf = '4H', asOf }) {
  const F = chain.levels[tf]?.intern;
  return F ? trendRanges(imFenster(F, tf, asOf), asOf) : [];
}

// Wie strukturAnalyse auf 4H, mit den Feldnamen der Abnahme (ob4H = obRetest, ob1H = obKind).
// Suchrichtung der M5 Analyse (Top-down, Merkmal zum Beobachten, kein Filter): im 1H-Trend nur die Trendrichtung; ein lebendes Major
// Inducement (4H oder 1H) gegen den 1H-Trend erlaubt auch die Gegenrichtung. null ohne 1H-Trend.
export function m5Suchrichtung(chain, { asOf }) {
  const h1 = strukturAnalyse(chain, { tf: '1H', asOf });
  if (!h1.trend) return null;
  const mit = h1.trend === 'up' ? 'long' : 'short';
  const major = (tf, a) => a.ls.filter(l => istGegnerLs(l, h1.trend) && lsInducementTier(l.zeit, l.sweepZeit) === 'major').map(l => ({ tf, typ: l.typ, zeit: l.zeit, preis: l.preis, sweepZeit: l.sweepZeit })).at(-1);
  const inducement = major('4H', strukturAnalyse(chain, { tf: '4H', asOf })) ?? major('1H', h1) ?? null;
  return { trend1H: h1.trend, richtungen: inducement ? ['long', 'short'] : [mit], inducement };
}

export function h4Analyse(chain, opts) {
  const { obRetest, obKind, ...a } = strukturAnalyse(chain, { ...opts, tf: '4H' });
  return { ...a, ob4H: obRetest, ob1H: obKind };
}

// Swing-Trend einer Ebene mit Stand asOf (up | down | null): der Wert, den strukturAnalyse als trend liefert (Setups: m5Swing), ohne deren
// LS-Auswertung (kettenVerlauf.dobStandImTrend fragt ihn je DOB ab).
export const strukturTrend = (chain, { tf = '4H', asOf }) => phaseAt(imFenster(chain.levels[tf], tf, asOf), asOf, { asOf }).richtung;

// Kraft eines M5-LS verbraucht (trading 03-htf-bias.md „M5: wahrscheinlich ist die Seite mit mehr LS“): nach dem Sweep schließt eine Kerze
// jenseits des Swing-Extrems, das beim Sweep in LS-Richtung schon stand. Ein später entstandenes Extrem zählt nicht, sonst verbraucht jede
// kleine Gegenbewegung den LS. L ungekürzt (chain.levels.M5): im Fenster ab der Wurzel fehlt die alte Range, sobald die Wurzel weiterwandert.
const lsExtreme = new WeakMap();
export function lsVerbraucht(L, l, asOf) {
  const d = l.typ === 'high' ? -1 : 1;
  const extrem = memo(lsExtreme, L, `${l.typ}|${l.zeit}|${l.sweepZeit}`, () => trendRanges(L, l.sweepZeit, l.sweepZeit)
    .findLast(r => r.richtung === (d > 0 ? 'up' : 'down') && r.ende)?.ende ?? null);
  return !!extrem && schlussZurueck(geschlossen(L, asOf), l.sweepZeit + L.sec, extrem.preis, -d) != null;
}

// Gegner-LS: LS gegen den Swing-Trend trend (Downtrend: geholtes Tief, Uptrend: geholtes Hoch), ohne Trend keiner. Welche Ebene den Trend
// gibt, sagt der Aufrufer: die M5 Analyse ihren eigenen, m5Suchrichtung den der 1H.
export const istGegnerLs = (ls, trend) => (trend === 'down' && ls.typ === 'low') || (trend === 'up' && ls.typ === 'high');

// retestPivotBruch ('docht' | 'schluss', Standard aus): OB-Retests, deren M5-Pivot überboten wurde, sind tot (retestPivotTod.js). Als Option,
// bis die Wirkung auf H1 Analyse und dobSetup gemessen und entschieden ist.
// mitIntern: zusätzlich lsIntern, die lebenden internen LQ-Sweeps. Eigenes Feld nur auf Anforderung: Kraft, Targets und Setups lesen ls,
// also nur die externen.
// messung (nur analysis/m5-ls-reaktion): 'vorher' = M5-LS wie vor der LS-Reaktion, 'kandidaten' = alle gültigen M5-Kandidaten ungefiltert.
export function strukturAnalyse(chain, { tf = '4H', asOf, pip = instrumentConfig(chain.instrument).pip, retestPivotBruch = null, messung = null, mitIntern = false }) {
  if (!Number.isFinite(asOf)) throw new Error('structure2: strukturAnalyse braucht asOf (Sekunden)');
  const L = imFenster(chain.levels[tf], tf, asOf);
  const trend = strukturTrend(chain, { tf, asOf });
  const prot = protectedVerlauf(L, asOf);
  const ranges = trendRanges(L, asOf);
  const c4 = geschlossen(L, asOf);
  // Ein LS zählt nur, wenn das Level hält (trading 03-htf-bias.md: bleibt der Kurs jenseits, ist es nur angelaufen): kein 4H-Schluss jenseits
  // ab der Kerze nach dem Sweep bis vor den ersten Gegen-OB (Umkehr, liquidität.md), ohne ihn bis asOf. Die LS-Reaktion des DOB
  // (evaluateLiquiditySweepReaction, Sweep-Extrem/Umkehr-OB) passt auf 4H nicht: ohne Umkehr-OB bleibt sie offen (GBP 24.07.: Low 08.07.
  // angelaufen, 05.11.: High 16.09. gehalten, beide ohne Umkehr-OB), und Regel A verwirft 04.11. am bullischen OB 04.11. 23:00.
  const obs4H = zonenDer(chain, tf).filter(z => z.knownAt <= asOf);
  // Die Umkehr schützt nur, solange ihr OB lebt und beim Schluss schon bekannt war: ein gleich wieder gebrochener Gegen-OB hält das Level
  // nicht (XAU M5 14.09.: LS 06:25, OB 07:20 bricht an der Kerze 07:30, die über dem Level schließt). Gelesen wird je Schluss nur bis zu
  // dessen Kerze, ein toter LS lebt also nicht wieder auf.
  const lebt = (z, bis) => {
    for (let i = firstAfter(c4, z.knownAt - 1); i < c4.length && c4[i].time <= bis; i++) if (candleInvalidatesOrderBlock(c4[i], zoneZu(z, c4[i].time))) return false;
    return true;
  };
  const gehalten = l => {
    const d = l.typ === 'high' ? 1 : -1, umkehr = obs4H.filter(z => z.dir === -d && z.startTime > l.sweepZeit);
    for (let k = l.sweepZeit; (k = schlussZurueck(c4, k + L.sec, l.preis, -d)) != null;) {
      if (!umkehr.some(z => z.startTime <= k && z.knownAt <= k + L.sec && lebt(z, k))) return false;
    }
    return true;
  };
  // M5 (trading 03-htf-bias.md „M5: wahrscheinlich ist die Seite mit mehr LS“): ein LS entsteht erst mit bestandener LS-Reaktion (IN,
  // dieselbe Funktion wie TS1.1/TS2.0; offen oder OUT = kein LS) und lebt, bis ein Docht sein Sweep-Extrem bricht;
  // ein Schluss jenseits des Levels allein beendet ihn nicht.
  const reaktion = tf === 'M5' && messung !== 'vorher' ? lsReaktionM5(chain, L, c4, asOf) : null;
  const alle = alleLs(L, c4, asOf);
  // TS2.0 (evaluateSweepConfirmation): ein später entstandenes, extremeres Pivot derselben Seite, das selbst geholt wird, ersetzt den Sweep
  // (höherer Docht derselben Bewegung ist kein zweiter LS).
  const ersetzt = l => L.pivots.some(p => p.typ === l.typ && p.zeit > l.sweepZeit && p.knownAt <= asOf
    && (l.typ === 'high' ? p.preis > l.preis : p.preis < l.preis) && !ungetroffen(p, c4));
  const lebende = liste => (!reaktion ? liste.filter(gehalten) : liste
    .map(l => ({ ...l, reaktion: reaktion(l) })).sort((a, b) => a.zeit - b.zeit)
    .filter(l => messung === 'kandidaten' || l.reaktion.status === 'in' && l.reaktion.extremGebrochen == null && !ersetzt(l))
    .map(l => ({ ...l, verbraucht: lsVerbraucht(chain.levels[tf], l, asOf) })));
  const ls = lebende(alle.filter(l => !l.intern)), internFeld = mitIntern && { lsIntern: lebende(alle.filter(l => l.intern)) };
  if (!trend) return { asOf, ...internFeld, trend: null, ls, obRetest: null, retests: [], sweep: null, obKind: null, targets: [], trendPoi: null, protected: prot, ranges };
  const d = trend === 'up' ? 1 : -1;
  const zonen = tf => zonenDer(chain, tf).filter(z => z.knownAt <= asOf);
  const zonen4H = zonen(tf);
  const piv = zigzag(L, { asOf });

  // Retest nur von OBs, die im laufenden Trend entstanden sind; sonst läuft eine Box aus dem Vorjahr durch den Chart (GBP 29.01. 19:00: 1H-OB vom 01.07.2025).
  const trendRange = ranges.at(-1)?.richtung === trend ? ranges.at(-1) : null;
  const imTrend = liste => liste.filter(z => trendRange && z.startTime >= trendRange.start.zeit);
  // M5: Die Kraft zählt die gezeigten, nicht verbrauchten LQ-Sweeps (zaehlen).
  const st = poiStand({ candles: c4, sec: L.sec, zonen: zonen4H, ls: ls.filter(l => !l.frueherSchenkel), pip, trendAt: t => trendZu(L, t),
    kontext: t => targetKontext(L, c4, t), kerzenSerie: chain.levels[tf].candles, retestZonen: imTrend(zonen4H).filter(z => z.dir === d),
    ...(tf === 'M5' && { toleranzPips: 0, zaehlen: ls.filter(l => !l.verbraucht), gegenGesperrt: (k, dk) => hoehereTfMit(chain, k.time + L.sec, dk) }) });
  // Alle lebenden 4H-Retests in Trendrichtung; Anker für Sweep und 1H ist der mit der jüngsten ersten Berührung.
  if (retestPivotBruch && !chain.levels.M5?.intern) throw new Error('structure2: retestPivotBruch braucht den intern-zickzack auf M5');
  const retests = (st?.retests ?? []).filter(r => !retestPivotBruch || retestPivotTod(r, chain.levels.M5.intern, asOf, retestPivotBruch).totAb == null), ob4H = retests[0] ?? null;
  let sweep = null, obKind = null;
  if (ob4H) {
    // Sweep = Docht der Retest-Kerze hinter ungetroffene Gegen-Pivots (Liquidity-Sinn „gesweept“).
    const k = c4.find(c => c.time === ob4H.retestZeit);
    const gegen = d < 0 ? 'high' : 'low';
    // Nur der Stand am Schluss der Sweep-Kerze: was danach bekannt wird, ändert den LS nicht mehr.
    const pivSweep = zigzag(L, { asOf: k.time + L.sec });
    const pivots = pivSweep.filter(p => p.typ === gegen && p.zeit < k.time && !spreadHour(L, p) && ungetroffen(p, c4, k.time)
      && (d < 0 ? k.high > p.preis : k.low < p.preis) && lsGueltig(L, p, trend, k.time));
    if (pivots.length) {
      const grenze = d < 0 ? Math.max(...pivots.map(p => p.preis)) : Math.min(...pivots.map(p => p.preis));
      const zurueck = schlussZurueck(c4, k.time, grenze, -d);
      sweep = { tf, zeit: k.time, pivots, zurueck };
    }
    const K = kindKerzen(chain, KIND_TF[tf]);
    if (K?.candles.length) obKind = ersterRetestAb(imTrend(zonen(KIND_TF[tf])), geschlossen(K, asOf), d, ob4H.retestZeit);
  }

  const kurs = c4.at(-1)?.close;
  // Zonen von vor den Kerzen der Ebene fehlt die Touch-Historie. LQ-Level: gültig, als käme der Sweep jetzt (Stand asOf, kein Vorgriff).
  const letzte = c4.at(-1)?.time;
  const frei = zonen4H.filter(z => z.knownAt > c4[0]?.time && wegBis(chain.levels[tf].candles, z, letzte) === Infinity).map(z => zoneZu(z, letzte));
  const poi = st?.poi ? zoneZu(st.poi, letzte) : null;
  const targets = h4Targets({ ...targetKontext(L, c4, asOf), trend, kurs, zonen: frei, poi })
    .map(({ ersatz, ...t }) => (t.art === 'target' ? { ...t, wahrscheinlichkeit: wahrscheinlichkeit({ ...t, ersatz }, st?.kraft) }
      : { ...t, gold: st.gold, retestZeit: st.retestZeit, ob: { dir: poi.dir, startTime: poi.startTime, bottom: poi.bottom, top: poi.top } }));
  // POI der Trend-Seite (nächste Verteidigung): eigenes Feld, ohne Wirkung auf Targets und Wahrscheinlichkeit.
  const tp = st?.trendPoi.poi ? zoneZu(st.trendPoi.poi, letzte) : null;
  const trendPoi = tp && { seite: d > 0 ? 'long' : 'short', preis: zoneVorne(tp), gold: st.trendPoi.gold, retestZeit: st.trendPoi.retestZeit,
    ob: { dir: tp.dir, startTime: tp.startTime, bottom: tp.bottom, top: tp.top } };
  return { asOf, ...internFeld, trend, ls, obRetest: ob4H, retests, sweep, obKind, targets, trendPoi, protected: prot, ranges };
}
