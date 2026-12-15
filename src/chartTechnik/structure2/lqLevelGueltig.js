// Gültigkeit eines M5-LQ-Levels (Pivot oder OB-Kante) für die LQ-Sweeps der M5 Analyse: die Regeln von TS2.0 (trading/dob-setup.md
// „LQ-Kandidaten und Gültigkeit“, Vorlage src/liquiditySourceOwnership.js), gerechnet auf den Swing-Ranges der Struktur 2.0 statt auf der
// verschachtelten Kette der Struktur 1.0. Short (Hoch wird geholt) beschrieben, Long gespiegelt.
//  ranges: Trend-Ranges der Ebene mit Stand am Schluss der Sweep-Kerze ({ richtung, start, ende }), die letzte = aktuelle Range.
//  protectedPivots: Protected-Verlauf der Ebene zum selben Stand ({ typ, zeit, preis }).
//  level: { typ: 'high'|'low', zeit, preis }; bei einer OB-Kante ist zeit die Startzeit des OB (OB-Kanten-Regel, Pin 632).
//  liefWeiter(): der Trend lief nach dem Level und vor dem Sweep weiter (trendLiefWeiter). Das Range-Extrem der Struktur 2.0 ist das
//  letzte bestätigte Pivot und hinkt dem Kurs nach; ohne diesen Zusatz fiele der M5-LS XAU 17.11. 10:45 weg (m5GegenKraftBeiLs.test.js).
// Rückgabe { gueltig, regel }: 'trend' | 'wurzel' | 'zugehoerigkeit', sonst der Grund der Ablehnung.
export function lqLevelGueltig(level, ranges, protectedPivots = [], liefWeiter = () => false) {
  const soll = level.typ === 'high' ? 'down' : 'up', cur = ranges.at(-1), nein = regel => ({ gueltig: false, regel });
  if (!cur) return nein('keineRange');
  if (cur.richtung === soll) {
    // Im Trend: vor dem Range-Extrem entstanden (Pin 634) und nicht das Extrem, an dem die Range startet (R6, Pin 844).
    if (level.zeit === cur.start.zeit && level.preis === cur.start.preis) return nein('rangeStart');
    if ((!cur.ende || level.zeit >= cur.ende.zeit) && !liefWeiter()) return nein('nachRangeExtrem');
    return { gueltig: true, regel: 'trend' };
  }
  // Die aktuelle Range läuft gegen das Setup: das Level muss vor ihrem Ursprung liegen.
  if (level.zeit >= cur.start.zeit) return nein('inGegenbewegung');
  // Wurzel-Regel (Pin 557): es zählt die übergeordnete Range in Setup-Richtung, von ihrer Wurzel bis vor ihr Extrem. Struktur 2.0 kennt
  // keine verschachtelte Kette, die Ranges folgen aufeinander: übergeordnet ist jede frühere Range in Setup-Richtung (Pin 634: Hoch 13.10.
  // aus der Abwärts-Range bis 14.10., geholt am 16.10. zwei Ranges später).
  if (ranges.slice(0, -1).some(r => r.richtung === soll && r.ende && level.zeit >= r.start.zeit && level.zeit < r.ende.zeit)) return { gueltig: true, regel: 'wurzel' };
  // Zugehörigkeit: Range-Grenze oder geschütztes Pivot einer früheren Range in Setup-Richtung.
  const gleich = p => p.zeit === level.zeit && p.preis === level.preis;
  if (ranges.slice(0, -1).some(r => r.richtung === soll && gleich(r.start)) || protectedPivots.some(p => p.typ === level.typ && gleich(p)))
    return { gueltig: true, regel: 'zugehoerigkeit' };
  return nein('keineRangeInSetupRichtung');
}
