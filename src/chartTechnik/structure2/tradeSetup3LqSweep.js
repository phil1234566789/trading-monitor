// Trade-Setup 3.0, zweites Setup „LQ-Sweep + DOB“ (Mustertrade Gold-Short 14.12.2026, Entry 15:50; Long gespiegelt), Stand asOf auf
// einer Struktur-2.0-Kette mit internem Zickzack. DOB-Paar und Entry-OB liefert der Aufrufer (src/tradeSetup3LqSweep.js); hier steht,
// ob Kraftquelle, Entry-Bestätigung und Trends den Entry tragen. Spezifikation test/tradeSetup3LqSweep.test.js.
import { strukturAnalyse } from './h4Analyse.js';
import { internerSchenkel } from './tradeSetup3.js';

// Setup: sweep (M5-LS im Trend), ob1Retest (der OB1-Retest liegt in der Sweep-Bewegung), extremHaelt (Kraftquelle lebt).
// Entry: m5Bos (interner M5-BOS nach dem Sweep-Extrem), entryOb (BOS vor dem DOB → OB2, sonst erster neuer M5-OB nach dem BOS).
// Trends: M5 Swing und intern, 1H intern. Der 1H-Swing (h1Swing) wird gemessen, ist aber keine Bedingung: beim Mustertrade steht er
// aufwärts, während 4H, 1H intern und M5 abwärts zeigen.
export const TRADE_SETUP_3_LQ_BEDINGUNGEN = ['sweep', 'ob1Retest', 'extremHaelt', 'm5Bos', 'entryOb', 'm5Swing', 'm5Intern', 'h1Intern'];

// pair { ob1RetestZeit, ob2RecognizedAt, recognizedAt } aus der DOB-Erkennung mit Stand asOf.
// entryOb { startTime, istOb2 }; obStarts = Startzeiten aller M5-OBs in Trade-Richtung, die bis asOf erkannt sind.
export function tradeSetup3LqSweep(chain, { asOf, direction, entryPrice, pair, entryOb, obStarts = [] }) {
  const r = direction === 'long' ? 'up' : 'down', d = direction === 'long' ? 1 : -1;
  const m5 = strukturAnalyse(chain, { tf: 'M5', asOf }), h1 = strukturAnalyse(chain, { tf: '1H', asOf });
  const m5i = internerSchenkel(chain, 'M5', asOf), h1i = internerSchenkel(chain, '1H', asOf);
  const kerzen = chain.levels.M5.candles.filter(c => c.time + 300 <= asOf);
  const jenseits = (a, b) => (a - b) * d < 0; // Short: a liegt über b
  // Sweep-Extrem = das Extrem der Bewegung ab der Sweep-Kerze, bis OB2 erkannt ist; der OB1-Retest muss vor seinem Schluss liegen.
  const stand = l => {
    const bis = kerzen.filter(c => c.time >= l.sweepZeit && c.time < pair.ob2RecognizedAt);
    const k = bis.reduce((a, c) => (!a || jenseits(d < 0 ? c.high : c.low, a.preis) ? { zeit: c.time, preis: d < 0 ? c.high : c.low } : a), null);
    return k && { ls: l, extrem: k, retestDrin: pair.ob1RetestZeit >= l.sweepZeit && pair.ob1RetestZeit < k.zeit + 300 };
  };
  // M5-LS im laufenden Trend (Short: ein Hoch wird geholt); ein LS aus einem früheren Schenkel zählt nicht. Der jüngste Sweep gewinnt.
  const sweeps = m5.ls.filter(l => l.typ === (d < 0 ? 'high' : 'low') && !l.frueherSchenkel && l.sweepZeit <= pair.ob1RetestZeit).map(stand).filter(Boolean);
  const s = sweeps.findLast(x => x.retestDrin) ?? null, extrem = s?.extrem ?? null;
  // ponytail: geprüft auf geschlossenen M5-Kerzen; die angefangene M5-Kerze am Entry deckt der Engulfing-Finder ab (Bruch der fernen OB-Kante).
  const haelt = !!extrem && !kerzen.some(c => c.time > extrem.zeit && jenseits(d < 0 ? c.high : c.low, extrem.preis));
  const bos = extrem && m5i.richtung === r ? m5i.bosListe.find(b => b.zeit > extrem.zeit) ?? null : null;
  const bosVorDob = !!bos && bos.knownAt <= pair.recognizedAt;
  const ersterNeuer = !!bos && !entryOb.istOb2 && entryOb.startTime > bos.zeit && !obStarts.some(t => t > bos.zeit && t < entryOb.startTime);
  // M5 Protected der Gegenseite jenseits des Entrys: nur Mess-Target.
  const prot = m5.protected.filter(p => !p.ursprung && !p.choch && p.typ === (d > 0 ? 'high' : 'low') && (p.preis - entryPrice) * d > 0)
    .reduce((a, p) => (!a || Math.abs(p.preis - entryPrice) < Math.abs(a.preis - entryPrice) ? p : a), null);
  const ok = { sweep: sweeps.length > 0 && m5.trend === r, ob1Retest: !!s, extremHaelt: haelt, m5Bos: !!bos, entryOb: bosVorDob ? !!entryOb.istOb2 : ersterNeuer,
    m5Swing: m5.trend === r, m5Intern: m5i.richtung === r, h1Swing: h1.trend === r, h1Intern: h1i.richtung === r };
  return { ok, treffer: TRADE_SETUP_3_LQ_BEDINGUNGEN.every(k => ok[k]), ls: s?.ls ?? null, extrem, bos: bos && { zeit: bos.zeit, knownAt: bos.knownAt, nr: bos.nr, level: bos.level },
    bosVorDob, m5Trend: m5.trend, m5Intern: m5i.richtung, h1Trend: h1.trend, h1Intern: h1i.richtung, m5Protected: prot?.preis ?? null };
}
