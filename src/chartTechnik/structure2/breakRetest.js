// Break & Retest (trading marktstruktur.md › Break & Retest; orderblöcke.md › Variante: Break & Retest ohne OB-Retest). Kein Entry-Signal.
// Level = nur Swing-BOS-Level der Struktur 2.0 (strukturBos), kein Intern-BOS, kein bloßes Pivot (Philip: „bei B&R sind nur BOS LEvel erlaubt“).
// Break = erster Schluss jenseits. Retest = erste Berührung des Levels nach dem Target-Extrem (Philip: „erste Berührung nach dem Target-Extrem“,
// „ansonsten würde mir die levelberührung reichen“), ohne Pivot-Bedingung. Kausal je Kerzenschluss: neues Extrem vor einer Engulfing verwirft die
// Berührung, Target und Retest wandern zur nächsten Berührung. test/breakRetest.test.js.
import { findFractals, BAR_SEC, BAR_KEY } from './pivots.js';
import { analyzeChain } from './chain.js';
import { strukturBos } from './h4Analyse.js';
import { strategyDistance, obMinimum } from '../../instrumentConfig.js';
import { levelToleranz, hasReactionFromLevel, levelGebrochen } from '../levelReaction.js';
import { fvgRelevant, minFvgAnKerze, orderBlockState } from '../orderBlockDetection.js';

// Retest-Toleranz: levelToleranz (levelReaction.js). Nur für die Galerie (mitVerworfenen): bis so weit jenseits davon = knapp verfehlt.
const KNAPP_PIPS = 1.5;
const FOREX_PIP = 0.0001;
// Retest zu tief = kein B&R (Philip: „zu tief heißt erledigt. ist einfach kein B&R“): Docht der Retest-Kerze höchstens so weit durchs Level,
// in Forex-Pip je Ebene, Gold über strategyDistance. VORLÄUFIG, Philip entscheidet die Werte am Bild („in echt sind das vll maximal 3,4 pips“);
// 1H und M5 gemessen, 4H und M15 ungemessene Platzhalter.
export const RETEST_MAX_TIEFE_PIPS = { '4H': 8, '1H': 4, M15: 3, M5: 2.2 };
const OB_LABEL = { '4H': '4H', '1H': '1H', M15: '15M', M5: '5m' };

// candles: geschlossene Kerzen einer Ebene, aufsteigend; sec: Kerzenlänge. Ergebnis je gebrochenem Level mit Retest:
// { richtung: 'short'|'long', level: {typ, zeit, preis}, break: {zeit, close}, retest: {zeit, preis, knownAt}, target: {zeit, preis},
//   engulfing: {zeit} | null, status, ende: Zeit der Kerze, die den Status entschied (null solange offen) }.
// Status: 'wartet' = Berührung ohne Engulfing, noch nicht fix; 'haelt' = Engulfing ab der Retest-Kerze (hasReactionFromLevel, „bei B&R reicht eine
// engulfing“); 'nicht_gehalten' = vor oder nach der Engulfing sticht ein Docht weiter als RETEST_MAX_TIEFE_PIPS durchs Level, ein Schluss durchs
// Level allein beendet nichts; 'target' = nach „hält“ das Target erreicht, danach ändert sich nichts mehr. Bis zur Engulfing wandert der B&R mit
// jedem neuen Extrem.
// Ein Level ist für B&R erledigt (kein B&R, kein neuer Break-Kandidat; Philip: „nein man“ auf die Frage nach einem zweiten Break):
// 'fehlausbruch' = Schluss zurück durchs Level, bevor der Kurs nach dem Break weg war; 'retest_zu_tief' = Docht der Retest-Kerze weiter als
// RETEST_MAX_TIEFE_PIPS durchs Level; 'kein_fvg' = Break nicht impulsiv, siehe impulsiv() unten.
// mitVerworfenen: Levels ohne Retest, deren knappster Docht seit dem Break bis KNAPP_PIPS jenseits der Toleranz blieb, als
// status 'verworfen', grund 'retest_knapp_verfehlt' (Galerie-Diagnose, auch ohne Swing-BOS); erledigte Swing-BOS-Levels mit ihrem grund.
export function breakRetests(candles, { sec, instrument, asOf = Infinity, mitVerworfenen = false }) {
  const cs = candles.filter(c => c.time + sec <= asOf);
  const piv = findFractals(cs, sec).filter(p => p.knownAt <= asOf);
  // Vergleich auf Tick-Rundung, sonst kippt ein Docht genau auf der Toleranz an der Fließkomma-Darstellung.
  const eps = 1e-9, tol = levelToleranz(instrument), knapp = strategyDistance(KNAPP_PIPS * FOREX_PIP, instrument);
  // Swing-BOS der Ebene, as-of der entscheidenden Kerze: das Fenster der Analyse wandert mit, ein alter BOS fiele bei asOf = jetzt heraus.
  const tf = Object.keys(BAR_SEC).find(k => BAR_SEC[k] === sec), keyTf = BAR_KEY[tf];
  const chain = cs.length ? analyzeChain({ instrument, [keyTf]: cs }, { chain: [tf] }) : null;
  const swingBos = (p, t) => strukturBos(chain, { tf, asOf: t }).some(x => x.zeit === p.zeit && x.typ === p.typ);
  const maxTiefe = strategyDistance(RETEST_MAX_TIEFE_PIPS[tf] * FOREX_PIP, instrument);
  const minFvg = minFvgAnKerze(orderBlockState(OB_LABEL[tf], false, obMinimum(instrument, OB_LABEL[tf])).minGapAbs, cs);
  // Impulsiver Break (Philip: „muss der break schon impulsiv durch das level gehen. also minimum müsste eine FVG noch nach dem Level
  // entstehen“): eine relevante FVG in Break-Richtung (fvgRelevant, Mindestgröße wie die OB-Erkennung), Break-Kerze frühestens als c2,
  // c3 spätestens die Target-Kerze; ihre ferne Kante (c3) liegt jenseits des Levels, das Level darf in der Lücke liegen (GBP 1H 10.12. 15:00).
  const impulsiv = (b, bis, d, L) => {
    for (let i = b + 1; i <= bis; i++) if (fvgRelevant(cs[i - 2], cs[i], d, minFvg(i - 1, d)) && ((d > 0 ? cs[i].low : cs[i].high) - L) * d > eps) return true;
    return false;
  };
  const out = [];
  for (const p of piv) {
    const d = p.typ === 'low' ? -1 : 1, L = p.preis, jenseits = x => (x - L) * d > eps;
    const extremVon = c => (d < 0 ? c.low : c.high), docht = c => (d < 0 ? c.high : c.low);
    let b = p.idx + 1;
    while (b < cs.length && !jenseits(cs[b].close)) b++;
    if (b >= cs.length) continue;
    const level = { typ: p.typ, zeit: p.zeit, preis: L }, basis = { richtung: d < 0 ? 'short' : 'long', level, break: { zeit: cs[b].time, close: cs[b].close } };
    const dir = d < 0 ? 'bear' : 'bull';
    let ext = { zeit: cs[b].time, preis: extremVon(cs[b]) }, extIdx = b, r = -1, rx = null, haltLevel = null, engulfing = null, status = null, ende = null, naechster = null, weg = false, erledigt = null;
    for (let j = b + 1; j < cs.length && !ende; j++) {
      const c = cs[j], neuesExtrem = (extremVon(c) - ext.preis) * d > eps, fehlt = (L - docht(c)) * -d; // fehlt > 0: Docht bleibt diesseits
      // Nicht gehalten, vor wie nach der Engulfing: ein Docht sticht tiefer durchs Level als die Tiefen-Schwelle (Philip zum Ende nach „hält“:
      // „wir haben doch ne Toleranz für die Einstichtiefe. Sobald diese halt gebrochen wird“). Nach dem Target ist die Schleife schon beendet.
      if (r >= 0 && -fehlt > maxTiefe + eps) { status = 'nicht_gehalten'; ende = c.time; continue; }
      // Überbietet eine Kerze vor der Engulfing das Extrem der Retest-Kerze innerhalb der Schwelle, wandert nur die Grenze der Engulfing-Suche
      // auf ihr Extrem; der Retest bleibt die erste Berührung (GBP 1H 13.11.: Retest 14:00, 15:00 0,6 Pip höher, Engulfing 16:00 = gehalten).
      if (r >= 0 && !engulfing && levelGebrochen(haltLevel, c, dir)) {
        haltLevel = { preis: L, grenze: docht(c) };
        rx = hasReactionFromLevel(haltLevel, cs.slice(r - 1), dir, { instrument });
      }
      if (r < 0) {
        if (neuesExtrem) { ext = { zeit: c.time, preis: extremVon(c) }; extIdx = j; }
        // Fehlausbruch: Schluss zurück, bevor der Kurs weg war (GBP M5 07.12. 09:35, 01.12. 15:00).
        if (!weg && !jenseits(c.close)) { erledigt = { grund: 'fehlausbruch', ende: c.time }; break; }
        // Retest erst, wenn der Kurs nach dem Break weg war (eine Kerze ohne Berührung): EUR 27.11. 09:15 berührt direkt nach dem Bruch und
        // gehört noch zum Break, Philips Retest ist 13:15. Eine Kerze mit neuem Extrem setzt den Break fort, auch wenn sie das Level berührt.
        if (neuesExtrem || fehlt > tol + eps || !weg) {
          if (fehlt > tol + eps) weg = true;
          if (!neuesExtrem && fehlt > tol + eps && fehlt <= tol + knapp + eps && (!naechster || fehlt < naechster.fehltPreis))
            naechster = { kandidat: { zeit: c.time, preis: docht(c) }, fehltPreis: fehlt };
          continue;
        }
        if (-fehlt > maxTiefe + eps) { erledigt = { grund: 'retest_zu_tief', ende: c.time, kandidat: { zeit: c.time, preis: docht(c) } }; break; }
        if (!impulsiv(b, extIdx, d, L)) { erledigt = { grund: 'kein_fvg', ende: c.time }; break; }
        r = j;
        haltLevel = { preis: L, grenze: docht(cs[r]) };
        rx = hasReactionFromLevel(haltLevel, cs.slice(r - 1), dir, { instrument });
      }
      if (!engulfing) {
        // Engulfing geht vor: auch wenn die Engulfing-Kerze selbst das Target erreicht (GBP 1H 13.11. 16:00), hält das Level erst.
        if (rx?.zeit === c.time) engulfing = { zeit: c.time };
        else { if (neuesExtrem) { ext = { zeit: c.time, preis: extremVon(c) }; r = -1; } continue; }
      }
      if ((extremVon(c) - ext.preis) * d >= -eps) { status = 'target'; ende = c.time; }
    }
    if (erledigt) {
      if (mitVerworfenen && swingBos(p, erledigt.ende + sec)) out.push({ ...basis, status: 'verworfen', ...erledigt });
      continue;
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
