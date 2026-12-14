// Trade-Setup 3.0, Setup „LQ-Sweep + DOB“: welche Zeilen der Suche (src/tradeSetup3LqSweep.js) Trades sind. Rein, ohne Lib-Import, damit
// auch der Bericht (analysis/ts3-jahressuche/ts3LqBericht.mjs, ohne Vite) dieselbe Auswahl benutzt.
import { dobEntryKey, dobBackOb2 } from './dobEntryKey.js';

// Treffer = alle Bedingungen von tradeSetup3LqSweep; ein Entry = ein Trade (src/dobEntryKey.js: bei verschiedenem SL bleibt der
// hintere OB). treffer: eigene Lesart für Messungen im Bericht.
// Ein DOB trägt einen Entry, den ersten: „vom DOB aus gucken wir nach einem Entry“. Der Lauf führt den Trade unter der Paar-ID
// (setup_id), ein zweiter Entry am selben Paar hätte dort keinen eigenen Platz.
export function tradeSetup3LqSweepTrades(rows, treffer = r => r.treffer) {
  const jeEntry = new Map(), paare = new Set(), paar = r => `${r.direction}:${r.ob1?.startTime}:${r.ob2?.startTime}`;
  for (const r of rows.filter(treffer).sort((a, b) => a.entryTime - b.entryTime)) jeEntry.set(dobEntryKey(r), [...(jeEntry.get(dobEntryKey(r)) ?? []), r]);
  return [...jeEntry.values()].flatMap(liste => {
    const frei = liste.filter(r => !paare.has(paar(r)));
    for (const r of frei) if (r.ob1) paare.add(paar(r));
    return frei.length ? [frei.reduce(dobBackOb2)] : [];
  });
}
