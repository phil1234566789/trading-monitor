// Trade-Setup 3.0, zweites Setup „LQ-Sweep + DOB“ (Mustertrade Gold-Short 14.12.2026, Entry 15:50; Long gespiegelt), Stand asOf auf
// einer Struktur-2.0-Kette mit internem Zickzack. DOB-Paar und Entry-OB liefert der Aufrufer (src/tradeSetup3LqSweep.js); hier steht,
// ob Kraftquelle, Entry-Bestätigung und Trends den Entry tragen. Spezifikation test/tradeSetup3LqSweep.test.js.
import { strukturAnalyse } from './h4Analyse.js';
import { orderBlockHinter } from '../orderBlockDetection.js';
import { internerSchenkel } from './tradeSetup3.js';

// Setup: sweep (lebender M5-LS im Trend), ob1Retest (der OB1-Retest liegt in der Sweep-Bewegung), lsReaktion (LS-Reaktion des Sweeps = IN,
// dieselbe Regel wie TS1.1/TS2.0), extremHaelt (R1: das Sweep-Extrem ist bis zum Entry nicht überboten).
// Entry: m5Bos (interner M5-BOS nach dem Sweep-Extrem), entryOb (BOS vor dem DOB → OB2, sonst bosObVon).
// Trends: M5 Swing und intern, 1H intern. M5 intern gilt bei spätem BOS als erfüllt, sobald es den BOS gab: der Rücklauf zum BOS-OB
// dreht den internen Schenkel oft, bevor der Retest kommt (14.05.: intern aufwärts um 16:24). Der 1H-Swing (h1Swing) wird gemessen, ist aber keine Bedingung: beim Mustertrade steht er
// aufwärts, während 4H, 1H intern und M5 abwärts zeigen.
export const TRADE_SETUP_3_LQ_BEDINGUNGEN = ['sweep', 'ob1Retest', 'lsReaktion', 'extremHaelt', 'm5Bos', 'entryOb', 'm5Swing', 'm5Intern', 'h1Intern'];

// Entry-OB, wenn der BOS erst nach dem DOB kommt: nur der OB, dessen Impulskerze den BOS auslöst (BOS-OB). Wird er nicht retestet, gibt
// es keinen Trade (Gold-Short 14.05.: BOS-OB 15:15, Retest 16:20; Mustertrade 14.12.: nie abgeholt). Entstanden OBs Kerze auf Kerze mit
// ihm, gilt von ihnen der hintere (Short der obere). obs: M5-OBs in Trade-Richtung, bis asOf erkannt { startTime, top, bottom }.
function bosObVon(bos, obs, sign) {
  const je = new Map(obs.map(o => [o.startTime, o])), gruppe = [];
  if (!je.has(bos.zeit)) return null;
  for (let t = bos.zeit; je.has(t); t -= 300) gruppe.unshift(je.get(t));
  for (let t = bos.zeit + 300; je.has(t); t += 300) gruppe.push(je.get(t));
  return { startTime: gruppe.reduce((w, o) => (orderBlockHinter(o, w, sign) ? o : w)).startTime, gruppe: gruppe.map(o => o.startTime) };
}

// pair { ob1RetestZeit, ob2RecognizedAt, recognizedAt } aus der DOB-Erkennung mit Stand asOf.
// entryOb { startTime, istOb2 }; obs = alle M5-OBs in Trade-Richtung, die bis asOf erkannt sind (siehe bosObVon).
// lsReaktion(ls) = evaluateLiquiditySweepReaction (src/liquiditySweepReaction.js) für diesen LS mit Stand asOf; der Aufrufer reicht sie
// herein, weil sie außerhalb der Lib liegt. Sweep-Extrem ist ihr Extrem (erster M5-Pivot ab der Touch-Kerze), kein mitwanderndes.
export function tradeSetup3LqSweep(chain, { asOf, direction, entryPrice, pair, entryOb, obs = [], lsReaktion }) {
  const r = direction === 'long' ? 'up' : 'down', d = direction === 'long' ? 1 : -1;
  const m5 = strukturAnalyse(chain, { tf: 'M5', asOf }), h1 = strukturAnalyse(chain, { tf: '1H', asOf });
  const m5i = internerSchenkel(chain, 'M5', asOf), h1i = internerSchenkel(chain, '1H', asOf);
  // Der OB1-Retest muss zwischen Touch-Kerze und Schluss der Extrem-Kerze liegen. Ohne Umkehr-OB (pending) gibt es noch kein Extrem.
  const stand = l => {
    const rk = lsReaktion(l), k = rk.extreme && { zeit: rk.extreme.time, preis: rk.extreme.price };
    return k && { ls: l, rk, extrem: k, retestDrin: pair.ob1RetestZeit >= l.sweepZeit && pair.ob1RetestZeit < k.zeit + 300 };
  };
  // M5-LS im laufenden Trend (Short: ein Hoch wird geholt); ein LS aus einem früheren Schenkel zählt nicht. Der jüngste Sweep gewinnt.
  const sweeps = m5.ls.filter(l => l.typ === (d < 0 ? 'high' : 'low') && !l.frueherSchenkel && l.sweepZeit <= pair.ob1RetestZeit).map(stand).filter(Boolean);
  // Ein Sweep mit Reaktion IN geht vor; sonst bleibt der jüngste zum Messen (Bericht: Wirkung der LS-Reaktion).
  const s = sweeps.findLast(x => x.retestDrin && x.rk.status === 'in') ?? sweeps.findLast(x => x.retestDrin) ?? null, extrem = s?.extrem ?? null;
  // ponytail: geprüft auf geschlossenen M5-Kerzen; die angefangene M5-Kerze am Entry deckt der Engulfing-Finder ab (Bruch der fernen OB-Kante).
  const haelt = !!s && s.rk.extremeBrokenAt == null;
  // Läuft der interne Schenkel in Trade-Richtung, zählen seine BOS; hat er gedreht, der erste BOS in Trade-Richtung aus der Historie.
  const bos = !extrem ? null : (m5i.richtung === r ? m5i.bosListe : chain.levels.M5.intern.bos.filter(b => b.richtung === r && b.knownAt <= asOf)).find(b => b.zeit > extrem.zeit) ?? null;
  const bosVorDob = !!bos && bos.knownAt <= pair.recognizedAt;
  const bosOb = bos && bosObVon(bos, obs, d);
  const nachBos = !!bosOb && !entryOb.istOb2 && entryOb.startTime === bosOb.startTime;
  // M5 Protected der Gegenseite jenseits des Entrys: nur Mess-Target.
  const prot = m5.protected.filter(p => !p.ursprung && !p.choch && p.typ === (d > 0 ? 'high' : 'low') && (p.preis - entryPrice) * d > 0)
    .reduce((a, p) => (!a || Math.abs(p.preis - entryPrice) < Math.abs(a.preis - entryPrice) ? p : a), null);
  const ok = { sweep: sweeps.length > 0 && m5.trend === r, ob1Retest: !!s, lsReaktion: s?.rk.status === 'in', extremHaelt: haelt, m5Bos: !!bos, entryOb: bosVorDob ? !!entryOb.istOb2 : nachBos,
    m5Swing: m5.trend === r, m5Intern: m5i.richtung === r || (!!bos && !bosVorDob), h1Swing: h1.trend === r, h1Intern: h1i.richtung === r };
  return { ok, treffer: TRADE_SETUP_3_LQ_BEDINGUNGEN.every(k => ok[k]), ls: s?.ls ?? null, lsReaktion: s ? { status: s.rk.status, reason: s.rk.reason ?? null, umkehrOb: s.rk.reactionOb?.startTime ?? null } : null, extrem, bos: bos && { zeit: bos.zeit, knownAt: bos.knownAt, nr: bos.nr, level: bos.level },
    bosVorDob, entryObArt: bosVorDob ? 'ob2' : nachBos ? 'bos' : null, bosOb, m5Trend: m5.trend, m5Intern: m5i.richtung, h1Trend: h1.trend, h1Intern: h1i.richtung, m5Protected: prot?.preis ?? null };
}
