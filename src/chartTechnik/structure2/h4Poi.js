// H4 Analyse: POI-Zonen beider Seiten, Retest und Kraft im Verlauf des laufenden 4H-Trends (Brain-Task „H4 Analyse: POI-Kraftquellen
// zeichnen …“). Kerze für Kerze mit Stand an deren Schluss, deshalb ohne Vorgriff. Uptrend, Downtrend gespiegelt: POI der Gegenseite =
// bärischer OB über dem Kurs, POI der Trend-Seite = bullischer OB darunter, dessen hintere Kante mindestens 0,382 des Trends erreicht
// (wer die Korrektur kauft, kauft günstig; flachere werden übersprungen). Ab der Sweep-Kerze eines LS in Trendrichtung zählt jeder OB ohne Fib:
// neue Verteidigung, keine Käufer am Fib, solange der LS lebt; der alte POI bleibt, bis ein näherer kommt (trading 03-htf-bias.md, Fib-Schwelle 0,382). Ein Retest ist Kraft in Richtung
// des OB: Gegenseite gegen den Trend, Trend-Seite mit dem Trend; ein LS in Trendrichtung ist Kraft mit dem Trend, ohne Fib-Schwelle
// (trade-from-poi.md: LS = Kraftquelle). Entgegengesetzte Kräfte in derselben Kerze ergeben keine.
// Berührt ihn der Kurs, ist er „gold“ und bleibt POI, bis sein Target erreicht ist (dann der nächste dahinter, sonst bleibt er stehen)
// oder er bricht. Ein näherer neuer OB ersetzt ihn.
import { candleInvalidatesOrderBlock, candleTouchesOrderBlock } from '../orderBlockDetection.js';
import { zoneZu, wegBis } from './zoneEdge.js';
import { LQ_TARGET_MIN_FIB, fibVon, h4Targets, zoneHinten, zoneVorne } from './h4Targets.js';

// Nur für den POI-Retest auf 4H/1H (Philip, GBP 30.01. 11:00: 0,3 Pips vor der Kante zählt als angetestet); jede andere Berührung bleibt
// exakt. M5 übergibt 0: dort machte 1 Pip eine Kerze 0,9 Pips unter der Box zum Retest (EUR 02.11. 15:05, test/m5PoiRetestExakt.test.js).
export const POI_RETEST_TOLERANZ_PIPS = 1;

// kontext(t): { trend, range, protectedLevel, lqLevel, korrekturTief, protectedErreicht } mit Stand t; candles: geschlossene 4H-Kerzen.
// ls: gültige 4H-LS { typ, preis, sweepZeit }; zonen: 4H-OBs; pip: Pip-Größe. Ergebnis null, wenn es keinen Trend gibt; poi/gold/retestZeit =
// Gegenseite, trendPoi dasselbe für die Trend-Seite. retestZonen: OBs, deren Retest-Lebenslauf mitläuft (retests = die lebenden, je OB für
// sich): er beginnt mit der ersten Berührung nach Entstehung und endet mit dem Bruch oder sobald das Target erreicht ist, das beim Retest in
// Richtung des OB galt (gab es keins, das nächste). Danach ist der OB verbraucht. gegenGesperrt(k, d): true = der Retest des Gegen-POI gibt
// an Kerze k keine Kraft gegen den Trend, solange ein LS in Trendrichtung lebt (M5 top-down, siehe h4Analyse.js). zaehlen (M5): statt der
// letzten Kraft zählt jede Seite ihre LS (trading 03-htf-bias.md); mehr gewinnt, gleich viele = keine Kraft. OB-Retests zählen dort nicht.
// kerzenSerie: die ganze Kerzenserie, deren Anfang candles ist (gleiches Objekt über alle Stände), damit wegBis je Zone weiterliest.
export function poiStand({ candles, sec, zonen, ls, pip, trendAt, kontext, retestZonen = [], toleranzPips = POI_RETEST_TOLERANZ_PIPS, gegenGesperrt = () => false, zaehlen = false, kerzenSerie = candles }) {
  const letzte = candles.length - 1;
  const trend = letzte < 0 ? null : trendAt(candles[letzte].time + sec);
  if (!trend) return null;
  const trendZu = candles.map(c => trendAt(c.time + sec));
  const segmentAnfang = i => { while (i > 0 && trendZu[i - 1] === trendZu[i]) i--; return i; };
  let start = segmentAnfang(letzte);
  // Das Target beim Retest kann aus einem früheren Trend stammen: ab dem Trend, in dem der erste Retest-OB entstand.
  const erste = retestZonen.length ? candles.findIndex(c => c.time >= Math.min(...retestZonen.map(x => x.knownAt))) : -1;
  if (erste >= 0 && erste < start) start = segmentAnfang(erste);

  const tol = toleranzPips * pip;
  // Erste Berührung bzw. erster Bruch je Zone; ab dann ist sie nicht mehr frei.
  const z = zonen.filter(x => x.knownAt > candles[0].time)
    .map(zone => ({ zone, weg: wegBis(kerzenSerie, zone, candles[letzte].time) }));
  // Eine Kerze im Leben eines OB (POI und Retest): Bruch, Berührung und ob mit ihr eine neue Berührungsfolge beginnt.
  const obKerze = (roh, vorher, c, toleranz) => {
    const zone = zoneZu(roh, c.time), bruch = candleInvalidatesOrderBlock(c, zone);
    const beruehrt = !bruch && candleTouchesOrderBlock(c, { top: zone.top + toleranz, bottom: zone.bottom - toleranz });
    return { bruch, beruehrt, neu: beruehrt && !vorher };
  };

  const neu = zone => ({ poi: zone, gold: false, retestZeit: null, vorher: false });
  // Ein Schritt einer Seite. dir = Richtung ihrer OBs (-1 über dem Kurs), zielErreicht = das Target, zu dem der POI führt, ist erreicht.
  const schritt = (s, dir, k, frei, zielErreicht) => {
    let { poi, gold, retestZeit, vorher } = s, retest = false, bruch = false;
    const goldVorher = gold, abstand = (a, b) => (zoneVorne(a) - b) * -dir;
    const setze = zone => { ({ poi, gold, retestZeit, vorher } = neu(zone)); };
    if (poi) {
      const b = obKerze(poi, vorher, k, tol);
      if (b.bruch) { setze(null); bruch = true; }
      else {
        if (b.neu) { retest = true; gold = true; retestZeit = k.time; }
        vorher = b.beruehrt;
      }
    }
    const seite = frei.filter(x => x.dir === dir && abstand(x, k.close) > 0).sort((a, b) => abstand(a, zoneVorne(b)));
    if (poi && goldVorher && zielErreicht) {
      const dahinter = seite.find(x => abstand(x, zoneVorne(poi)) > 0);
      if (dahinter) setze(dahinter);
    }
    if (seite.length && (!poi || abstand(seite[0], zoneVorne(poi)) < 0)) setze(seite[0]);
    return { poi, gold, retestZeit, vorher, retest, bruch };
  };
  // Retest-Lebenslauf je OB: leben = erste Berührung bis Ende; ende = verbraucht oder gebrochen.
  const laeufe = retestZonen.map(zone => ({ zone, retestZeit: null, ziel: null, ende: false }));
  let gegen, eigen, kraft, ausRetest, ziele, d, mit, wider, lsZeit, lsPreis, lsZiel, arg;
  for (let i = start; i <= letzte; i++) {
    const k = candles[i], t = k.time + sec;
    const ziel = seite => ziele.find(x => x.art === 'target' && x.seite === seite)?.preis;
    const getroffen = (preis, hoch) => preis != null && (hoch ? k.high >= preis : k.low <= preis);
    if (i === start || trendZu[i] !== trendZu[i - 1]) {
      gegen = neu(null); eigen = neu(null); kraft = null; ausRetest = false; ziele = []; lsZeit = Infinity; lsPreis = lsZiel = null; arg = null;
      d = trendZu[i] === 'up' ? 1 : -1; mit = d > 0 ? 'long' : 'short'; wider = d > 0 ? 'short' : 'long';
    }
    for (const l of laeufe) if (!l.ende && k.time >= l.zone.knownAt) {
      const b = obKerze(l.zone, l.retestZeit != null, k, 0);
      if (b.bruch || (l.retestZeit != null && getroffen(l.ziel, l.zone.dir > 0))) l.ende = true;
      else if (b.neu) l.retestZeit = k.time;
    }
    if (!trendZu[i]) continue;
    const widerErreicht = getroffen(ziel(wider), d < 0), mitErreicht = getroffen(ziel(mit), d > 0);
    if ((widerErreicht && kraft === wider) || (mitErreicht && kraft === mit)) kraft = null;

    const frei = z.filter(x => x.zone.knownAt <= t && x.weg > k.time).map(x => x.zone);
    gegen = schritt(gegen, -d, k, frei, widerErreicht);
    const x = kontext(t);
    // Die Ausnahme lebt mit dem LS (Philip, Runde 7): bis zum Schluss jenseits seines Levels (Bruch wie gehalten in h4Analyse.js) oder bis
    // das Target erreicht ist, das beim Sweep in Trendrichtung galt; danach zählt auch der laufende POI wieder nur ab Fib 0,382.
    if (lsZeit < Infinity && ((k.close - lsPreis) * d < 0 || getroffen(lsZiel, d > 0))) lsZeit = Infinity;
    const tief = zone => zone.startTime >= lsZeit || (!!x.range?.ende && fibVon(x.range, zoneHinten(zoneZu(zone, k.time))) >= LQ_TARGET_MIN_FIB);
    if (eigen.poi && !tief(eigen.poi)) eigen = neu(null);
    eigen = schritt(eigen, d, k, frei.filter(tief), mitErreicht);
    if ((gegen.bruch && kraft === wider) || (eigen.bruch && kraft === mit && ausRetest)) kraft = null;

    const sweepLs = ls.find(l => l.sweepZeit === k.time && l.typ === (d > 0 ? 'low' : 'high')), sweep = !!sweepLs;
    if (sweep || eigen.retest || gegen.retest) {
      const gesperrt = !sweep && !eigen.retest && lsZeit < Infinity && gegenGesperrt(k, d);
      kraft = !gegen.retest ? mit : sweep || eigen.retest || gesperrt ? null : wider;
      ausRetest = !sweep;
    }
    if (sweep) { lsZeit = k.time; lsPreis = sweepLs.preis; lsZiel = null; }
    // M5-Argument LS: zählt ab dem bekannten Reaktions-OB der Trend-Seite (LS-Reaktion wie dob-setup.md; ein Gegen-OB davor = kein LS) und
    // lebt bis zum Schluss jenseits des Sweep-Levels, anders als lsZeit (POI-Ausnahme, Runde 7) nicht nur bis zum Target (Philip: „(a)“).
    if (zaehlen) {
      if (arg && (k.close - arg.preis) * d < 0) arg = null;
      if (sweep) arg = { zeit: k.time, preis: sweepLs.preis, reakt: false };
      if (arg && !arg.reakt) {
        const R = zonen.filter(x => x.dir === d && x.startTime > arg.zeit).sort((a, b) => a.startTime - b.startTime)[0];
        if (zonen.some(x => x.dir === -d && x.startTime > arg.zeit && x.startTime < (R?.startTime ?? Infinity) && x.knownAt <= t)) arg = null;
        else if (R && R.knownAt <= t) arg.reakt = true;
      }
    }

    ziele = h4Targets({ ...x, trend: trendZu[i], kurs: k.close, zonen: frei.map(x => zoneZu(x, k.time)), poi: gegen.poi && zoneZu(gegen.poi, k.time) });
    for (const l of laeufe) if (!l.ende && l.retestZeit != null) l.ziel ??= ziel(l.zone.dir > 0 ? 'long' : 'short') ?? null;
    if (lsZeit < Infinity) lsZiel ??= ziel(mit) ?? null;
  }
  const aus = ({ poi, gold, retestZeit }) => ({ poi, gold, retestZeit });
  const retests = laeufe.filter(l => l.retestZeit != null && !l.ende)
    .map(l => ({ ...zoneZu(l.zone, candles[letzte].time), retestZeit: l.retestZeit }))
    .sort((a, b) => b.retestZeit - a.retestZeit || b.startTime - a.startTime);
  // ponytail: Gegen-LS zählen 0 (poiStand verfolgt nur LS in Trendrichtung), also 1:0 oder Gleichstand; Trend-Gewicht und DOBs kommen später.
  if (zaehlen && trendZu[letzte]) kraft = arg?.reakt ? mit : null;
  return { ...aus(gegen), kraft, trendPoi: aus(eigen), retests };
}
