// Trade-Setup 3.0, zweites Setup „LQ-Sweep + DOB“ (Mustertrade Gold-Short 14.12.2026, Entry 15:50; Long gespiegelt), Stand asOf auf
// einer Struktur-2.0-Kette mit internem Zickzack. DOB-Paar und Entry-OB liefert der Aufrufer (src/tradeSetup3LqSweep.js); hier steht,
// ob Kraftquelle, Entry-Bestätigung und Trends den Entry tragen. Spezifikation test/tradeSetup3LqSweep.test.js.
import { strukturAnalyse, m5Suchrichtung } from './h4Analyse.js';
import { orderBlockHinter } from '../orderBlockDetection.js';
import { internerSchenkel } from './tradeSetup3.js';
import { lsInducementTier } from '../liquidityDetection.js';

// Setup: sweep (lebender M5-LS, M5-Trend in Trade-Richtung), ob1Retest (der OB1-Retest liegt in der Sweep-Bewegung),
// lsReaktion (LS-Reaktion des Sweeps = IN, aus der M5 Analyse), extremHaelt (R1: das Sweep-Extrem ist bis zum Entry nicht überboten).
// Entry: m5Bos (interner M5-BOS nach dem Sweep-Extrem), entryOb: Der BOS-OB entscheidet nur, wenn mehrere OBs in Frage kommen. Gibt es
// ihn (und entstand er nicht vor OB2), gilt nur er; wird er nicht retestet, gibt es keinen Trade. Gibt es keinen, gilt der OB, der da ist:
// BOS schon beim DOB da → OB2, BOS später → der erste neue M5-OB nach dem BOS.
// Trends: M5 Swing und intern, h1Richtung (h1InducementVon). M5 intern gilt bei spätem BOS als erfüllt, sobald es den BOS gab: der Rücklauf zum BOS-OB
// dreht den internen Schenkel oft, bevor der Retest kommt (14.05.: intern aufwärts um 16:24). Der 1H-Swing (h1Swing) wird gemessen, ist aber keine Bedingung: beim Mustertrade steht er
// aufwärts, während 4H, 1H intern und M5 abwärts zeigen.
export const TRADE_SETUP_3_LQ_BEDINGUNGEN = ['sweep', 'ob1Retest', 'lsReaktion', 'extremHaelt', 'm5Bos', 'entryOb', 'm5Swing', 'm5Intern', 'h1Richtung', 'suchrichtung'];

// suchrichtung: gesucht wird nur in Richtung des 1H-Trends; ein Major Inducement gegen den 1H-Trend erlaubt auch die Gegenrichtung
// (m5Suchrichtung). Ohne 1H-Trend ist keine Richtung erlaubt. h1Swing bleibt daneben als Messung „nur 1H-Trend, ohne Ausnahme“.

// BOS-OB: der OB, dessen Impulskerze den BOS auslöst (Gold-Short 14.05.: BOS-OB 15:15, Retest 16:20; Mustertrade 14.12.: nie abgeholt,
// kein Trade). Entstanden OBs Kerze auf Kerze mit
// ihm, gilt von ihnen der hintere (Short der obere). obs: M5-OBs in Trade-Richtung, bis asOf erkannt { startTime, top, bottom }.
function bosObVon(bos, obs, sign) {
  const je = new Map(obs.map(o => [o.startTime, o])), gruppe = [];
  if (!je.has(bos.zeit)) return null;
  for (let t = bos.zeit; je.has(t); t -= 300) gruppe.unshift(je.get(t));
  for (let t = bos.zeit + 300; je.has(t); t += 300) gruppe.push(je.get(t));
  return { startTime: gruppe.reduce((w, o) => (orderBlockHinter(o, w, sign) ? o : w)).startTime, gruppe: gruppe.map(o => o.startTime) };
}

// Interner M5-BOS nach dem Sweep-Extrem (Regel B, Philip „yo B“; dob-setup.md › Korrektur bestätigt, Entry-BOS): ein BOS in Trade-Richtung
// gilt, bis danach ein Gegen-BOS-2 kommt, danach zählt wieder ein neuer; ein Docht-Bruch des Ursprungs setzt nicht zurück.
function bosNachExtrem(chain, { r, extrem, asOf }) {
  const alle = chain.levels.M5.intern.bos.filter(b => b.knownAt <= asOf);
  const zurueck = alle.findLast(b => b.richtung !== r && b.nr >= 2)?.knownAt ?? -Infinity;
  return alle.find(b => b.richtung === r && b.zeit > extrem.zeit && b.knownAt > zurueck) ?? null;
}

// Kraftquelle (sweep, ob1Retest, lsReaktion) aus der M5 Analyse m5 mit ihrem Stand. Der OB1-Retest muss zwischen Touch-Kerze und Schluss
// der Extrem-Kerze liegen; ohne Umkehr-OB (pending) gibt es noch kein Extrem.
// Welcher LS gültig ist, entscheidet allein die M5 Analyse (lqLevelGueltig): was sie zeigt, zählt, auch aus einem früheren Schenkel
// (frueherSchenkel). Short: ein Hoch wird geholt, der M5-Trend zeigt abwärts. Der jüngste Sweep gewinnt, bei gleicher
// Touch-Kerze das älteste Level (dob-setup.md, Reihenfolge der Kandidaten).
// Ein Sweep-Level liegt nie innerhalb von OB1 des DOB: sonst zählt der OB1-Retest selbst als Sweep (R7, dob-setup.md). Kanten eingeschlossen.
function kraftquelleAus(m5, { direction, pair }) {
  const r = direction === 'long' ? 'up' : 'down', d = direction === 'long' ? 1 : -1;
  if (!Number.isFinite(pair.ob1?.top) || !Number.isFinite(pair.ob1?.bottom)) throw new Error('structure2: tradeSetup3LqSweep braucht pair.ob1 { top, bottom }');
  const stand = l => {
    const rk = l.reaktion, k = rk.extrem;
    return k && { ls: l, rk, extrem: k, retestDrin: pair.ob1RetestZeit >= l.sweepZeit && pair.ob1RetestZeit < k.zeit + 300 };
  };
  const inOb1 = l => l.preis >= pair.ob1.bottom && l.preis <= pair.ob1.top;
  const sweeps = m5.ls.filter(l => l.typ === (d < 0 ? 'high' : 'low') && l.sweepZeit <= pair.ob1RetestZeit && !inOb1(l)).map(stand).filter(Boolean)
    .sort((a, b) => a.ls.sweepZeit - b.ls.sweepZeit || b.ls.zeit - a.ls.zeit);
  // Ein Sweep mit Reaktion IN geht vor; sonst bleibt der jüngste zum Messen (Bericht: Wirkung der LS-Reaktion).
  const s = sweeps.findLast(x => x.retestDrin && x.rk.status === 'in') ?? sweeps.findLast(x => x.retestDrin) ?? null;
  return { s, ok: { sweep: sweeps.length > 0 && m5.trend === r, ob1Retest: !!s, lsReaktion: s?.rk.status === 'in' } };
}
const KRAFTQUELLE = ['sweep', 'ob1Retest', 'lsReaktion'];

// Kraftquelle des DOB mit Stand asOf (Pipeline: einmal je DOB mit Stand Entstehen, Philip „ja“ zum Laufzeit-Hebel). Das Ergebnis geht als
// kraftquelle in tradeSetup3LqSweep; extremHaelt prüft der Richter weiter je Entry-Stand.
export function tradeSetup3LqKraftquelle(chain, { asOf, direction, pair }) {
  const k = kraftquelleAus(strukturAnalyse(chain, { tf: 'M5', asOf }), { direction, pair });
  return { ...k, asOf, traegt: KRAFTQUELLE.every(b => k.ok[b]) };
}

// 1H Inducement in Trendrichtung (Philip, 18.12.2026, GBP-Short 19.10.: „1H Minor Inducement des pivots 19.10. 02:00 … => legitimiert den Short“):
// h1Richtung stimmt, wenn 1H intern in Trade-Richtung zeigt oder der Sweep des Setups zugleich ein lebendes Inducement der H1 Analyse im 1H-Trend
// ist (trade-from-poi.md, Bedingung 1). Nötig, weil derselbe Docht, der das Hoch holt, den internen 1H-Schenkel aufwärts dreht. Minor, Medium und
// Major zählen gleich. Das Inducement steht erst mit dem Schluss der 1H-Kerze fest, die das Level holt.
function h1InducementVon(h1, ls, r) {
  const l = ls && h1.trend === r ? h1.ls.find(x => x.typ === ls.typ && x.preis === ls.preis && ls.zeit >= x.zeit && ls.zeit < x.zeit + 3600) : null;
  return l ? { typ: l.typ, zeit: l.zeit, preis: l.preis, sweepZeit: l.sweepZeit, stufe: lsInducementTier(l.zeit, l.sweepZeit) } : null;
}

// pair { ob1RetestZeit, ob2StartTime, ob2RecognizedAt, recognizedAt, ob1: { top, bottom } } aus der DOB-Erkennung mit Stand asOf.
// entryOb { startTime, istOb2 }; obs = alle M5-OBs in Trade-Richtung, die bis asOf erkannt sind (siehe bosObVon).
// Sweep und Sweep-Extrem kommen aus der M5 Analyse (ls.reaktion = LS-Reaktion, Extrem = erster M5-Pivot ab der Touch-Kerze).
// kraftquelle (optional, tradeSetup3LqKraftquelle mit früherem Stand): Sweep und Kraftquelle von dort; extremHaelt liest die LS-Reaktion
// desselben LS mit Stand asOf (fehlt er, hält das Extrem nicht).
export function tradeSetup3LqSweep(chain, { asOf, direction, entryPrice, pair, entryOb, obs = [], kraftquelle }) {
  const r = direction === 'long' ? 'up' : 'down', d = direction === 'long' ? 1 : -1;
  const m5 = strukturAnalyse(chain, { tf: 'M5', asOf }), h1 = strukturAnalyse(chain, { tf: '1H', asOf });
  const m5i = internerSchenkel(chain, 'M5', asOf), h1i = internerSchenkel(chain, '1H', asOf);
  const kq = kraftquelle ?? kraftquelleAus(m5, { direction, pair }), s = kq.s, extrem = s?.extrem ?? null;
  const lsE = s && m5.ls.find(l => l.typ === s.ls.typ && l.zeit === s.ls.zeit && l.preis === s.ls.preis && l.sweepZeit === s.ls.sweepZeit);
  // ponytail: geprüft auf geschlossenen M5-Kerzen; die angefangene M5-Kerze am Entry deckt der Engulfing-Finder ab (Bruch der fernen OB-Kante).
  const haelt = !!lsE?.reaktion && lsE.reaktion.extremGebrochen == null;
  const bos = extrem ? bosNachExtrem(chain, { r, extrem, asOf }) : null;
  const bosVorDob = !!bos && bos.knownAt <= pair.recognizedAt;
  const bosOb = bos && bosObVon(bos, obs, d);
  // Ein BOS-OB, der vor OB2 entstand, steht nicht zur Wahl: der Entry kommt vom DOB aus.
  const entscheidet = !!bosOb && (!bosVorDob || bosOb.startTime > pair.ob2StartTime);
  const ersterNachBos = bos && !bosVorDob && !bosOb ? obs.filter(o => o.startTime > bos.zeit).reduce((a, o) => (!a || o.startTime < a.startTime ? o : a), null) : null;
  const entryObArt = !bos ? null : entscheidet ? (entryOb.startTime === bosOb.startTime ? 'bos' : null)
    : bosVorDob ? (entryOb.istOb2 ? 'ob2' : null) : (ersterNachBos?.startTime === entryOb.startTime ? 'nachBos' : null);
  // M5 Protected der Gegenseite jenseits des Entrys: nur Mess-Target.
  const prot = m5.protected.filter(p => !p.ursprung && !p.choch && p.typ === (d > 0 ? 'high' : 'low') && (p.preis - entryPrice) * d > 0)
    .reduce((a, p) => (!a || Math.abs(p.preis - entryPrice) < Math.abs(a.preis - entryPrice) ? p : a), null);
  const suche = m5Suchrichtung(chain, { asOf }), h1Inducement = h1InducementVon(h1, s?.ls, r);
  const ok = { suchrichtung: !!suche?.richtungen.includes(direction), ...kq.ok, extremHaelt: haelt, m5Bos: !!bos, entryOb: !!entryObArt,
    m5Swing: m5.trend === r, m5Intern: m5i.richtung === r || (!!bos && !bosVorDob), h1Swing: h1.trend === r, h1Intern: h1i.richtung === r,
    h1Richtung: h1i.richtung === r || !!h1Inducement };
  return { ok, treffer: TRADE_SETUP_3_LQ_BEDINGUNGEN.every(k => ok[k]), ls: s?.ls ?? null, sweepAlterSec: s ? asOf - s.ls.sweepZeit : null, lsReaktion: s ? { status: s.rk.status, reason: s.rk.grund, umkehrOb: s.rk.umkehrOb } : null, extrem, bos: bos && { zeit: bos.zeit, knownAt: bos.knownAt, nr: bos.nr, level: bos.level },
    bosVorDob, entryObArt, bosOb, m5Trend: m5.trend, m5Intern: m5i.richtung, h1Trend: h1.trend, h1Intern: h1i.richtung, h1Inducement, suchrichtung: suche, m5Protected: prot?.preis ?? null };
}
