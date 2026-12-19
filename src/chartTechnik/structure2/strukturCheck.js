// Trade-Setup 3.0: der gemeinsame Struktur-Check aller Setups (Philip: „was marktstruktur angeht, ist es für alle Setups gleich. die setups
// bestimmen nur welche Chart-objekte in welcher kombination die bestätigung sind“). Ein Setup nennt nur den Startpunkt seiner Kraftquelle
// und behält Kraftquelle, DOB und Entry-OB. Spezifikation test/strukturCheck.test.js.
import { lsInducementTier } from '../liquidityDetection.js';
import { orderBlockHinter } from '../orderBlockDetection.js';
import { m5Zonen } from './chain.js';
import { DIR } from './level.js';
import { gueltigesHl, laufenderSchenkel } from './gueltigesHl.js';
import { wegBis, zoneZu } from './zoneEdge.js';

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

// Beginn der letzten M5-Korrektur gegen r, auch wenn sie schon beendet ist: nach dem Bruch läuft der Schenkel wieder mit dem Trade, das gebrochene
// HL gehört aber zur Korrektur davor. null = im laufenden Trend gab es keine.
function letzteGegenkorrektur(level, { r, asOf }) {
  const lauf = laufenderSchenkel(level, { asOf });
  if (!lauf || lauf.d === -DIR[r]) return lauf;
  const segs = level.segments.filter(s => s.knownAt <= asOf), ab = segs.at(-1).trendVon;
  const k = segs.findLast(s => s.phase === 'korrektur' && s.status === 'rueckwirkend' && s.richtung === r && s.von >= ab);
  const c = k && level.candles.find(x => x.time === k.von);
  return c ? { d: -DIR[r], zeit: k.von, preis: r === 'down' ? c.low : c.high } : null;
}

// Interne M5-Struktur gegen den Trade (Short: bullisch), Philip: „wenn wir schon ne bullische M5 Struktur haben, dann warten wir doch einen bruch
// eines internen M5 Schenkels ab“ und „nehmen wir keinen Entry, solange eine FVG offen ist (… bei mehreren entry-OBs einfach den oberen nehmen.)“.
// hl: ihr letztes gültiges HL (null = keine Gegenstruktur); gebrochen: es hält nicht mehr (ohne HL true).
// offen: unberührte OBs in Trade-Richtung hinter dem Entry-OB (Short darüber) aus dem Schenkel, der das HL gebrochen hat. Die FVG eines OB beginnt an seiner nahen Kante, unberührt heißt
// also: FVG offen. „Hinter“ vergleicht beide Kanten: Die ferne Kante des Entry-OB kann per Star-Kante bis in den hinteren OB reichen (Gold 12.05. 15:10).
// Ohne entryObStart zählen alle. Ein neuer Gegen-Schenkel beendet die Regel, dann leer.
// oberer: der hintere der beim Bruch unberührten OBs dieses Schenkels (Short der obere), er gilt als Entry-OB auch nach dem Gegen-Schenkel.
// ponytail: Berührung auf geschlossenen M5-Kerzen; streift erst die angefangene Kerze den hinteren OB, gilt er am vorderen Entry-OB noch als offen.
export function m5Gegenstruktur(chain, { r, asOf, entryObStart = null }) {
  const L = chain.levels.M5, anker = letzteGegenkorrektur(L, { r, asOf }), hl = anker && gueltigesHl(L, { asOf, anker });
  if (!hl?.gebrochen) return { hl, gebrochen: !hl, offen: [], oberer: null };
  const schenkel = L.intern.segments.filter(s => s.status === 'rueckwirkend' && s.start && s.knownAt <= asOf);
  const bruch = schenkel.findLast(s => s.richtung === r && s.start.zeit < hl.gebrochen);
  if (!bruch) return { hl, gebrochen: true, offen: [], oberer: null };
  const gegen = schenkel.find(s => s.richtung !== r && s.start.zeit > bruch.start.zeit), d = DIR[r];
  const obs = m5Zonen(chain).filter(z => z.dir === d && z.startTime >= bruch.start.zeit && z.knownAt <= asOf && (!gegen || z.startTime < gegen.start.zeit));
  const frei = (z, stand) => wegBis(L.candles, z, stand - L.sec) === Infinity, jetzt = z => zoneZu(z, asOf);
  const kurz = z => (({ startTime, top, bottom }) => ({ startTime, top, bottom }))(jetzt(z));
  const entry = m5Zonen(chain).find(z => z.dir === d && z.startTime === entryObStart), nah = z => (d > 0 ? z.top : z.bottom);
  const hinter = z => !entry || (orderBlockHinter(jetzt(z), jetzt(entry), d) && (nah(jetzt(entry)) - nah(jetzt(z))) * d > 0);
  const beimBruch = obs.filter(z => z.knownAt > hl.gebrochen || frei(z, hl.gebrochen)).map(kurz);
  return { hl, gebrochen: true, offen: gegen ? [] : obs.filter(z => hinter(z) && frei(z, asOf)).map(kurz),
    oberer: beimBruch.reduce((w, o) => (!w || orderBlockHinter(o, w, d) ? o : w), null) };
}
