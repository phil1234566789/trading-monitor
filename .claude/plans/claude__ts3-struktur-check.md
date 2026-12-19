# Trade-Setup 3.0: ein gemeinsamer Struktur-Check für alle Setups

Branch `claude/ts3-struktur-check`. Code erst nach Freigabe und nach dem Push von Vortags-OBs und 1H Inducement, dann auf deren Stand.
Freigabe: 19.12.2026 Mainchat (DOB TRades), Stand c1159e66 mit den Antworten unten.
**Reihenfolge:** Was die HL-Funktion nicht braucht, darf jetzt gebaut werden. Der Rest folgt, wenn die HL-Funktion (Task struktur-2-0-hl-lh-auf-1h-und-m5-z-hlt-erst-ab-0-382-protected-low-high) auf main ist.
Vor dem Push: plan-reviewer, grüne Branch-CI, Freigabe des Mainchats.
Zeiten in Berlin. Regeln für den Short, Long gespiegelt.

## Wortlaut → Verständnis → Ergänzung

| Philip, wörtlich (19.12.2026) | Was gebaut wird | Was ich ergänze |
|---|---|---|
| „was marktstruktur angeht, ist es für alle Setups gleich. die setups bestimmen nur welche Chart-objekte in welcher kombination die bestätigung sind“ | Eine Lib-Funktion `strukturCheck` beurteilt 1H und M5. HTF-OB und LQ-Sweep rufen sie auf und behalten nur Kraftquelle, DOB und Entry-OB. | Das Setup nennt der Funktion den Startpunkt seiner Kraftquelle: das Sweep-Extrem (LQ-Sweep) oder den Beginn des M5-Schenkels in der 1H-Box (HTF-OB). |
| „WENN H1 interner schenkel bullisch · dann warten wir ab bis der M5 schenkel bärisch bricht“ | Zeigt 1H intern gegen den Trade und der 1H-Swing in Trade-Richtung, sperrt das nicht mehr. Es braucht den internen M5-BOS in Trade-Richtung nach dem Startpunkt. | Der BOS gilt, bis ein Gegen-BOS-2 kommt (Philip, 16.12.2026: „yo B“). Nötig: Am 16.11. dreht M5 intern um 18:00 schon wieder aufwärts, der gewünschte Entry kommt 18:08. |
| „sowas sollte den short 16.11. 13:30 sperren, weil wir noch keinen bruch der internen bullischen M5 Struktur haben (HL 16.11. 10:50 noch nicht gebrochen)“<br>„wenn wir schon ne bullische M5 Struktur haben, dann warten wir doch einen bruch eines internen M5 Schenkels ab, dann haben wir keine Loss entries oder?“<br>„was aber auch richtig ist: ohne das 0,382 ist es auf keinen fall ein HL“ | Kein Entry, bis ein M5-Schluss unter dem gültigen HL liegt. HL ist der Start eines internen Aufwärts-Schenkels, wenn der Schenkel ein neues HH gemacht hat und der Rücklauf mindestens 0,382 des letzten Anstiegs erreicht (Gleichstand zählt). Sonst gilt das HL davor weiter. Gilt auch, wenn 1H intern mit dem Trade läuft. | Letzter Anstieg = voriges HL bis zum Hoch davor. Beginn der Struktur = Beginn der letzten M5-Korrektur gegen den Trade, auch wenn sie schon beendet ist (Mainchat, 19.12., genauer gefasst), am 16.11. also 06:55. Ohne HL keine Sperre. |
| „bei so einer bullischen internne M5 STruktur nehmen wir keinen Entry, solange eine FVG offen ist (… bei mehreren entry-OBs einfach den oberen nehmen.)“ | Nach dem Bruch: kein Entry am unteren OB, solange darüber eine FVG offen ist; es gilt der obere unberührte Entry-OB. | **Annahme Mainchat, Philip zeigen (Frage 4):** FVG und oberer OB stammen aus dem internen Schenkel, der die Struktur gebrochen hat, und die Regel endet mit dem nächsten Gegen-Schenkel. |
| „sperrt den früheren Entry-OB, WENN es ein hinteres (oberen) weiteren entry-ob gibt UND eine FVG zwischen beiden möglichen Entry-OBs gibt“ (Pin Gold Short 12.05. 15:25) | Es sperren nur OBs hinter dem Entry-OB, beide Kanten müssen weiter hinten liegen. | Überlappung sperrt trotzdem: Am 12.05. reicht die Star-Kante des Entry-OB bis in den hinteren. |
| „so eine extrem bullische interne M5 struktur sollte eigentlich einen bullischen M5 swing schenkel auslösen, oder?“ und „also bullischer schenkel, der in den chart gezeichnet wird, aber an sich ist es die korrektur des noch größeren bärischen M5 swing-schenkels“ | Die Zeichnung kommt mit der HL-Funktion der Lib. Der Struktur-Check ruft dieselbe Funktion auf und hat keine eigene HL-Definition. | Die Sperre hängt am gültigen HL, nicht an der Phase „Korrektur“: In einer laufenden Korrektur stehen zwei geschützte Mustertrades (Gold 14.05. 16:24, GBP 03.08. 09:03). |
| „ob es solche setups mit drei untouched entry-OBs gibt“ | Nach dem Bau zählen, WR und Max-DD für unteren, mittleren und oberen OB. | Vorher keine Regel für drei OBs. |
| „gilt für alle setups in Trade-setup 3.0“ | Beide Setups; Break & Retest kann die Funktion später nutzen. | Altes DOB-Setup und Watcher bleiben unverändert. |

## Was sich im HTF-OB-Setup ändert

| Bedingung | Heute | Danach | Wirkung |
|---|---|---|---|
| `h1Intern` | muss in Trade-Richtung zeigen | dagegen ist erlaubt, dann gilt Warten auf den Bruch der internen M5-Struktur | neue Trades |
| `m5Bos` | ein BOS im laufenden M5-Schenkel; jede Drehung hebt ihn auf | interner BOS nach dem Startpunkt, gilt bis zum Gegen-BOS-2 | neue Trades, keiner fällt weg |
| `m5Intern` | Schenkel zeigt am Entry in Trade-Richtung | erfüllt, sobald der BOS gilt, auch wenn der Rücklauf den Schenkel dreht | neue Trades, keiner fällt weg |
| `m5AusH1Box` | der laufende M5-Schenkel beginnt in der 1H-Box | der Schenkel des gültigen BOS beginnt in der 1H-Box | Folge von `m5Bos` |
| `h1Swing` | eigene Bedingung | geht in der Suchrichtung auf | keine: Boxen gibt es nur im 1H-Trend |
| `suchrichtung` | gibt es nicht | gemeinsam | keine: aus demselben Grund greift auch die Major-Ausnahme nie |
| HL-Sperre | gibt es nicht | kein Entry, solange das gültige HL hält | Trades fallen weg |
| Entry-OB | immer OB2 des DOB | nach bullischer Struktur der obere unberührte OB | Annahme, siehe Frage 2 |

Auch im LQ-Sweep ändert sich etwas (Mainchat, 19.12.):
- `m5Intern`: erfüllt, solange der BOS nach dem Sweep-Extrem gilt, auch wenn er schon vor dem DOB kam. Nur neue Trades, keiner fällt weg.
- `h1Richtung`: Der Warte-Fall kommt dazu. Dadurch trägt GBP Short 08.10. 18:14 (bisher gesperrt, Loss). Nur dieser eine Testfall vom 18.12. wird darauf umgestellt, `h1Inducement: null` bleibt geprüft; neuer Negativfall: ohne M5-Bruch gesperrt.

Der Bericht nennt die neu entstehenden Trades mit Entry, SL, Ergebnis und FVG-Regel, dabei auch GBP Short 08.10. 18:14.

`m5Swing`, `h1Retest` und `h1Target` bleiben. Auch der Tod der Kraftquelle (Docht über das Pivot) bleibt.

## Wo beide Setups heute verschieden sind

| Stelle | LQ-Sweep | HTF-OB | Vorschlag |
|---|---|---|---|
| Major-Inducement-Ausnahme | erlaubt die Gegenrichtung zum 1H-Trend | gibt es nicht | gemeinsam, im HTF-OB ohne Wirkung |
| 1H Inducement | trägt, wenn der Setup-Sweep selbst das lebende 1H Inducement ist | kein Sweep im Setup | in der Funktion, greift nur mit übergebenem Sweep |
| 1H-Swing | nur Merkmal (Mustertrade Gold 14.12.: Swing aufwärts, intern abwärts) | Pflicht | Pflicht nur für den neuen Warte-Fall |
| `m5Bos` | nach dem Sweep-Extrem, bis Gegen-BOS-2 | im laufenden Schenkel | gemeinsam, bis Gegen-BOS-2 |
| BOS-OB | entscheidet bei mehreren OBs; nie abgeholt = kein Trade | gibt es nicht | bleibt beim LQ-Sweep; der HTF-OB bekommt ihn nicht |

## Fragen und Antworten

1. **Entschieden: HL nur mit neuem HH und mindestens 0,382** (Philip, 19.12.2026, Zeichnung „richtig“ mit 43 % für 10:50 und 62 % für 15:20).
2. **Entschieden (Mainchat, 19.12.): Entry-OB beim HTF-OB.** Aus „gilt für alle setups in Trade-setup 3.0“: Nach bullischer Struktur sind auch beim HTF-OB neue M5-OBs nach OB2 möglich.
3. **Entschieden: Die BOS-Regel vom 16.12. („yo B“) gilt auch beim HTF-OB.** Beleg: Philip, 19.12.2026: „was marktstruktur angeht, ist es für alle Setups gleich“.
   Ergänzt im HTF-OB: Ein DOB trägt einen Entry, den ersten (wie beim LQ-Sweep, jetzt eine gemeinsame Funktion `ersterEntryJeDob`). Stehen mehrere OB2 vor dem neuen OB, führt der jüngste den Trade.
   Berührte geschützte Mustertrades: die zwei des HTF-OB, Gold Short 29.04. 13:05 und Gold Short 12.11. 06:08. Wegfallen können sie dadurch nicht: Zeigt der laufende Schenkel am Entry in
   Trade-Richtung und hat einen BOS, gab es danach keinen Gegen-BOS-2. Die neue Fassung lässt also nur mehr zu. Die sechs des LQ-Sweeps nutzen die Regel schon.

4. **Annahme Mainchat, Philip zeigen: Grenze der FVG-Regel.** Es zählen nur FVG und oberer OB aus dem internen Schenkel, der die Struktur gebrochen hat, und nur bis zum nächsten Gegen-Schenkel (Befund 2).
5. **Annahme Mainchat, Philip zeigen: Das 1H Inducement geht der HL-Sperre vor** (Philip, 18.12.: „legitimiert den Short“). Die FVG-Regel bleibt auch dort aktiv, sie ist eine Entry-Wahl. Ausnahme: Fiele GBP Short 19.10. 15:14 dadurch weg, ginge das Inducement auch ihr vor. Nachgerechnet ist die Ausnahme nicht nötig (Befund 3).

## Nachgerechnet am 19.12.2026 (Prototyp, kausal, nur die genannten Entries)

**Befund 1: Mit beiden HL-Bedingungen fällt kein geschützter Mustertrade.**

| Entry (alle Short) | HL-Sperre | Grund |
|---|---|---|
| Gold 16.11. 13:30 | gesperrt | HL 10:50 (3851,06, 43 %) hält |
| Gold 16.11. 17:11 | frei, aber FVG-Regel sperrt | HL 15:20 (3860,92) gebrochen mit Schluss 17:00; FVG 3866,72–3870,62 offen, OB 16:20 unberührt |
| Gold 16.11. 18:08 | frei | der Schenkel ab 17:35 macht kein neues HH; FVG gefüllt |
| Gold 12.05. 15:25 | frei, aber FVG-Regel sperrt | HL 14:30 (4689,31) gebrochen mit Schluss 15:15; FVG 4697,48–4700,40 offen, OB 15:00 unberührt |
| Gold 12.05. 15:47 | frei | FVG seit 15:40 gefüllt |
| alle acht geschützten Mustertrades | frei | Gold 05.02., 14.05., 14.12., 29.04., 12.11.; GBP 03.08., 01.09., 12.05. |

Damit war die interne M5-Struktur am 12.05. vor 15:25 bullisch (HL 14:30, neues HH 14:50), und beide Entries verhalten sich wie von Philip gewollt.

**Befund 2: Die FVG-Regel braucht eine Grenze.** Irgendwann davor war M5 fast immer bullisch. Ohne Grenze stünde bei sieben Mustertrades eine offene FVG mit unberührtem OB darüber.
Bei sechs davon lief seit dem Bruch schon ein Gegen-Schenkel. Bei Gold 29.04. 13:05 nicht, dort ist die FVG (09:15) aber älter als der Bruch-Schenkel (ab 11:20).

**Befund 3: GBP Short 19.10. 14:52 und 15:14 hängen am Beginn der Struktur.**
- Beginn 18.10. 23:30: HL 09:55 (1,33068) hält, beide Entries gesperrt, auch der Win 15:14.
- Beginn 14.10. (Anfang der geladenen M5-Kette): Am langen Anstieg gemessen erreicht kein Rücklauf 0,382, es gibt kein HL, beide frei.
- Philip, 18.12.2026, zu genau diesem Tag: „1H Minor Inducement des pivots 19.10. 02:00 (asia.high) um 13:00 => legitimiert den Short“. Geht das Inducement vor, sind beide frei, egal wo die Struktur beginnt.
- FVG-Regel: Das HL 09:55 ist an beiden Entries nicht gebrochen, es gibt also keinen Schenkel, der die Struktur gebrochen hat. Die Regel greift nicht, beide bleiben frei (14:52 Loss, 15:14 Win).
- Würde sie auch ohne Bruch gelten, fielen beide: 14:52 durch die FVG 14:20 unter dem OB 14:10, 15:14 durch die FVG 14:10 (1 Pip) unter dem OB 14:00. Die Grenze aus Frage 4 schützt also auch diesen Trade.
- Den Beginn der Struktur hat der Mainchat am 19.12. festgelegt (Tabelle oben), das Ergebnis hängt nicht mehr an der Kerzenmenge.

**Befund 4: Welche Tiefs als HL in Frage kommen, entscheidet über zwei Mustertrades.** Gerechnet mit dem festgelegten Beginn und einem Schluss über dem Hoch davor:

| | Start eines internen Aufwärts-Schenkels | jedes M5-Pivot-Tief |
|---|---|---|
| Gold 16.11. | HL 10:50 (43 %) und 15:20 (62 %), wie von Philip bestätigt | zusätzlich 11:30 als HL, 15:20 mit 89 % |
| Gold Short 14.05. 16:24 (geschützt) | frei | **gesperrt** durch HL 16:00 (4677,26) |
| Gold Short 14.12. 15:50 (geschützt) | frei | **gesperrt** durch HL 12:45 (3686,15) |
| die anderen sechs geschützten Mustertrades | frei | frei |
| GBP Short 19.10. 14:52 und 15:14 | HL 09:55 hält, das 1H Inducement trägt | HL 12:20 gebrochen um 14:35, damit griffe die FVG-Regel an beiden |

**Entschieden (Mainchat, 19.12.):** Als HL zählen nur die Starts interner Schenkel (`levels.M5.intern.segments`). hl-ab-0382 nimmt diese eine Definition in die Lib, auch für das Ende der Korrektur.

**Befund 5: „FVG offen“ und „OB unberührt“ sind dasselbe.** Die FVG eines OB beginnt an seiner nahen Kante; wer sie füllt, berührt den OB. Deshalb prüft die Regel nur
unberührte OBs des Bruch-Schenkels und braucht keine zweite FVG-Erkennung. Die Uhrzeiten aus Befund 1 stimmen damit (16.11. frei ab 18:00, 12.05. frei ab 15:40).

**Befund 6: Drei bestehende Spec-Tests werden durch Philips neue Regel rot, kein geschützter Mustertrade.** Umgestellt mit Freigabe des Mainchats (19.12.), die geprüfte Aussage bleibt jeweils erhalten:
- Gold Short 12.05. 15:25 in `tradeSetup3LqSweepDobFirst` und `tradeSetup3LqSweepSuchrichtung`: verlangt als Trade, laut Abnahme 6 gesperrt.
- Gold Long 21.01. 17:22 am BOS-OB in `tradeSetup3LqSweepBosOb`: angenommener Entry, das LH 15:00 (4880,75) hält: 86,5 % Rücklauf, Anker Hoch 21.01. 07:25 (4888,26).

Kein Widerspruch, nur zur Kenntnis: 21.11.2026 erlaubte Philip in Setup 1 einen Entry ohne BOS („wünschenswert“, `dob-setup.md`). Beide Setups verlangen den BOS schon heute.

## Wiederverwendet

- `internerSchenkel` (`structure2/tradeSetup3.js`), `strukturAnalyse` und `m5Suchrichtung` (`structure2/h4Analyse.js`)
- `bosNachExtrem`, `bosObVon` und `h1InducementVon` (`structure2/tradeSetup3LqSweep.js`): die erste und dritte ziehen in die neue Datei um, ohne Kopie
- HL-Funktion für 1H/M5 aus der Session hl-ab-0382; `level.js` und `internerZickzack.js` fasst dieser Branch nicht an
- Schenkel-Starts aus `chain.levels.M5.intern.segments`, M5-OBs aus `dobM5OrderBlocks`, Berührung und Bruch über `m5Zonen`, `zoneZu` und `wegBis` (FVG: Befund 5)
- Entry: `m5ObEngulfingEntry`

## Neu gebaut

- `src/chartTechnik/structure2/strukturCheck.js`: vier Bausteine statt einer Sammelfunktion, weil jedes Setup seinen Startpunkt selbst kennt:
  `gueltigeM5Bos`, `h1Fall` (mit, Inducement, Warten, gesperrt), `h1InducementVon` und `m5Gegenstruktur` (letztes HL mit Bruchzeit, offene OBs, oberer OB).
- HL-Sperre: liest das gültige HL und seinen Bruch aus der Lib-Funktion, keine eigene Rechnung.
- Wahl des oberen unberührten Entry-OB bei offener FVG, mit der Grenze aus Frage 4.
- Nicht gebaut: Schalter, neue Pivot- oder BOS-Erkennung, Änderung an `dobMaxPositiveZoneGap` (2,24 $ am 16.11., entscheidet Philip).

## Handbuch-Regeln

- `dob-setup.md` › Korrektur bestätigt: (geschrieben erst mit der Umsetzung) Punkte „Entry-BOS“ und „1H-Richtung“ gelten künftig für Trade-Setup 3.0 insgesamt; neuer Punkt für den Warte-Fall mit Philips Zitat.
- `dob-setup.md` › POI-Familien: „Änderungen an der LQ-Sweep-Familie dürfen die HTF-OB-Familie nie berühren.“ Der Satz spricht gegen einen gemeinsamen Check. Ausnahme, nur für
  den gemeinsamen Struktur-Check, mit Philips Zitat vom 19.12.: „was marktstruktur angeht, ist es für alle Setups gleich“ (Mainchat, 19.12.). Geschrieben erst mit der Umsetzung.
- `liquidität.md` › Inducement und `trade-from-poi.md` › Bedingung 1: unverändert.

## Abnahme

Spec-Tests zuerst, mit Philips Zitaten, je Short und gespiegelt Long:
1. **Positiv, Gold Short 16.11.2026:** 18:08 am OB 16:20 (3870,62–3875,75) trägt. Geprüft werden Struktur-Check und Entry-OB, nicht der ganze Trade (`dobMaxPositiveZoneGap`).
2. **Negativ, derselbe Tag:** 13:30 gesperrt (HL 10:50 hält), 17:11 am OB 16:55 gesperrt (FVG 3866,72–3870,62 offen bis 18:00).
3. **Kausal:** Das HL 15:20 gilt erst, wenn der Schenkel bekannt ist und sein HH steht; der Bruch erst mit dem Schluss um 17:00. Der Schenkel ab 17:35 sperrt 18:08 nicht.
4. **Negativ:** 1H-Swing und 1H intern beide gegen den Trade sperren weiter.
5. **Unverändert:** BOS-OB-Regel vom 15.12.; bestehende Spec-Tests bleiben unberührt, wird einer rot, melde ich ihn.
6. **Gold Short 12.05.:** 15:25 gesperrt, 15:47 frei. **GBP Short 19.10.** 14:52 und 15:14 bleiben beide, das Inducement geht der HL-Sperre vor.
7. Neun geschützte Mustertrades bleiben (neu seit 19.12.: Gold Long 24.08. 11:40, dort gibt es ab dem Anker 08:15 kein gültiges LH), auch mit der FVG-Regel. Fällt einer weg: nicht pushen, melden. Lib-Fälle: 20 positive, 10 negative in `*.cases.js`.

## Laufzeit

Keine Messung vor dem Push, außer der Zählung zu den drei OBs. Einzelne Tage zur Kontrolle: unter 5 Minuten.

## Läufe nach dem Push (Auftrag Mainchat, 19.12.2026)

Zwei Einträge in `RUNS`: HTF-OB v9 (Kopie von v8, Rohdateien `ts3-v9`) und LQ-Sweep v14 (Kopie von v13), ganzes Jahr, GBP, Gold, EUR. Nur Name, Beschreibung,
Sortierung, Version und Rohdaten-Ordner sind neu; v8/v13 bleiben stehen. `--allow-missing-model` und `--allow-changed-trades` bleiben weg. Laufzeit je Asset
Suche und Füllen 20–40 min, höchstens 4 Jobs. Danach Auswertung je Asset und Setup und je Grund, dann die Zählung der drei Entry-OBs.
