# Trade-Setup 3.0: ein gemeinsamer Struktur-Check für alle Setups

Branch `claude/ts3-struktur-check`. Code erst nach Freigabe und nach dem Push von Vortags-OBs und 1H Inducement, dann auf deren Stand.
**Stand 19.12.2026: nicht freigegeben.** „Schenkel muss sein Extrem gemacht haben“ ist ersetzt und wird nicht gebaut. Alles mit **OFFEN** wartet auf Philip.
Zeiten in Berlin. Regeln für den Short, Long gespiegelt.

## Wortlaut → Verständnis → Ergänzung

| Philip, wörtlich (19.12.2026) | Was gebaut wird | Was ich ergänze |
|---|---|---|
| „was marktstruktur angeht, ist es für alle Setups gleich. die setups bestimmen nur welche Chart-objekte in welcher kombination die bestätigung sind“ | Eine Lib-Funktion `strukturCheck` beurteilt 1H und M5. HTF-OB und LQ-Sweep rufen sie auf und behalten nur Kraftquelle, DOB und Entry-OB. | Das Setup nennt der Funktion den Startpunkt seiner Kraftquelle: das Sweep-Extrem (LQ-Sweep) oder den Beginn des M5-Schenkels in der 1H-Box (HTF-OB). |
| „WENN H1 interner schenkel bullisch · dann warten wir ab bis der M5 schenkel bärisch bricht“ | Zeigt 1H intern gegen den Trade und der 1H-Swing in Trade-Richtung, sperrt das nicht mehr. Es braucht den internen M5-BOS in Trade-Richtung nach dem Startpunkt. | Der BOS gilt, bis ein Gegen-BOS-2 kommt (Philip, 16.12.2026: „yo B“). Nötig: Am 16.11. dreht M5 intern um 18:00 schon wieder aufwärts, der gewünschte Entry kommt 18:08. |
| „sowas sollte den short 16.11. 13:30 sperren, weil wir noch keinen bruch der internen bullischen M5 Struktur haben (HL 16.11. 10:50 noch nicht gebrochen)“ | Kein Entry, solange das letzte HL der bullischen internen M5-Struktur nicht per Schluss gebrochen ist. Gilt auch, wenn 1H intern mit dem Trade läuft. | **OFFEN:** ab wann ein Tief ein HL ist. Bullische Struktur = interner M5-Schenkel aufwärts mit mindestens einem HL, nach dem ein neues HH kam („stetigen HHs, HLs“). Ohne HL keine Sperre, sonst fiele der gewünschte Entry 16.11. 18:08. |
| „bei so einer bullischen internne M5 STruktur nehmen wir keinen Entry, solange eine FVG offen ist (… bei mehreren entry-OBs einfach den oberen nehmen.)“ | War die Struktur bullisch: kein Entry am unteren OB, solange darüber eine FVG offen ist; es gilt der obere unberührte Entry-OB. | **OFFEN:** welche FVG zählt (Befund 3). |
| 19.12.: „so eine extrem bullische interne M5 struktur sollte eigentlich einen bullischen M5 swing schenkel auslösen, oder?“ und „also bullischer schenkel, der in den chart gezeichnet wird, aber an sich ist es die korrektur des noch größeren bärischen M5 swing-schenkels“ | Die M5-Korrektur der Lib (Phase „korrektur“) läuft am 16.11. von 06:55 bis zum Hoch 15:45 durch und endet mit dem Schluss unter dem Tief 15:20 (Kerze 16:55). Zeichnung und Sperre lesen dieselbe Stelle. | **OFFEN:** Schwelle 0,382 und ob jede laufende Korrektur sperrt (Befund 5). |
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
| HL-Sperre | gibt es nicht | kein Entry, solange das letzte HL hält | Trades fallen weg |
| Entry-OB | immer OB2 des DOB | nach bullischer Struktur der obere unberührte OB | Annahme, siehe Frage 2 |

`m5Swing`, `h1Retest` und `h1Target` bleiben. Auch der Tod der Kraftquelle (Docht über das Pivot) bleibt.

## Wo beide Setups heute verschieden sind

| Stelle | LQ-Sweep | HTF-OB | Vorschlag |
|---|---|---|---|
| Major-Inducement-Ausnahme | erlaubt die Gegenrichtung zum 1H-Trend | gibt es nicht | gemeinsam, im HTF-OB ohne Wirkung |
| 1H Inducement | trägt, wenn der Setup-Sweep selbst das lebende 1H Inducement ist | kein Sweep im Setup | in der Funktion, greift nur mit übergebenem Sweep |
| 1H-Swing | nur Merkmal (Mustertrade Gold 14.12.: Swing aufwärts, intern abwärts) | Pflicht | Pflicht nur für den neuen Warte-Fall |
| `m5Bos` | nach dem Sweep-Extrem, bis Gegen-BOS-2 | im laufenden Schenkel | gemeinsam, bis Gegen-BOS-2 |
| BOS-OB | entscheidet bei mehreren OBs; nie abgeholt = kein Trade | gibt es nicht | bleibt beim LQ-Sweep; der HTF-OB bekommt ihn nicht |

## Fragen

1. **OFFEN: Ab wann ist ein Tief ein HL?** Siehe Befund 1 und 2.
2. **Annahme: Entry-OB beim HTF-OB.** Aus „gilt für alle setups in Trade-setup 3.0“: Nach bullischer Struktur sind auch beim HTF-OB neue M5-OBs nach OB2 möglich.
3. **Entschieden: Die BOS-Regel vom 16.12. („yo B“) gilt auch beim HTF-OB.** Beleg: Philip, 19.12.2026: „was marktstruktur angeht, ist es für alle Setups gleich“.
   Berührte geschützte Mustertrades: die zwei des HTF-OB, Gold Short 29.04. 13:05 und Gold Short 12.11. 06:08. Wegfallen können sie dadurch nicht: Zeigt der laufende Schenkel am Entry in
   Trade-Richtung und hat einen BOS, gab es danach keinen Gegen-BOS-2. Die neue Fassung lässt also nur mehr zu. Die sechs des LQ-Sweeps nutzen die Regel schon.

4. **OFFEN: Gilt die HL-Sperre auch bei 1H Inducement?** Siehe Befund 2.
5. **OFFEN: Welche offene FVG sperrt den unteren OB?** Siehe Befund 3.

## Nachgerechnet am 19.12.2026 (Prototyp, kausal, nur die genannten Tage)

**Befund 1: Die HL-Regel lässt in keiner der zwei Fassungen alle acht Mustertrades stehen.**

| | jedes Gegen-Pivot | mindestens 0,382 des letzten Anstiegs |
|---|---|---|
| Gold 16.11. 13:30, soll gesperrt sein | frei: Struktur endet schon 10:55 am HL 09:30 | gesperrt durch HL 10:50 |
| Gold 16.11. 18:08, soll frei sein | frei | frei, HL 15:20 gebrochen mit Schluss 17:00 |
| Mustertrade Gold Short 14.12. 15:50 | **fällt**: HL 12:45 (3686,15) nur mit Docht gebrochen | bleibt |
| Mustertrade GBP Short 12.05. 17:01 | bleibt | **fällt**: HL 10:35 (1,35057) hält |
| die sechs anderen Mustertrades | bleiben | bleiben |

„Jedes Gegen-Pivot“ erfüllt Philips Belegfall 13:30 also nicht.

**Befund 2: GBP Short 19.10. 14:52 und 15:14.** Mit 0,382 sind beide gesperrt, auch der Win 15:14: Die Aufwärtsstruktur läuft seit 14.10., ihr letztes HL ist 15.10. 14:30 (1,32276).
Das widerspricht Philip, 18.12.2026: „1H Minor Inducement … => legitimiert den Short“, außer das Inducement geht der Sperre vor. Mit jedem Gegen-Pivot sind beide frei, das HL 12:20 bricht 14:35.
Nur den jüngsten Aufwärtsschenkel zu nehmen löst es nicht: Dann fehlt am 16.11. der Anfang 06:55.

**Befund 3: Die FVG-Regel trennt zwei gleich gebaute Fälle nicht.**
- GBP 19.10. 14:52 (OB 14:30): gesperrt. FVG 1,33280–1,33291 ist offen, darüber liegt unberührt der OB 14:10.
- GBP 19.10. 15:14 (OB 14:10): wörtlich ebenfalls gesperrt. FVG 1,33332–1,33342 (1 Pip) ist offen, darüber liegt unberührt der OB 14:00 (1,33342–1,33382).
- Gold 12.05. 15:25 (OB 15:10) soll gesperrt sein. Die FVG 4697,48–4700,40 liegt dort genauso im unteren OB und endet an der Unterkante des oberen (OB 15:00).

**Befund 4: Gold Short 12.05. 15:25 und 15:47.** M5 intern war an beiden Entries abwärts (seit 15:15). Davor lief ab 14:30 ein kurzer Aufwärtsschenkel, aber ohne HL. Eine bullische Struktur
im Sinn von „stetigen HHs, HLs“ war es in keiner Fassung. Der Entry 15:25 fiele also nur weg, wenn der Auslöser weiter gefasst wird, etwa über das bullische LS aus Philips Idee-Pin. In der
M5 Analyse steht dort kein lebender LS an einem Tief.

**Befund 5: Sperre aus der M5-Korrektur lesen (Philip, 19.12.).** Geht, und ist besser als eine eigene HL-Regel. Heute endet die Korrektur am 16.11. schon 13:05, weil jedes innere Tief als HL zählt
(`abschluss` in `structure2/level.js`). Mit 0,382 an dieser einen Stelle, nur im Speicher gerechnet:

| Entry (alle Short) | M5-Phase heute | mit 0,382 am Korrektur-Ende | „keine Trades gegen eine laufende Korrektur“ |
|---|---|---|---|
| Gold 16.11. 13:30 | abwärts | **Korrektur** | gesperrt, gewollt |
| Gold 16.11. 17:11 und 18:08 | abwärts | gleich | frei (17:11 sperrt die FVG-Regel) |
| GBP 19.10. 14:52 und 15:14 | abwärts | gleich | frei, kein Widerspruch zum 1H Inducement |
| Gold 12.05. 15:25 und 15:47 | unbestätigt seit 14:50 | gleich | nur gesperrt, wenn „unbestätigt“ mitzählt, dann beide |
| Mustertrade Gold 14.05. 16:24 | Korrektur ab 15:40 | gleich | **fällt**, auch wenn ein HL verlangt wird (16:00, 4677,26) |
| Mustertrade GBP 03.08. 09:03 | Korrektur ab 08:45 | gleich | **fällt**, außer es wird ein HL verlangt |
| die sechs anderen Mustertrades | abwärts | gleich | frei |

Die zwei Mustertrades stehen schon heute in einer laufenden Korrektur; das liegt nicht an der Schwelle. Im Mustertrade vom 14.05. ist die Korrektur 45 Minuten alt, am 16.11. um 13:30 über sechs Stunden.
Die Regel braucht also eine weitere Bedingung, die kleine Korrekturen ausnimmt. Welche, entscheidet Philip.

**Was sich sonst an M5 ändert, wenn die Schwelle am Korrektur-Ende sitzt** (verglichen an den 15 Entries oben):
- **Anzeige:** Die Korrektur wird am 16.11. durchgehend ab 06:55 gezeichnet. An den anderen 14 Entries ist die Phasenfolge der letzten 24 Stunden gleich. Andere Tage sind nicht geprüft.
- **`m5Swing`, `m5Intern`, BOS, BOS-OB:** unverändert. `m5Swing` liest die Trendrichtung, und die bleibt in der Korrektur abwärts; der interne Zickzack hat eigene Regeln.
- **Protected, LS, Targets der M5 Analyse:** an allen 15 Entries gleich.
- **Geschützte Mustertrades:** alle acht werden weiter gefunden (ohne die neue Sperre). Volle Suite grün, kein Spec-Test kippt.
- **Nur M5:** Dieselbe Funktion rechnet auch 1H und 4H. Die Schwelle müsste dort ausgenommen oder eigens entschieden werden.

**Nicht empfohlen: dieselbe Schwelle auch beim Ende von „unbestätigt“.** Nach einem Schluss über dem Protected High endet die Korrektur heute am Rücklauf-Tief, ohne Schwelle. Am 16.11. fällt das auf dieselbe Kerze
(16:55). Mit Schwelle dreht der M5-Swing am 14.05. aufwärts, und fünf Spec-Tests werden rot, darunter der Mustertrade Gold 14.05. 16:24. Damit bleibt es an dieser Stelle bei einer zweiten HL-Definition.

**Unscharf:** Wo ein Rücklauf gemessen wird, verschiebt das letzte HL. Gemessen ab dem vorigen HL ist am 16.11. um 13:30 auch das Tief 11:30 (3858,99) ein HL, Philip nennt 10:50. Für die Sperre um 13:30 ist das egal.

**Vorrang:** Befund 5 ersetzt die eigene HL-Rechnung aus Befund 1 und 2, falls Philip die Korrektur als Sperre will.

Kein Widerspruch, nur zur Kenntnis: 21.11.2026 erlaubte Philip in Setup 1 einen Entry ohne BOS („wünschenswert“, `dob-setup.md`). Beide Setups verlangen den BOS schon heute.

## Wiederverwendet

- `internerSchenkel` (`structure2/tradeSetup3.js`), `strukturAnalyse` und `m5Suchrichtung` (`structure2/h4Analyse.js`)
- `bosNachExtrem`, `bosObVon` und `h1InducementVon` (`structure2/tradeSetup3LqSweep.js`): die erste und dritte ziehen in die neue Datei um, ohne Kopie
- Pivots mit `knownAt` aus `chain.levels.M5.pivots`, M5-OBs aus `dobM5OrderBlocks`, Berührung und Bruch aus `orderBlockReaction.js`
- Entry: `m5ObEngulfingEntry`

## Neu gebaut

- `src/chartTechnik/structure2/strukturCheck.js`: `strukturCheck(chain, { asOf, direction, startpunkt, sweep })` liefert die gemeinsamen Bedingungen, den Fall
  (1H intern mit, Inducement, Warten, gesperrt), den BOS und das letzte HL mit Bruchzeit.
- HL-Regel: Beginn und Start aus `internerSchenkel`, Tiefs aus den Lib-Pivots. Neu ist nur, dass die Struktur bis zum Bruch des letzten HL gilt.
- Wahl des oberen unberührten Entry-OB bei offener FVG.
- Nicht gebaut: Schalter, neue Pivot- oder BOS-Erkennung, Änderung an `dobMaxPositiveZoneGap` (2,24 $ am 16.11., entscheidet Philip).

## Handbuch-Regeln

- `dob-setup.md` › Korrektur bestätigt: (geschrieben erst mit der Umsetzung) Punkte „Entry-BOS“ und „1H-Richtung“ gelten künftig für Trade-Setup 3.0 insgesamt; neuer Punkt für den Warte-Fall mit Philips Zitat.
- `dob-setup.md` › POI-Familien: „Änderungen an der LQ-Sweep-Familie dürfen die HTF-OB-Familie nie berühren.“ Der Satz spricht gegen einen gemeinsamen Check. Ausnahme, nur für
  den gemeinsamen Struktur-Check, mit Philips Zitat vom 19.12.: „was marktstruktur angeht, ist es für alle Setups gleich“ (Mainchat, 19.12.). Geschrieben erst mit der Umsetzung.
- `liquidität.md` › Inducement und `trade-from-poi.md` › Bedingung 1: unverändert.

## Abnahme

Spec-Tests zuerst, mit Philips Zitaten, je Short und gespiegelt Long. Fälle mit HL oder FVG werden erst nach den offenen Antworten geschrieben:
1. **Positiv, Gold Short 16.11.2026:** 18:08 am OB 16:20 (3870,62–3875,75) trägt. Geprüft werden Struktur-Check und Entry-OB, nicht der ganze Trade (`dobMaxPositiveZoneGap`).
2. **Negativ, derselbe Tag:** 13:30 gesperrt (HL 10:50 hält), 17:11 am OB 16:55 gesperrt (FVG 3866,72–3870,62 offen bis 18:00).
3. **Kausal:** Das HL 15:20 gilt erst mit dem HH 15:45, der Bruch erst mit dem Schluss um 17:00.
4. **Negativ:** 1H-Swing und 1H intern beide gegen den Trade sperren weiter.
5. **Unverändert:** BOS-OB-Regel vom 15.12.; bestehende Spec-Tests bleiben unberührt, wird einer rot, melde ich ihn.
6. GBP Short 19.10. und Gold Short 12.05. nach Philips Antworten.
7. Acht geschützte Mustertrades bleiben. Lib-Fälle: 20 positive, 10 negative in `*.cases.js`.

## Laufzeit

Keine Messung vor dem Push, außer der Zählung zu den drei OBs. Einzelne Tage zur Kontrolle: unter 5 Minuten.

