// Beispiel-Galerie Reaktion vom Level (hasReactionFromLevel + isEngulfing): 20 positive + 10 negative Fälle aus echten M5-Kerzen.
// Level = gebrochene Pivots mit B&R-Retest (breakRetests), gesucht ab der Kerze nach dem Break. libGallery.mjs.
// node scripts/levelReactionGallery.mjs [--refresh] → .debug/lib-galerie/reaktion.html
import { breakRetests, hasReactionFromLevel, candleDirection, candleBodyBeatsCounterWick, LEVEL_TOLERANZ_PIPS } from '../src/chartTechnik/index.ts';
import { SYMS, SEC, ladeKerzen, berlin, stunde, pip, preis, verteilt, chartLink, schreibeSeite, galerieDatei } from './libGallery.mjs';

const VON = Date.parse('2026-11-16T00:00:00+01:00') / 1000;
const kerzen = await ladeKerzen(VON);

const pos = [], neg = [];
SYMS.forEach((s, si) => {
  const c = kerzen[s];
  const faelle = breakRetests(c, { sec: SEC, instrument: s }).filter(x => x.break.zeit >= VON && stunde(x.break.zeit) >= 8 && stunde(x.break.zeit) <= 21)
    .map(x => {
      const dir = x.richtung === 'short' ? 'bear' : 'bull', d = dir === 'bear' ? 1 : -1;
      const ab = c.findIndex(k => k.time > x.break.zeit), ks = c.slice(ab);
      const r = hasReactionFromLevel(x.level, ks, dir, { instrument: s });
      // Fast-Engulfing: Farbe und Schluss jenseits stimmen, nur der Körper verliert gegen den Gegen-Docht (vor der Reaktion bzw. dem Bruch).
      const bis = r ? ks.findIndex(k => k.time === r.zeit) : ks.findIndex(k => (k.close - x.level.preis) * d > 0);
      const schwach = ks.slice(1, bis < 0 ? 40 : bis).find((k, i) => candleDirection(k) === dir
        && (dir === 'bear' ? k.close < ks[i].low : k.close > ks[i].high) && !candleBodyBeatsCounterWick(k, dir));
      const bruch = !r && bis >= 0 ? ks[bis] : null;
      return { ...x, s, dir, r, schwach, bruch };
    });
  pos.push(...verteilt(faelle.filter(x => x.r), si < 2 ? 7 : 6));
  neg.push(...verteilt(faelle.filter(x => x.schwach), 2), ...verteilt(faelle.filter(x => !x.r && x.bruch), si === 0 ? 2 : 1));
});

const karte = (x, negativ) => {
  const c = kerzen[x.s], oben = x.dir === 'bear', farbe = oben ? '#ec407a' : '#66bb6a';
  const schluss = x.r?.zeit ?? x.schwach?.time ?? x.bruch?.time ?? x.retest.zeit, replay = schluss + 6 * SEC;
  const bars = x.r ? Math.round((x.r.zeit - x.r.beruehrung) / SEC) : null;
  const tag = !negativ ? `Engulfing ${bars} ${bars === 1 ? "Kerze" : "Kerzen"} nach der Berührung`
    : x.schwach ? `Körper schwächer als Gegen-Docht${x.r ? ' (Reaktion kam später)' : ''}` : 'Schluss durchs Level vor einer Engulfing';
  const marker = [...(x.r ? [{ zeit: x.r.beruehrung, text: '● Berührung', oben, farbe }, { zeit: x.r.zeit, text: '▼ Engulfing'.replace('▼', oben ? '▼' : '▲'), oben: !oben, farbe: '#ffb300' }] : []),
    ...(negativ && x.schwach ? [{ zeit: x.schwach.time, text: '○ schwach', oben: !oben, farbe: '#ffb300' }] : []),
    ...(negativ && x.bruch ? [{ zeit: x.bruch.time, text: '✕ Schluss', oben, farbe }] : [])];
  const k = x.schwach, wick = k && (x.dir === 'bear' ? Math.min(k.open, k.close) - k.low : k.high - Math.max(k.open, k.close));
  return { s: x.s, kerzen: c, von: x.break.zeit - 30 * SEC, bis: schluss + 12 * SEC,
    titel: `${x.s.slice(0, 3)} ${oben ? 'bärisch' : 'bullisch'} · ${berlin(x.break.zeit).slice(0, 6)}`, tag,
    linien: [{ preis: x.level.preis, von: x.level.zeit, bis: schluss, farbe }], marker,
    zeilen: [['Level', `${x.level.typ === 'low' ? 'Tief' : 'Hoch'} ${berlin(x.level.zeit)} · ${preis(x.s, x.level.preis)}, gebrochen ${berlin(x.break.zeit)}`],
      ...(x.r ? [['Berührung', berlin(x.r.beruehrung)], ['Engulfing', berlin(x.r.zeit)]] : []),
      ...(negativ && k ? [['Fast-Engulfing', `${berlin(k.time)} · Körper ${(Math.abs(k.close - k.open) / pip(x.s)).toFixed(1)} Pip, Gegen-Docht ${(wick / pip(x.s)).toFixed(1)} Pip`]] : []),
      ...(negativ && x.bruch ? [['Schluss jenseits', `${berlin(x.bruch.time)} · ${preis(x.s, x.bruch.close)}`]] : [])],
    link: chartLink(x.s, replay, 'br=1'), linkText: `Im Chart öffnen (Replay ${berlin(replay)}, B&R-Indikator an)` };
};

schreibeSeite(galerieDatei('reaktion'), { titel: 'Reaktion vom Level (Engulfing)',
  regel: `Regel (Lib <code>hasReactionFromLevel</code>, <code>isEngulfing</code>): ab der ersten Berührung (Docht bis ${LEVEL_TOLERANZ_PIPS} Pip vor dem Level) die erste Engulfing-Kerze:
Farbe der Reaktion, Schluss jenseits des Extrems der Kerze davor, Körper größer als der Gegen-Docht (M-OB-Stärke-Regel). Ein Schluss durchs Level vorher = keine Reaktion.
Level hier: gebrochene M5-Pivots mit B&R-Retest, GBP/EUR/XAU ab 16.11., Break 08–21 Uhr.`,
  positiv: pos.map(x => karte(x, false)), negativ: neg.map(x => karte(x, true)) });
