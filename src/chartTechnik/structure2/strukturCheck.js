// Trade-Setup 3.0: der gemeinsame Struktur-Check aller Setups (Philip: „was marktstruktur angeht, ist es für alle Setups gleich. die setups
// bestimmen nur welche Chart-objekte in welcher kombination die bestätigung sind“). Ein Setup nennt nur den Startpunkt seiner Kraftquelle
// und behält Kraftquelle, DOB und Entry-OB. Spezifikation test/strukturCheck.test.js.
import { lsInducementTier } from '../liquidityDetection.js';

// Interner Schenkel einer Ebene mit Stand asOf: Richtung, Start (Kurs-Extrem) und die BOS in Schenkel-Richtung seit dem Wechsel.
// Ein Gegen-BOS oder Docht-Bruch des Ursprungs wechselt den Schenkel (internerZickzack.js), damit ist ein früherer BOS aufgehoben.
export function internerSchenkel(chain, tf, asOf) {
  const F = chain.levels[tf].intern, segs = F.segments.filter(s => s.knownAt <= asOf);
  const wechsel = segs.findLast(s => s.status === 'rueckwirkend');
  if (!wechsel) return { richtung: null, bos: 0, start: null, bosListe: [] };
  const richtung = segs.at(-1).richtung;
  const bosListe = F.bos.filter(b => b.knownAt <= asOf && b.knownAt >= wechsel.knownAt && b.richtung === richtung);
  return { richtung, bos: bosListe.length, start: wechsel.start, bosListe };
}

// Gültige interne M5-BOS in Richtung r (Regel B, Philip „yo B“; dob-setup.md › Korrektur bestätigt, Entry-BOS): ein BOS gilt, bis danach ein
// Gegen-BOS-2 kommt, danach zählt wieder ein neuer; ein Docht-Bruch des Ursprungs und der Rücklauf zum OB setzen ihn nicht zurück.
// start = Beginn des Schenkels, der den BOS gemacht hat.
export function gueltigeM5Bos(chain, { r, asOf }) {
  const F = chain.levels.M5.intern, alle = F.bos.filter(b => b.knownAt <= asOf);
  const zurueck = alle.findLast(b => b.richtung !== r && b.nr >= 2)?.knownAt ?? -Infinity;
  return alle.filter(b => b.richtung === r && b.knownAt > zurueck)
    .map(b => ({ ...b, start: F.segments.findLast(s => s.status === 'rueckwirkend' && s.richtung === r && s.knownAt <= b.knownAt)?.start ?? null }));
}

// 1H Inducement in Trendrichtung (Philip, 18.12.2026, GBP-Short 19.10.: „1H Minor Inducement des pivots 19.10. 02:00 … => legitimiert den Short“):
// der Sweep des Setups ist zugleich ein lebendes Inducement der H1 Analyse im 1H-Trend (trade-from-poi.md, Bedingung 1). Nötig, weil derselbe
// Docht, der das Hoch holt, den internen 1H-Schenkel aufwärts dreht. Minor, Medium und Major zählen gleich. Das Inducement steht erst mit dem
// Schluss der 1H-Kerze fest, die das Level holt.
export function h1InducementVon(h1, ls, r) {
  const l = ls && h1.trend === r ? h1.ls.find(x => x.typ === ls.typ && x.preis === ls.preis && ls.zeit >= x.zeit && ls.zeit < x.zeit + 3600) : null;
  return l ? { typ: l.typ, zeit: l.zeit, preis: l.preis, sweepZeit: l.sweepZeit, stufe: lsInducementTier(l.zeit, l.sweepZeit) } : null;
}

// Warum 1H den Trade trägt: 'mit' (intern in Trade-Richtung), 'inducement' (h1InducementVon), 'warten' (intern dagegen, der 1H-Swing aber in
// Trade-Richtung: dann trägt erst der Bruch der internen M5-Struktur, bos = gültiger M5-BOS ab dem Startpunkt). null = gesperrt.
// Philip, 19.12.2026: „WENN H1 interner schenkel bullisch · dann warten wir ab bis der M5 schenkel bärisch bricht“.
export function h1Fall({ r, trend, intern, inducement, bos }) {
  if (intern === r) return 'mit';
  if (trend !== r) return null;
  return inducement ? 'inducement' : bos ? 'warten' : null;
}
