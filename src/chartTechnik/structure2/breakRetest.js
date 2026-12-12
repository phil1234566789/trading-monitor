// Break & Retest (trading marktstruktur.md › Break & Retest; orderblöcke.md › Variante: Break & Retest ohne OB-Retest).
// Level = nur Swing-BOS-Level der Struktur 2.0 (strukturBos), kein Intern-BOS, kein bloßes Pivot (Philip: „bei B&R sind nur BOS LEvel erlaubt“;
// alle seine Beispiele sind Swing-BOS). Break = erster Schluss jenseits. Retest = erstes Gegen-Pivot danach, dessen Docht das Level erreicht:
// ein Wendepunkt, keine bloße Berührung (EUR 27.11.: 09:15 berührt direkt nach dem Bruch, Philips Retest ist 13:15). Target = Extrem zwischen
// Break und Retest (GBP 11.12.: Tief 05:00). Gilt bis Schluss zurück durchs Level (nicht gehalten) oder bis das Target erreicht ist; test/breakRetest.test.js.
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
// Status (Philip: „bei B&R reicht eine engulfing“): 'wartet' = Retest ohne Engulfing; 'haelt' = ab der Retest-Kerze eine Engulfing in
// Reaktionsrichtung (hasReactionFromLevel), vor einem Schluss zurück; 'nicht_gehalten' = Schluss zurück durchs Level; 'target' = Target erreicht.
// mitVerworfenen: zusätzlich Fast-Treffer mit status 'verworfen' und grund ('schluss_zurueck' | 'retest_knapp_verfehlt'), als Diagnose an jedem Pivot,
// auch ohne Swing-BOS.
export function breakRetests(candles, { sec, instrument, asOf = Infinity, mitVerworfenen = false }) {
  const cs = candles.filter(c => c.time + sec <= asOf);
  const piv = findFractals(cs, sec).filter(p => p.knownAt <= asOf);
  const gegenAn = { high: new Map(), low: new Map() };
  for (const p of piv) gegenAn[p.typ].set(p.idx, p);
  // Vergleich auf Tick-Rundung, sonst kippt ein Docht genau auf der Toleranz an der Fließkomma-Darstellung.
  const eps = 1e-9, tol = levelToleranz(instrument), knapp = strategyDistance(KNAPP_PIPS * FOREX_PIP, instrument);
  // Swing-BOS der Ebene, as-of der entscheidenden Kerze: das Fenster der Analyse wandert mit, ein alter BOS fiele bei asOf = jetzt heraus.
  const tf = Object.keys(BAR_SEC).find(k => BAR_SEC[k] === sec), keyTf = BAR_KEY[tf];
  const chain = cs.length ? analyzeChain({ instrument, [keyTf]: cs }, { chain: [tf] }) : null;
  const swingBos = (p, t) => strukturBos(chain, { tf, asOf: t }).some(x => x.zeit === p.zeit && x.typ === p.typ);
  const out = [];
  for (const p of piv) {
    const d = p.typ === 'low' ? -1 : 1, L = p.preis, jenseits = x => (x - L) * d > eps;
    let b = p.idx + 1;
    while (b < cs.length && !jenseits(cs[b].close)) b++;
    if (b >= cs.length) continue;
    const level = { typ: p.typ, zeit: p.zeit, preis: L }, brk = { zeit: cs[b].time, close: cs[b].close };
    const basis = { richtung: d < 0 ? 'short' : 'long', level, break: brk };
    const gegen = gegenAn[d < 0 ? 'high' : 'low'];
    let ext = null, r = -1;
    for (let j = b; j < cs.length; j++) {
      const c = cs[j];
      if (j > b && !jenseits(c.close)) {
        if (mitVerworfenen) out.push({ ...basis, status: 'verworfen', grund: 'schluss_zurueck', ende: c.time });
        break;
      }
      const q = j > b && gegen.get(j);
      if (q) {
        const fehlt = (L - q.preis) * -d; // > 0: Docht bleibt diesseits des Levels
        if (fehlt <= tol + eps) { r = j; break; }
        if (mitVerworfenen && fehlt <= tol + knapp + eps) out.push({ ...basis, status: 'verworfen', grund: 'retest_knapp_verfehlt',
          kandidat: { zeit: q.zeit, preis: q.preis, knownAt: q.knownAt }, fehltPreis: fehlt });
      }
      const x = d < 0 ? c.low : c.high;
      if (!ext || (x - ext.preis) * d > 0) ext = { zeit: c.time, preis: x };
    }
    if (r < 0) continue;
    const q = gegen.get(r), target = ext;
    if (!swingBos(p, q.knownAt)) continue;
    let status = null, ende = null;
    for (let k = r + 1; k < cs.length; k++) {
      const c = cs[k];
      if (((d < 0 ? c.low : c.high) - target.preis) * d >= -eps) { status = 'target'; ende = c.time; break; }
      if (!jenseits(c.close)) { status = 'nicht_gehalten'; ende = c.time; break; }
    }
    // Ab der Retest-Kerze (mit der Kerze davor als Vergleich); hasReactionFromLevel bricht selbst beim Schluss zurück ab.
    const rx = hasReactionFromLevel(level, cs.slice(r - 1), d < 0 ? 'bear' : 'bull', { instrument });
    const engulfing = rx && (ende == null || rx.zeit <= ende) ? { zeit: rx.zeit } : null;
    out.push({ ...basis, retest: { zeit: q.zeit, preis: q.preis, knownAt: q.knownAt }, target, engulfing, status: status ?? (engulfing ? 'haelt' : 'wartet'), ende });
  }
  return out;
}

// Linie vom Level-Pivot (dessen Hoch/Tief) bis zur Kerze, die den Fall entscheidet: Retest, sonst knapp verfehlter Kandidat bzw.
// Schluss zurück (verworfen). Philip: „bei B&R bitte ne Linie vom Level.low /high bis zum retest ziehen“. Lib-Doku und Indikator.
export const breakRetestLinie = (b) => ({ preis: b.level.preis, von: b.level.zeit, bis: b.retest?.zeit ?? b.kandidat?.zeit ?? b.ende });
