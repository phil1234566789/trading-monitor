// DOB als Ereignis der fortgeschriebenen M5-Analyse (kettenVerlauf mit M1). Erkannt wird an jedem M5-Schluss auf dem Live-Fenster, weil
// eine gröbere Erkennung (je Session) Paare zu früh zeigt oder verliert; Lauf, Chart und Watcher lesen so dasselbe Ereignis.
import { detectDoubleOrderBlocks } from './doubleOrderBlocks.js';
import { untouchedOlderOrderBlocks } from './untouchedOlderOrderBlocks.js';
import { dobLiveWindowInput, dobLiveWindowStart, dobGridInputAt, DOB_LIVE_LOOKBACK_SEC } from './dobLiveWindow.js';

// Route d (M1-Engulfing an OB2) gehört zum Ereignis: Trade-Setup 3.0 entsteht an ihr.
const OPTIONS = Object.freeze({ engulfingRoute: true });
const keyOf = pair => `${pair.id}:${pair.firstRetest.candleTime}`;

// m5/m1: markierte Gesamtreihen (markIgnoredCandles), aufsteigend.
// vorher: DOB-Verlauf derselben Reihen mit weniger Kerzen am Ende (Chart live, neue Kerze; gleicher M1-Start, gleiche Markierung). Übernommen
// wird, was bis zum letzten vollständigen Schluss der alten Kerzen feststand; nur die Schlüsse danach werden gerechnet.
export function dobVerlauf({ instrument, m5, m1, vorher }) {
  const grid = { symbol: instrument, m5Marked: m5, m1Marked: m1 };
  const z = vorher?.zustand(), aeltere = untouchedOlderOrderBlocks({ instrument, m5Candles: m5, bekannt: z?.aeltere });
  // Paare aus dem Vorlauf vor dem Marktschluss gehören zur Vorsession (liveFrom); das Ereignis kennt nur die der laufenden Session.
  // stats/status bleiben die der Erkennung über das ganze Fenster.
  const stand = at => {
    const live = dobLiveWindowInput(dobGridInputAt(grid, at, DOB_LIVE_LOOKBACK_SEC));
    const res = detectDoubleOrderBlocks({ ...live, olderOrderBlocks: aeltere.zu(live.liveFrom), options: OPTIONS });
    return { live, res: { ...res, pairs: res.pairs.filter(p => p.recognizedAt >= live.liveFrom) } };
  };
  let letzter = null;
  // DOB-Stand am M5-Schluss asOf; der Lauf fragt je Schritt mehrfach denselben Stand.
  function dob(asOf) {
    if (letzter?.asOf !== asOf) letzter = { asOf, res: stand(asOf).res };
    return letzter.res;
  }
  // Je DOB (Paar + OB1-Retest) die erste Sichtung und alle Sichtungen [{ at, pair }] in Schlussreihenfolge.
  // Vor der ersten M1 gibt es kein Live-Fenster mit M1: Durchlauf ab dem ersten Schluss danach (gleiches Ergebnis, ohne leere Erkennungen).
  let ereignisse = [], sichtungen = new Map(), fertigBis = -Infinity, beginn = null, i = m5.length;
  function ersterSchluss(von) {
    const n = m1.length ? m5.findIndex(c => c.time + 300 > m1[0].time && c.time + 300 >= von) : -1;
    return n < 0 ? m5.length : n;
  }
  // Rechenbeginn für DOBs ab ab: der Marktschluss davor. Ein Paar gehört zu genau einer Session (liveFrom), ab deren Beginn ist also jede
  // frühere Sichtung bekannt und ein vor ab erkanntes DOB gilt nicht als neu. Ohne Marktschluss reicht das Live-Fenster so weit wie der Vorlauf.
  function beginneBei(ab) {
    const schluss = ab === -Infinity ? ab : dobLiveWindowStart(dobGridInputAt(grid, ab, DOB_LIVE_LOOKBACK_SEC).m1Candles, instrument, ab);
    const von = Number.isFinite(schluss) ? schluss : ab - DOB_LIVE_LOOKBACK_SEC;
    if (beginn != null && von >= beginn) return;
    beginn = von; ereignisse = []; sichtungen = new Map(); fertigBis = -Infinity;
    i = ersterSchluss(von);
  }
  // Vollständig sind die alten Kerzen bis zum Ende der letzten M1/M5; spätere Schlüsse sahen evtl. noch nicht alle M1 (Feed-Verzug).
  const datenBis = Math.min((m1.at(-1)?.time ?? -Infinity) + 60, (m5.at(-1)?.time ?? -Infinity) + 300);
  if (z && z.beginn != null) {
    const bis = Math.min(z.fertigBis, z.datenBis);
    beginn = z.beginn; i = ersterSchluss(beginn);
    ereignisse = z.ereignisse.filter(e => e.erkanntBei <= bis);
    for (const [k, s] of z.sichtungen) { const r = s.filter(x => x.at <= bis); if (r.length) sichtungen.set(k, r); }
    fertigBis = bis;
    while (i < m5.length && m5[i].time + 300 <= bis) i++;
  }
  function weiter(bis, ab) {
    beginneBei(ab);
    for (; i < m5.length && m5[i].time + 300 <= bis; i++) {
      const at = m5[i].time + 300, { live, res } = stand(at);
      fertigBis = at;
      if (!live.m1Candles.length) continue;
      for (const pair of res.pairs) {
        const key = keyOf(pair), s = sichtungen.get(key);
        if (s) { s.push({ at, pair }); continue; }
        sichtungen.set(key, [{ at, pair }]);
        ereignisse.push({ erkanntBei: at, pair });
      }
    }
  }
  // ab: nur DOBs mit erkanntBei >= ab, gerechnet wird erst ab dem Marktschluss davor (Menüpunkt DOBs der M5 Analyse).
  function dobEreignisse(bis, ab = -Infinity) {
    weiter(bis, ab);
    return ereignisse.filter(e => e.erkanntBei <= bis && e.erkanntBei >= ab);
  }
  // Wie dobEreignisse, je DOB aber das Paar der letzten Sichtung bis bis (spätere Entries, Ausgang); der Chart zeichnet daraus.
  function dobStand(bis, ab) {
    return dobEreignisse(bis, ab).map(e => {
      const s = sichtungen.get(keyOf(e.pair));
      let j = s.length - 1;
      while (s[j].at > bis) j--;
      return { erkanntBei: e.erkanntBei, pair: s[j].pair };
    });
  }
  const zustand = () => ({ ereignisse, sichtungen, beginn, fertigBis, datenBis, aeltere: aeltere.bekannt });
  return { dob, dobEreignisse, dobStand, zustand };
}
