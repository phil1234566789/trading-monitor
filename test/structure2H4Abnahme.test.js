// Von Philip am 02.12.2026 abgenommener Stand „H4 Analyse“, GBP 4H, Replay 05.01. 23:00 bis einschließlich 09.02.2026:
// „von poi zu target, von poi zu target. es geht alles auf! die tests sollen bitte bitte absichern, dass wir diesen stand nicht verlieren.“
// Änderung nur mit seinem ausdrücklichen Ja. Fixture: scripts/h4AbnahmeFixture.mjs, bewusst kein Vitest-Snapshot.
// Abgenommen ist Stand 1ce118c2 (Fixture in Commit 57946189). Die Abweichungen aus 44a826f2 (POI bleibt nach Retest, erreichte Targets
// fallen weg) sind ausgeliefert, von Philip aber NOCH NICHT GEPRÜFT (02.12.: „einfach deployen und ich teste dann“). Replays: 08.01. 07:00,
// 14.01. 19:00–15.01. 07:00, 21.01. 07:00–22.01. 11:00 (diese drei hat er nicht genannt) und 01.02. 23:00–04.02. 15:00. Zurück = Revert.
// 92bd1489 (Retest-OB nur aus dem laufenden Trend, Fixture davor in d7ba587b): von Philip am 02.12. freigegeben („Ja, ausliefern“), am Chart
// NOCH NICHT GEPRÜFT. Geändert sind nur die Boxen 4H-/1H-OB Retest an 153 Ständen.
// 7fd09a43 (4H-OBs mit Chart-Geometrie, Fixture davor in 648dff19): von Philip am 02.12. freigegeben („Ja, ausliefern“), am Chart
// NOCH NICHT GEPRÜFT. 77 Stände, 20 Preise: 13.01. 15:00–14.01. 03:00, 19.01. 23:00–20.01. 03:00, 05.02. 15:00–19:00, 08.02. 19:00–09.02. 07:00.
// abde05c3 (tote 1H-OBs, Fixture davor in 0c00e405): freigegeben am 02.12. („Ja, ausliefern“), Liste ungesehen, am Chart NOCH NICHT GEPRÜFT.
// Geändert ist nur die Box 1H-OB Retest an vier Replays: 14.01. 07:00 und 11:00, 29.01. 11:00, 09.02. 19:00; jede ersetzte Box war gebrochen.
// 266f55df (höchstens ein bärischer und ein bullischer LS gezeichnet, Fixture davor in 04b71e59): von Philip am 02.12. beauftragt („bitte
// anpassen“), am Chart NOCH NICHT GEPRÜFT. Weggefallen sind nur 4H-LS-Linien in zeichnung: 70 an 37 Ständen; ls selbst ist unverändert.
// d3a24fa5 (OB-Kanten überall, Fixture davor in ac4cb56c): von Philip am 02.12. freigegeben („Ja“ zur Liste), am Chart NOCH NICHT GEPRÜFT.
// Geändert ist nur die Box 1H-OB Retest an sechs Replays: 28.01. 23:00, 29.01. 07:00, 30.01. 11:00 und 15:00, 06.02. 03:00 und 07:00.
// f0629aef (POI auf der Trend-Seite, Fixture davor in 5f4e2916): von Philip am 02.12. freigegeben („Ja, ausliefern“), am Chart NOCH NICHT
// GEPRÜFT. Dazu kommen nur das Feld trendPoi (134 Stände) und in zeichnung 112 POI-Boxen, 90 POI-Linien, 44 gemeinsame Labels und 14 Stände
// mit „(Long-Target)“ (Retest der Trend-Verteidigung als Kraft).
// 64e669d4 (POI nur noch als Box mit Label, Fixture davor in 1c9cea74): von Philip am 02.12. beauftragt („Dann können wir uns die POI Linie
// sogar ganz sparen“), am Chart NOCH NICHT GEPRÜFT. Nur zeichnung: 165 POI-Linien weg, 187 POI-Boxen länger und umbenannt, 22 Retest-Boxen
// heißen „Short-POI · 4H-OB Retest“, 44 Target-Linien ohne POI-Zusatz.
// b3b45f03 (4H-Retest mit eigenem Lebenslauf je OB, Fixture davor in e57caae7): von Philip am 02.12. freigegeben („Ja, ausliefern“, weitergereicht),
// am Chart NOCH NICHT GEPRÜFT. ob4H an 50 Ständen anders (39 ohne), ob1H 15, sweep 1, zeichnung 66; neues Feld retests.
// e9035773 (goldene POI-Box heißt „4H-OB Retest“, Fixture davor in 0a09d321): von Philip am 03.12. freigegeben („Ja, ausliefern“), am Chart
// NOCH NICHT GEPRÜFT. Nur Labels in zeichnung (57 an 51 Ständen), Geometrie gleich.
// c2ce622c (LS nur, wenn das Level hält; LS aus früheren Schenkeln; „Major Inducement“ ab 5 Handelstagen; Fixture davor in 05d8a128): von Philip
// am 03.12. entschieden („Das High 16.01. 11:00 wird gebrochen … das ist kein LS“, weitergereicht), am Chart NOCH NICHT GEPRÜFT. Nur ls und
// zeichnung an 96 Ständen: weg High 16.01. 11:00, Low 27.01. 07:00, Low 26.01. 07:00 ab 04.02. 23:00; neu High 14.01. 15:00 und 13.01. 11:00.
// ae59fb3d (LS-Label nach Inducement-Stufe mit TF, Lib lsInducementTier): von Philip am 04.12. freigegeben („Mit TF, Go“, weitergereicht), am
// Chart NOCH NICHT GEPRÜFT. Nur LS-Labels in zeichnung: 86× „4H-LS“ → „4H Medium Inducement“, 1× → „4H Minor Inducement“, 14× „Major Inducement“ → „4H Major Inducement“.
// 19a537af und f018ff83 (LS in Trendrichtung ist Kraft ohne Fib, OB ab der Sweep-Kerze ohne Fib, solange der LS lebt; Fixture davor in eba77bc3): von Philip am 05.12. freigegeben („wenn nur das rot geworden ist,
// was ich vorher nie angeschaut habe, dann passts“, weitergereicht), am Chart NOCH NICHT GEPRÜFT. Nur Target-Klammern in zeichnung an 4 Ständen:
// 19.01. 11:00 „(Long-Target)“, 02.02. 03:00, 07:00 und 11:00 „Long-Target“ ohne Klammern.
// 61447e1c (Zeichnung nur bis zur letzten geschlossenen Kerze, chartKerzen; Fixture davor in ba08dd09): Philip, 08.01. 11:00 „die anzeige ist falsch“.
// Nur Koordinaten: rechtes Ende von 464 Primitiven an 151 Ständen eine 4H-Kerze früher, keine Labels, keine anderen Felder.
// 99677ac7 (Spread Hour sperrt OBs nur bis M5; Fixture davor in 9326042e): von Philip am 06.12. freigegeben („Abnahme-Fixture neu schreiben“),
// am Chart NOCH NICHT GEPRÜFT. Nur Replay 28.01. 23:00: neue Box „1H-OB Retest“ (Long-OB 29.01. 00:00, 1,37965–1,38058), übrige Zeichnung rückt nach.
// a7d86a6e (neues Trend-Extrem zählt sofort als Target, ohne Pivot; Fixture davor in f9bbc067): von Philip am 18.12. freigegeben („ja, übernehmen“
// zu den 27 Linien, weitergereicht), am Chart NOCH NICHT GEPRÜFT. Nur die Target-Linie der Trend-Seite: 3 springen auf das neue Extrem
// (09.01. 11:00, 18.01. 23:00, 26.01. 19:00), 24 kommen dazu zwischen 09.01. 07:00 und 27.01. 23:00.
// 17f111ae (Fib läuft sofort mit dem neuen Extrem mit; Fixture davor in 7e1563ae): von Philip am 18.12. freigegeben („Ja, übernehmen“ zu den
// neun Ständen, weitergereicht), am Chart NOCH NICHT GEPRÜFT. Nur trendPoi und seine Box: Replay 18.01. 19:00 und 23:00, 23.01. 15:00 und 19:00,
// 25.01. 19:00 und 23:00, 26.01. 03:00, 05.02. 23:00, 06.02. 03:00.
// Beschriftung Uptrend.high/Downtrend.low am laufenden Extrem (Fixture davor in 8d382fe1): von Philip am 18.12. freigegeben („Ja, mitwandern“,
// weitergereicht), am Chart NOCH NICHT GEPRÜFT. 34 Stände, je nur Preis und Zeit dieser einen Beschriftung; Liste im Plan des Branches
// claude/elastic-hugle-target-erreicht.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { abweichungen, kette, KERZEN_DATEI, ladeKerzen, replay, stand, STAND_DATEI, zeitpunkte } from './h4AbnahmeStand.js';

const { staende } = JSON.parse(fs.readFileSync(STAND_DATEI));
const kerzen = ladeKerzen();
const pruefe = ketteZu => staende.flatMap(s => abweichungen(s, stand(ketteZu(s.asOf), kerzen['4h'], s.asOf), replay(s.asOf)));
const keine = liste => expect(liste.slice(0, 20), `${liste.length} Abweichungen vom abgenommenen Stand (Replay-Zeit Berlin, Feld, IST → SOLL)`).toEqual([]);

describe('H4 Analyse GBP 05.01.–09.02.2026: abgenommener Stand', () => {
  it('Fixture unverändert: 156 Stände, jeder 4H-Schluss, gleiche Kerzen', () => {
    expect(staende.map(s => s.asOf)).toEqual(zeitpunkte(kerzen));
    expect(staende.length).toBe(156);
    expect(createHash('sha256').update(fs.readFileSync(KERZEN_DATEI)).digest('hex')).toBe('e95496de74c7a55f167c1413e16f1e455d44ded90fc33a06845f44ba9f66b1bd');
    expect(createHash('sha256').update(fs.readFileSync(STAND_DATEI)).digest('hex')).toBe('9a20969ee45ab52382166db9d4a6ac65ec7dbe713854481c7bb1e72215f641f9');
  });

  // Wie im Replay: die Kette kennt nur bis dahin geschlossene Kerzen.
  it('jeder Stand wie abgenommen', () => keine(pruefe(asOf => kette(kerzen, asOf))), 120_000);

  it('kein Vorgriff: mit späteren Kerzen (bis 20.02.) in der Kette derselbe Stand', () => {
    const alle = kette(kerzen);
    keine(pruefe(() => alle));
  }, 120_000);
});
