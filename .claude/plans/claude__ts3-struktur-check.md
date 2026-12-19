# Trade-Setup 3.0: ein gemeinsamer Struktur-Check für alle Setups

Branch `claude/ts3-struktur-check`. Code erst nach Freigabe und nach dem Push von Vortags-OBs und 1H Inducement, dann auf deren Stand.
**Stand 19.12.2026: nicht freigegeben.** Philip schreibt noch zu „Schenkel muss sein Extrem gemacht haben“. Alles mit **OFFEN** wird bis dahin nicht gebaut.
Zeiten in Berlin. Regeln für den Short, Long gespiegelt.

## Wortlaut → Verständnis → Ergänzung

| Philip, wörtlich (19.12.2026) | Was gebaut wird | Was ich ergänze |
|---|---|---|
| „was marktstruktur angeht, ist es für alle Setups gleich. die setups bestimmen nur welche Chart-objekte in welcher kombination die bestätigung sind“ | Eine Lib-Funktion `strukturCheck` beurteilt 1H und M5. HTF-OB und LQ-Sweep rufen sie auf und behalten nur Kraftquelle, DOB und Entry-OB. | Das Setup nennt der Funktion den Startpunkt seiner Kraftquelle: das Sweep-Extrem (LQ-Sweep) oder den Beginn des M5-Schenkels in der 1H-Box (HTF-OB). |
| „WENN H1 interner schenkel bullisch · dann warten wir ab bis der M5 schenkel bärisch bricht“ | Zeigt 1H intern gegen den Trade und der 1H-Swing in Trade-Richtung, sperrt das nicht mehr. Es braucht den internen M5-BOS in Trade-Richtung nach dem Startpunkt. | Der BOS gilt, bis ein Gegen-BOS-2 kommt (Philip, 16.12.2026: „yo B“). Nötig: Am 16.11. dreht M5 intern um 18:00 schon wieder aufwärts, der gewünschte Entry kommt 18:08. |
| „das passiert mit dem M5 internen schenkel vom LS aus bis runter 16.11. 17:35, welcher 16.11. 15:20 bricht“ | **OFFEN.** Der Schenkel muss auch sein Extrem gemacht haben. Erst danach zählt ein Retest. | Extrem = tiefster Kurs seit dem BOS, sobald er als M5-Pivot bestätigt ist (17:35, bekannt 17:50). Ein neues Tief startet das Warten neu. |
| „somit nehmen wir keinen Loss-OB als entry“ | **OFFEN** (hängt am Extrem). Entry-OB ist der nächste gültige M5-OB oberhalb, nicht der BOS-OB. | Gültig = nicht gebrochen und bis zum bestätigten Extrem unberührt. Ohne diesen Zusatz gewänne der BOS-OB 16:55: Er ist um 17:50 ungebrochen, der nächste oberhalb und schon 17:09 berührt. |
| „gilt für alle setups in Trade-setup 3.0“ | Beide Setups; Break & Retest kann die Funktion später nutzen. | Altes DOB-Setup und Watcher bleiben unverändert. |

## Was sich im HTF-OB-Setup ändert

| Bedingung | Heute | Danach | Wirkung |
|---|---|---|---|
| `h1Intern` | muss in Trade-Richtung zeigen | dagegen ist erlaubt, dann gilt Warten auf Bruch und Extrem (**Extrem OFFEN**) | neue Trades |
| `m5Bos` | ein BOS im laufenden M5-Schenkel; jede Drehung hebt ihn auf | interner BOS nach dem Startpunkt, gilt bis zum Gegen-BOS-2 | neue Trades, keiner fällt weg |
| `m5Intern` | Schenkel zeigt am Entry in Trade-Richtung | erfüllt, sobald der BOS gilt, auch wenn der Rücklauf den Schenkel dreht | neue Trades, keiner fällt weg |
| `m5AusH1Box` | der laufende M5-Schenkel beginnt in der 1H-Box | der Schenkel des gültigen BOS beginnt in der 1H-Box | Folge von `m5Bos` |
| `h1Swing` | eigene Bedingung | geht in der Suchrichtung auf | keine: Boxen gibt es nur im 1H-Trend |
| `suchrichtung` | gibt es nicht | gemeinsam | keine: aus demselben Grund greift auch die Major-Ausnahme nie |
| Entry-OB | immer OB2 des DOB | beim Warten der nächste gültige OB | Annahme, siehe Frage 2 |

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

1. **OFFEN, liegt bei Philip: Muss ein Trade mit 1H Inducement auch auf das Extrem warten?**
   18.12.2026: „1H Minor Inducement … => legitimiert den Short“. 19.12.2026: bei 1H intern dagegen warten, „gilt für alle setups“.
   GBP Short 19.10.: Das Extrem 14:40 steht um 14:55 fest. Mit Warten fällt der Loss 14:52 weg, der Win 15:14 bleibt. Ohne Warten bleiben beide.
2. **Annahme, hängt an Philips Text: Welcher OB ist beim HTF-OB im Warte-Fall der Entry?** Heute ist es immer OB2. Am 16.11. ist der gewünschte OB 16:20 ein neuer OB nach OB2 (16:05).
   Angenommen aus „gilt für alle setups in Trade-setup 3.0“: auch beim HTF-OB neue M5-OBs nach OB2 zulassen, aber nur im Warte-Fall.
3. **Entschieden: Die BOS-Regel vom 16.12. („yo B“) gilt auch beim HTF-OB.** Beleg: Philip, 19.12.2026: „was marktstruktur angeht, ist es für alle Setups gleich“.
   Berührte geschützte Mustertrades: die zwei des HTF-OB, Gold Short 29.04. 13:05 und Gold Short 12.11. 06:08. Wegfallen können sie dadurch nicht: Zeigt der laufende Schenkel am Entry in
   Trade-Richtung und hat einen BOS, gab es danach keinen Gegen-BOS-2. Die neue Fassung lässt also nur mehr zu. Die sechs des LQ-Sweeps nutzen die Regel schon.

Kein Widerspruch, nur zur Kenntnis: 21.11.2026 erlaubte Philip in Setup 1 einen Entry ohne BOS („wünschenswert“, `dob-setup.md`). Beide Setups verlangen den BOS schon heute.

## Wiederverwendet

- `internerSchenkel` (`structure2/tradeSetup3.js`), `strukturAnalyse` und `m5Suchrichtung` (`structure2/h4Analyse.js`)
- `bosNachExtrem`, `bosObVon` und `h1InducementVon` (`structure2/tradeSetup3LqSweep.js`): die erste und dritte ziehen in die neue Datei um, ohne Kopie
- Pivots mit `knownAt` aus `chain.levels.M5.pivots`, M5-OBs aus `dobM5OrderBlocks`, Berührung und Bruch aus `orderBlockReaction.js`
- Entry: `m5ObEngulfingEntry`, gesucht ab dem bestätigten Extrem

## Neu gebaut

- `src/chartTechnik/structure2/strukturCheck.js`: `strukturCheck(chain, { asOf, direction, startpunkt, sweep })` liefert die gemeinsamen Bedingungen, den Fall
  (1H intern mit, Inducement, Warten, gesperrt), den BOS und das Schenkel-Extrem mit seiner Erkennungszeit.
- `entryObNachExtrem` in derselben Datei: der nächste gültige OB oberhalb. Das gibt es noch nicht; `bosObVon` wählt nur die Gruppe an der BOS-Kerze.
- Nicht gebaut: Schalter, neue Pivot- oder BOS-Erkennung, Änderung an `dobMaxPositiveZoneGap` (2,24 $ am 16.11., entscheidet Philip).

## Handbuch-Regeln

- `dob-setup.md` › Korrektur bestätigt: (geschrieben erst mit der Umsetzung) Punkte „Entry-BOS“ und „1H-Richtung“ gelten künftig für Trade-Setup 3.0 insgesamt; neuer Punkt für den Warte-Fall mit Philips Zitat.
- `dob-setup.md` › POI-Familien: „Änderungen an der LQ-Sweep-Familie dürfen die HTF-OB-Familie nie berühren.“ Der Satz spricht gegen einen gemeinsamen Check. Ausnahme, nur für
  den gemeinsamen Struktur-Check, mit Philips Zitat vom 19.12.: „was marktstruktur angeht, ist es für alle Setups gleich“ (Mainchat, 19.12.). Geschrieben erst mit der Umsetzung.
- `liquidität.md` › Inducement und `trade-from-poi.md` › Bedingung 1: unverändert.

## Abnahme

Spec-Tests zuerst, mit Philips Zitat, je Short und gespiegelt Long. Fälle 1–3 und 6 hängen am offenen Extrem-Punkt:
1. **Positiv, Gold Short 16.11.2026:** Struktur-Check trägt am Entry 18:08, Entry-OB ist 16:20 (3870,62–3875,75). Geprüft werden Struktur-Check und Entry-OB, nicht der ganze Trade.
2. **Negativ, derselbe Tag:** 17:11 am OB 16:55 trägt nicht, weil das Extrem noch nicht feststeht. Auch nach 17:50 wird 16:55 nicht Entry-OB.
3. **Kausal:** um 17:49 ist das Extrem 17:35 noch nicht bekannt, um 17:50 schon.
4. **Negativ:** 1H-Swing und 1H intern beide gegen den Trade sperren weiter, außer mit Major Inducement und 1H intern in Trade-Richtung wie heute.
5. **Unverändert, 1H intern mit dem Trade:** Mustertrade Gold 14.12. und BOS-OB-Fall 14.05. Die bestehenden Spec-Tests bleiben unberührt; wird einer rot, melde ich ihn.
6. GBP Short 19.10. 15:14 bleibt. GBP Short 08.10. 18:14 bleibt gesperrt (neues Tief ab 18:05, Extrem noch nicht bestätigt).
7. Acht geschützte Mustertrades bleiben. Lib-Fälle: 20 positive, 10 negative in `*.cases.js`.

## Laufzeit

Keine Messung vor dem Push. Einzelne Tage zur Kontrolle: unter 5 Minuten.

