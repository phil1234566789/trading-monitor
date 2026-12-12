// Break & Retest (trading marktstruktur.md › Break & Retest; orderblöcke.md › Variante: Break & Retest ohne OB-Retest). Kein Entry-Signal.
// Level = nur Swing-BOS-Level der Struktur 2.0 (strukturBos), kein Intern-BOS, kein bloßes Pivot (Philip: „bei B&R sind nur BOS LEvel erlaubt“).
// Break = erster Schluss jenseits. Retest = erste Berührung des Levels nach dem Target-Extrem (Philip: „erste Berührung nach dem Target-Extrem“,
// „ansonsten würde mir die levelberührung reichen“), ohne Pivot-Bedingung. Kausal je Kerzenschluss: neues Extrem vor einer Engulfing verwirft die
// Berührung, Target und Retest wandern zur nächsten Berührung. test/breakRetest.test.js.
import { findFractals, BAR_SEC, BAR_KEY } from './pivots.js';
import { analyzeChain } from './chain.js';
import { strukturBos } from './h4Analyse.js';
import { strategyDistance } from '../../instrumentConfig.js';
import { levelToleranz, hasReactionFromLevel } from '../levelReaction.js';

// Retest-Toleranz: levelToleranz (levelReaction.js). Nur für die Galerie (mitVerworfenen): bis so weit jenseits davon = knapp verfehlt.
const KNAPP_PIPS = 1.5;
const FOREX_PIP = 0.0001;

// candles: geschlossene Kerzen einer Ebene, aufsteigend; sec: Kerzenlänge. Ergebnis je gebrochenem Level mit Retest:
// { richtung: 'short'|'long', level: {typ, zeit, preis}, break: {zeit, close}, retest: {zeit, preis, knownAt}, target: {zeit, preis},
//   engulfing: {zeit} | null, status, ende: Zeit der Kerze, die den Status entschied (null solange offen) }.
// Status: 'wartet' = Berührung ohne Engulfing, noch nicht fix; 'haelt' = Engulfing ab der Retest-Kerze (hasReactionFromLevel, „bei B&R reicht eine
// engulfing“); 'nicht_gehalten' = Schluss zurück durchs Level; 'target' = nach „hält“ das Target erreicht. Fix ist ein B&R mit „hält“ oder
// „nicht gehalten“; bis dahin wandert er mit jedem neuen Extrem.
// mitVerworfenen: Levels ohne Retest, deren knappster Docht seit dem Break bis KNAPP_PIPS jenseits der Toleranz blieb, als
// status 'verworfen', grund 'retest_knapp_verfehlt' (Galerie-Diagnose, auch ohne Swing-BOS).
export function breakRetests(candles, { sec, instrument, asOf = Infinity, mitVerworfenen = false }) {
  const cs = candles.filter(c => c.time + sec <= asOf);
  const piv = findFractals(cs, sec).filter(p => p.knownAt <= asOf);
  // Vergleich auf Tick-Rundung, sonst kippt ein Docht genau auf der Toleranz an der Fließkomma-Darstellung.
  const eps = 1e-9, tol = levelToleranz(instrument), knapp = strategyDistance(KNAPP_PIPS * FOREX_PIP, instrument);
  // Swing-BOS der Ebene, as-of der entscheidenden Kerze: das Fenster der Analyse wandert mit, ein alter BOS fiele bei asOf = jetzt heraus.
  const tf = Object.keys(BAR_SEC).find(k => BAR_SEC[k] === sec), keyTf = BAR_KEY[tf];
  const chain = cs.length ? analyzeChain({ instrument, [keyTf]: cs }, { chain: [tf] }) : null;
  const swingBos = (p, t) => strukturBos(chain, { tf, asOf: t }).some(x => x.zeit === p.zeit && x.typ === p.typ);
  const out = [];
  for (const p of piv) {
    const d = p.typ === 'low' ? -1 : 1, L = p.preis, jenseits = x => (x - L) * d > eps;
    const extremVon = c => (d < 0 ? c.low : c.high), docht = c => (d < 0 ? c.high : c.low);
    let b = p.idx + 1;
    while (b < cs.length && !jenseits(cs[b].close)) b++;
    if (b >= cs.length) continue;
    const level = { typ: p.typ, zeit: p.zeit, preis: L }, basis = { richtung: d < 0 ? 'short' : 'long', level, break: { zeit: cs[b].time, close: cs[b].close } };
    let ext = { zeit: cs[b].time, preis: extremVon(cs[b]) }, r = -1, rx = null, engulfing = null, status = null, ende = null, naechster = null, weg = false;
    for (let j = b + 1; j < cs.length && !ende; j++) {
      const c = cs[j], neuesExtrem = (extremVon(c) - ext.preis) * d > eps, fehlt = (L - docht(c)) * -d; // fehlt > 0: Docht bleibt diesseits
      if (r < 0) {
        if (neuesExtrem) ext = { zeit: c.time, preis: extremVon(c) };
        // Retest erst, wenn der Kurs nach dem Break weg war (eine Kerze ohne Berührung): EUR 27.11. 09:15 berührt direkt nach dem Bruch und
        // gehört noch zum Break, Philips Retest ist 13:15. Eine Kerze mit neuem Extrem setzt den Break fort, auch wenn sie das Level berührt.
        if (neuesExtrem || fehlt > tol + eps || !weg) {
          if (fehlt > tol + eps) weg = true;
          if (!neuesExtrem && fehlt > tol + eps && fehlt <= tol + knapp + eps && (!naechster || fehlt < naechster.fehltPreis))
            naechster = { kandidat: { zeit: c.time, preis: docht(c) }, fehltPreis: fehlt };
          continue;
        }
        r = j;
        rx = hasReactionFromLevel(level, cs.slice(r - 1), d < 0 ? 'bear' : 'bull', { instrument });
      }
      if (!engulfing) {
        if (!jenseits(c.close)) { status = 'nicht_gehalten'; ende = c.time; continue; }
        // Engulfing geht vor: auch wenn die Engulfing-Kerze selbst das Target erreicht (GBP 1H 13.11. 16:00), hält das Level erst.
        if (rx?.zeit === c.time) engulfing = { zeit: c.time };
        else { if (neuesExtrem) { ext = { zeit: c.time, preis: extremVon(c) }; r = -1; } continue; }
      }
      if ((extremVon(c) - ext.preis) * d >= -eps) { status = 'target'; ende = c.time; }
      else if (!jenseits(c.close)) { status = 'nicht_gehalten'; ende = c.time; }
    }
    if (r < 0) {
      if (mitVerworfenen && naechster) out.push({ ...basis, status: 'verworfen', grund: 'retest_knapp_verfehlt', ...naechster });
      continue;
    }
    const retest = { zeit: cs[r].time, preis: docht(cs[r]), knownAt: cs[r].time + sec };
    if (!swingBos(p, retest.knownAt)) continue;
    out.push({ ...basis, retest, target: ext, engulfing, status: status ?? (engulfing ? 'haelt' : 'wartet'), ende });
  }
  return out;
}

// Linie vom Level-Pivot (dessen Hoch/Tief) bis zur Kerze, die den Fall entscheidet: Retest, sonst knapp verfehlter Kandidat bzw.
// Schluss zurück (verworfen). Philip: „bei B&R bitte ne Linie vom Level.low /high bis zum retest ziehen“. Lib-Doku und Indikator.
export const breakRetestLinie = (b) => ({ preis: b.level.preis, von: b.level.zeit, bis: b.retest?.zeit ?? b.kandidat?.zeit ?? b.ende });
