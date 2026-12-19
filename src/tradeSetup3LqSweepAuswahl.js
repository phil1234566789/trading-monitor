// Trade-Setup 3.0, Setup „LQ-Sweep + DOB“: welche Zeilen der Suche (src/tradeSetup3LqSweep.js) Trades sind. Rein, ohne Lib-Import, damit
// auch der Bericht (analysis/ts3-jahressuche/ts3LqBericht.mjs, ohne Vite) dieselbe Auswahl benutzt.
import { dobPaarKey, ersterEntryJeDob } from './tradeSetup3Auswahl.js';

// Treffer = alle Bedingungen von tradeSetup3LqSweep; ein Entry = ein Trade (src/dobEntryKey.js: bei verschiedenem SL bleibt der
// hintere OB), je DOB der erste (ersterEntryJeDob). treffer: eigene Lesart für Messungen im Bericht.
export const tradeSetup3LqSweepTrades = (rows, treffer = r => r.treffer) => ersterEntryJeDob(rows.filter(treffer), r => (r.ob1 ? [dobPaarKey(r, r.ob1)] : []));
