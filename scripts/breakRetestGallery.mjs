// Beispiel-Galerie Break & Retest: 20 positive + 10 negative Fälle aus echten M5-Kerzen (libGallery.mjs).
// node scripts/breakRetestGallery.mjs [--refresh] → .debug/lib-galerie/break-retest.html
import { breakRetests, LEVEL_TOLERANZ_PIPS } from '../src/chartTechnik/index.ts';
import { SYMS, SEC, ladeKerzen, berlin, stunde, pip, preis, verteilt, chartLink, schreibeSeite, galerieDatei } from './libGallery.mjs';

const VON = Date.parse('2026-11-16T00:00:00+01:00') / 1000;
const kerzen = await ladeKerzen(VON);
const idx = (c, t) => c.findIndex(k => k.time === t);
const imHandel = x => x.break.zeit >= VON && stunde(x.break.zeit) >= 8 && stunde(x.break.zeit) <= 21;

const pos = [], neg = [];
SYMS.forEach((s, si) => {
  const c = kerzen[s];
  const alle = breakRetests(c, { sec: SEC, instrument: s, mitVerworfenen: true }).filter(imHandel).map(x => ({ ...x, s }));
  pos.push(...verteilt(alle.filter(x => x.status === 'gehalten' || x.status === 'laeuft'), si < 2 ? 7 : 6));
  // Negativ = Fast-Treffer: knapp verfehlter Retest, Bruch nach einem Lauf vom Level weg zurückgeschlossen, Retest nicht gehalten.
  const weg = x => idx(c, x.ende) - idx(c, x.break.zeit) >= 6;
  neg.push(...verteilt(alle.filter(x => x.grund === 'retest_knapp_verfehlt'), 1),
    ...verteilt(alle.filter(x => x.grund === 'schluss_zurueck' && weg(x)), si === 0 ? 2 : 1),
    ...verteilt(alle.filter(x => x.status === 'nicht_gehalten'), 1));
});
const GRUND = { retest_knapp_verfehlt: 'Retest knapp verfehlt', schluss_zurueck: 'Schluss zurück durchs Level vor einem Retest', nicht_gehalten: 'Retest nicht gehalten (Schluss zurück vor dem Target)' };
const STATUS = { gehalten: 'gehalten bis Target', laeuft: 'läuft' };

const karte = (x, negativ) => {
  const c = kerzen[x.s], rt = x.retest ?? x.kandidat, farbe = x.richtung === 'short' ? '#ec407a' : '#66bb6a', oben = x.richtung === 'short';
  const replay = (x.retest ? x.retest.knownAt : x.kandidat ? x.kandidat.knownAt : x.ende) + 6 * SEC;
  const dist = x.fehltPreis != null ? ` · fehlt ${(x.fehltPreis / pip(x.s)).toFixed(1)} Pip` : '';
  const ende = x.ende ?? rt?.zeit ?? x.break.zeit;
  return { s: x.s, kerzen: c, von: Math.min(x.level.zeit, c[Math.max(0, idx(c, x.break.zeit) - 40)].time) - 6 * SEC,
    bis: Math.max(ende, rt?.zeit ?? 0) + 12 * SEC,
    titel: `${x.s.slice(0, 3)} ${oben ? 'Short' : 'Long'} · ${berlin(x.break.zeit).slice(0, 6)}`,
    tag: negativ ? GRUND[x.grund ?? x.status] + dist : STATUS[x.status],
    linien: [{ preis: x.level.preis, von: x.level.zeit, bis: x.ende, farbe }, ...(x.target ? [{ preis: x.target.preis, von: x.retest.zeit, bis: x.ende, farbe: '#ffb300', gestrichelt: true }] : [])],
    marker: [{ zeit: x.break.zeit, text: `${oben ? '▼' : '▲'} Break`, oben, farbe }, ...(rt ? [{ zeit: rt.zeit, text: x.retest ? '● Retest' : '○ knapp', oben, farbe }] : [])],
    zeilen: [['Level', `${x.level.typ === 'low' ? 'Tief' : 'Hoch'} ${berlin(x.level.zeit)} · ${preis(x.s, x.level.preis)}`],
      ['Break', `${berlin(x.break.zeit)} · Schluss ${preis(x.s, x.break.close)}`],
      ...(rt ? [[x.retest ? 'Retest' : 'Kandidat', `${berlin(rt.zeit)} · Docht ${preis(x.s, rt.preis)}`]] : []),
      ...(x.target ? [['Target', `${berlin(x.target.zeit)} · ${preis(x.s, x.target.preis)}`]] : []),
      ...(x.ende ? [['Entschieden', berlin(x.ende)]] : [])],
    link: chartLink(x.s, replay, 'br=1'), linkText: `Im Chart öffnen (Replay ${berlin(replay)}, Indikator an)` };
};

schreibeSeite(galerieDatei('break-retest'), { titel: 'Break &amp; Retest',
  regel: `Regel (Lib <code>breakRetests</code>): Level = Pivot (Fraktal 2/2), Break = erster Schluss jenseits, Retest = erstes Gegen-Pivot, dessen Docht das Level bis ${LEVEL_TOLERANZ_PIPS} Pip erreicht,
Target = Extrem zwischen Break und Retest. Gilt bis Schluss zurück durchs Level (nicht gehalten) oder Target. M5, GBP/EUR/XAU, ab 16.11., Break 08–21 Uhr.`,
  positiv: pos.map(x => karte(x, false)), negativ: neg.map(x => karte(x, true)) });
