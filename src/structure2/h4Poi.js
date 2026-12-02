// H4 Analyse: POI-Zonen beider Seiten, Retest und Kraft im Verlauf des laufenden 4H-Trends (Brain-Task „H4 Analyse: POI-Kraftquellen
// zeichnen …“). Kerze für Kerze mit Stand an deren Schluss, deshalb ohne Vorgriff. Uptrend, Downtrend gespiegelt: POI der Gegenseite =
// bärischer OB über dem Kurs, POI der Trend-Seite = bullischer OB darunter, dessen hintere Kante mindestens 0,382 des Trends erreicht
// (wer die Korrektur kauft, kauft günstig; flachere werden übersprungen). Ein Retest ist Kraft in Richtung des OB: Gegenseite
// gegen den Trend, Trend-Seite mit dem Trend. Zwei Kräfte in derselben Kerze ergeben keine.
// Berührt ihn der Kurs, ist er „gold“ und bleibt POI, bis sein Target erreicht ist (dann der nächste dahinter, sonst bleibt er stehen)
// oder er bricht. Ein näherer neuer OB ersetzt ihn.
import { candleInvalidatesOrderBlock, candleTouchesOrderBlock } from '../orderBlockDetection.js';
import { zoneZu } from './zoneEdge.js';
import { LQ_TARGET_MIN_FIB, fibVon, h4Targets, zoneHinten, zoneVorne } from './h4Targets.js';

// Nur für den POI-Retest (Philip, GBP 30.01. 11:00: 0,3 Pips vor der Kante zählt als angetestet); jede andere Berührung bleibt exakt.
export const POI_RETEST_TOLERANZ_PIPS = 1;

// kontext(t, kerze): { trend, range, protectedLevel, lqLevel, korrekturTief, protectedErreicht } mit Stand t; candles: geschlossene 4H-Kerzen.
// ls: gültige 4H-LS { typ, preis, sweepZeit }; zonen: 4H-OBs; pip: Pip-Größe. Ergebnis null, wenn es keinen Trend gibt; poi/gold/retestZeit =
// Gegenseite, trendPoi dasselbe für die Trend-Seite.
export function poiStand({ candles, sec, zonen, ls, pip, trendAt, kontext }) {
  const letzte = candles.length - 1;
  const trend = letzte < 0 ? null : trendAt(candles[letzte].time + sec);
  if (!trend) return null;
  let start = letzte;
  while (start > 0 && trendAt(candles[start - 1].time + sec) === trend) start--;

  const d = trend === 'up' ? 1 : -1, mit = d > 0 ? 'long' : 'short', wider = d > 0 ? 'short' : 'long';
  const tol = POI_RETEST_TOLERANZ_PIPS * pip;
  // Erste Berührung bzw. erster Bruch je Zone; ab dann ist sie nicht mehr frei.
  const z = zonen.filter(x => x.knownAt > candles[0].time)
    .map(zone => ({ zone, weg: candles.find(c => c.time >= zone.knownAt
      && (candleTouchesOrderBlock(c, zoneZu(zone, c.time)) || candleInvalidatesOrderBlock(c, zoneZu(zone, c.time))))?.time ?? Infinity }));
  const berührt = (c, roh) => {
    const zone = zoneZu(roh, c.time);
    return candleTouchesOrderBlock(c, { top: zone.top + tol, bottom: zone.bottom - tol });
  };

  const neu = zone => ({ poi: zone, gold: false, retestZeit: null, vorher: false });
  // Ein Schritt einer Seite. dir = Richtung ihrer OBs (-1 über dem Kurs), zielErreicht = das Target, zu dem der POI führt, ist erreicht.
  const schritt = (s, dir, k, frei, zielErreicht) => {
    let { poi, gold, retestZeit, vorher } = s, retest = false, bruch = false;
    const goldVorher = gold, abstand = (a, b) => (zoneVorne(a) - b) * -dir;
    const setze = zone => { ({ poi, gold, retestZeit, vorher } = neu(zone)); };
    if (poi && candleInvalidatesOrderBlock(k, zoneZu(poi, k.time))) {
      setze(null);
      bruch = true;
    } else if (poi) {
      const b = berührt(k, poi);
      if (b && !vorher) { retest = true; gold = true; retestZeit = k.time; }
      vorher = b;
    }
    const seite = frei.filter(x => x.dir === dir && abstand(x, k.close) > 0).sort((a, b) => abstand(a, zoneVorne(b)));
    if (poi && goldVorher && zielErreicht) {
      const dahinter = seite.find(x => abstand(x, zoneVorne(poi)) > 0);
      if (dahinter) setze(dahinter);
    }
    if (seite.length && (!poi || abstand(seite[0], zoneVorne(poi)) < 0)) setze(seite[0]);
    return { poi, gold, retestZeit, vorher, retest, bruch };
  };
  let gegen = neu(null), eigen = neu(null), kraft = null, ausRetest = false, ziele = [];
  for (let i = start; i <= letzte; i++) {
    const k = candles[i], t = k.time + sec;
    const ziel = seite => ziele.find(x => x.art === 'target' && x.seite === seite)?.preis;
    const getroffen = (preis, hoch) => preis != null && (hoch ? k.high >= preis : k.low <= preis);
    const widerErreicht = getroffen(ziel(wider), d < 0), mitErreicht = getroffen(ziel(mit), d > 0);
    if ((widerErreicht && kraft === wider) || (mitErreicht && kraft === mit)) kraft = null;

    const frei = z.filter(x => x.zone.knownAt <= t && x.weg > k.time).map(x => x.zone);
    gegen = schritt(gegen, -d, k, frei, widerErreicht);
    const x = kontext(t, k);
    const tief = zone => !!x.range?.ende && fibVon(x.range, zoneHinten(zoneZu(zone, k.time))) >= LQ_TARGET_MIN_FIB;
    eigen = schritt(eigen, d, k, frei.filter(tief), mitErreicht);
    if ((gegen.bruch && kraft === wider) || (eigen.bruch && kraft === mit && ausRetest)) kraft = null;

    const sweep = x.range?.ende && ls.some(l => l.sweepZeit === k.time && l.typ === (d > 0 ? 'low' : 'high') && fibVon(x.sweepRange ?? x.range, l.preis) >= LQ_TARGET_MIN_FIB);
    const neueKraft = [sweep && mit, eigen.retest && mit, gegen.retest && wider].filter(Boolean);
    if (neueKraft.length) {
      kraft = neueKraft.length === 1 ? neueKraft[0] : null;
      ausRetest = !sweep;
    }

    ziele = h4Targets({ ...x, trend, kurs: k.close, zonen: frei.map(x => zoneZu(x, k.time)), poi: gegen.poi && zoneZu(gegen.poi, k.time) });
  }
  const aus = ({ poi, gold, retestZeit }) => ({ poi, gold, retestZeit });
  return { ...aus(gegen), kraft, trendPoi: aus(eigen) };
}
