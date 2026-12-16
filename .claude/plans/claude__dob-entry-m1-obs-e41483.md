# Plan: dobEntryM1Zones nutzt dobM5OrderBlocks

Task: `dobentrym1cases-m5-ob-liste-ber-dobm5orderblocks` (trading-monitor)

## Wortlaut → Verständnis → Ergänzung

| Wortlaut | Verständnis | Ergänzung |
|---|---|---|
| „Ja, umstellen“ (Philip, 16.12.2026, laut Task) | `dobEntryM1Zones` ruft `dobM5OrderBlocks(input.m5Candles,row.instrument)`; Importe `detectOrderBlocks` und `obMinimum` raus | Die Zonen tragen zusätzlich `recognizedAt`; das Zeichnen (`OrderBlockPrimitive`) liest das Feld nicht. `scripts/dobPoiMeasurement.mjs` bleibt. |

## Wiederverwendet

- `dobM5OrderBlocks` in `src/doubleOrderBlocks.js`
- `doubleOrderBlockInput` in `src/doubleOrderBlockInput.js` (unverändert)

## Neu gebaut

Nichts im Produktcode. Ein zusätzlicher Test für `dobEntryM1Zones` (bisher ungetestet).

## Handbuch-Regeln

Keine Fachregel berührt: gleiche OB-Erkennung, gleiche Parameter, gleiche Eingabe.

## Abnahme

- Positiv: `dobEntryM1Zones` findet zu einem Paar aus einer Tages-Fixture OB1 und OB2 mit denselben Grenzen wie der Detektor.
- Negativ: gleiche Startzeiten, Gegenrichtung: beide Zonen `null`.
- Test vor der Umstellung geschrieben und grün (Charakterisierung), danach unverändert grün.
- Bestehende Tests unverändert; volle Suite + typecheck vor dem Push; CI grün.

## Laufzeit

entfällt (kein Lauf, keine Messung)

Freigabe: 2026-12-16 Mainchat — Plan ok (Umstellung auf dobM5OrderBlocks, Charakterisierungstest positiv + Gegenrichtung, dobPoiMeasurement.mjs bleibt).
