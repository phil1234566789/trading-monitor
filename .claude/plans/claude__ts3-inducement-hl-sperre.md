# Trade-Setup 3.0: Das 1H Inducement hebt die HL-Sperre auf M5 nicht mehr auf

Branch `claude/ts3-inducement-hl-sperre` auf `origin/main` 3b79f231. Zeiten in Berlin. Regel für den Short, Long gespiegelt.
Freigabe: 19.12.2026 Mainchat (DOB TRades), Stand 9a189db2, einschließlich des gespiegelten Falls.
Vor dem Push: plan-reviewer, grüne Branch-CI.

## Wortlaut → Verständnis → Ergänzung

| Philip, wörtlich (19.12.2026) | Was gebaut wird | Was ich ergänze |
|---|---|---|
| Frage „Muss M5 auch bei einem 1H Inducement zuerst brechen: ja, immer, oder nein, so lassen?“, Antwort „Ja, immer Bruch“ | `m5Struktur` gilt nur noch, wenn das letzte HL gebrochen ist oder es keins gibt. Das Inducement zählt dort nicht mehr. | Die alte Annahme „Inducement geht der HL-Sperre vor“ entfällt ganz. |
| Pin Gold Long 11.03.2026 15:45: „seeeehr bärische interne M5 Struktur. kein long, solang nicht mal ein bärischer interner schenkel gebrochen ist“ | Der Long ist gesperrt: Das LH 5196,50 (13:30) ist am Entry nicht gebrochen. | Aus demselben Grund fällt Gold Long 11.03.2026 16:17 weg. Beide stehen im Lauf v14. |
| „1H Minor Inducement … => legitimiert den Short“ (18.12.2026) | Das Inducement erlaubt weiter die 1H-Richtung (`h1Fall`), mehr nicht. **Der Trade aus dem Zitat, GBP Short 19.10.2026 15:14, ist danach gesperrt**, weil das HL 1,33068 hält. Ebenso GBP Short 19.10.2026 14:52. | `h1Fall` ändert sich nicht. Weil der M5-BOS ohnehin Pflicht ist, lässt das Inducement aber keinen Trade mehr zu, den nicht auch der Warte-Fall zuließe. Es nennt nur noch den Grund. |
| „geht in ordnung. so toll ist der win trade nicht“ (19.12.2026, auf die Frage, ob der GBP Short 19.10. 15:14, ein Win, für „Ja, immer Bruch“ wegfallen darf) | Die Regel gilt ohne Ausnahme. Der Trade fällt weg. | Gold Short 17.12. 13:10 gehört nicht dazu: keine Erweiterung auf ältere HLs nach einem M5-Swing-Wechsel. |

## Wiederverwendet

- `m5Gegenstruktur`, `h1InducementVon`, `h1Fall` (`src/chartTechnik/structure2/strukturCheck.js`), unverändert
- `lqSweepFall` (`test/helpers/lqSweepFall.js`) und `analysis/top-down-wurzel/specFixture.mjs` für den Gold-Fall
- `pruefe` in `test/tradeSetup3LqSweepInducement.test.js`

## Neu gebaut

Keine neue Funktion. In `src/chartTechnik/structure2/tradeSetup3LqSweep.js` wird aus `gegen.gebrochen || !!h1Inducement` nur `gegen.gebrochen`; der Kopfkommentar wird ersetzt.
Neu sind eine Fixture `xau-2026-03-11.json` und zwei Spec-Fälle. Der HTF-OB kennt kein Inducement und bleibt gleich.

## Handbuch-Regeln

- `trading/dob-setup.md`, „M5-Struktur gegen den Trade“: Der Satz „Das 1H Inducement geht dieser Sperre vor (Annahme, Philip noch zu zeigen).“ wird ersetzt durch „Ein 1H Inducement hebt die Sperre nicht auf.“
- `trading/dob-setup.md`, „1H-Richtung“: unverändert.

## Abnahme

Neue Fälle, vor dem Code geschrieben:
1. Negativ: Gold Long 11.03.2026 15:45 ist gesperrt. `h1Fall` ist `inducement`, es fehlt nur `m5Struktur`, das LH 13:30 bei 5196,50 hält.
2. Positiv: GBP Short 19.10.2026 15:14, Kerze 15:05 schließt unter dem HL 1,33068. Der Trade trägt mit `h1Fall: 'inducement'`. Entry-OB ist der obere OB 14:00, weil nach dem Bruch die FVG-Regel gilt. Mit dem unteren OB 14:10 fehlt nur `fvg`.

Umgestellt werden in `test/tradeSetup3LqSweepInducement.test.js` drei Fälle, alle am GBP Short 19.10.2026 15:14:
- „1H intern steht dagegen, das Minor Inducement des Hochs 02:00 trägt“: `fehlend` wird `['m5Struktur']`, `treffer` wird false. Das Inducement selbst bleibt geprüft.
- „das Inducement geht der M5-Gegenstruktur vor“: gesperrt, mit und ohne Inducement.
- „gespiegelt: Long mit geholtem Tief im 1H-Uptrend“: `fehlend` wird `['m5Struktur']`. **Im Auftrag nicht genannt, ist aber derselbe Trade gespiegelt. Bitte mit freigeben.**

Bricht ein anderer Test, wird er gemeldet, nicht umgestellt. Alle neun Mustertrades behalten Entry und SL; fällt einer weg, kein Push.

## Laufzeit

Kein Jahreslauf, keine Messung. Mustertrades nur an ihren Tagen, unter 10 Minuten.
