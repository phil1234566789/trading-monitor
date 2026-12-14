// Trade-Setup 3.0: welche Entries der Suche (src/tradeSetup3.js) Trades sind. Rein, ohne Lib-Import, damit auch der Bericht
// (analysis/ts3-jahressuche/ts3Bericht.mjs, ohne Vite) dieselbe Auswahl benutzt.
import { dobEntryKey, dobBackOb2 } from './dobEntryKey.js';

// Mehrere offene OB2 zum selben OB1: nur der hintere zählt (Short der obere, Long der untere). Ein Entry bleibt, wenn ihn mindestens
// ein tragendes Paar behält; `rear` je Konkurrent kommt aus der DOB-Erkennung (secondCompetitors).
export const ts3HintererOb2 = entry => entry.ob1.some(o => !o.andere.some(c => c.rear));
// Ein Entry = ein Trade (src/dobEntryKey.js): tragen zwei OB2 dieselbe Engulfing, bleibt der hintere.
export const ts3EinEntryEinTrade = list => { const m = new Map(); for (const t of list) { const k = dobEntryKey(t), o = m.get(k); m.set(k, o ? dobBackOb2(o, t) : t); } return [...m.values()]; };
// rows: Entries der Suche mit den Feldern von tradeSetup3 (treffer = alle acht Bedingungen).
export const tradeSetup3Trades = rows => ts3EinEntryEinTrade(rows.filter(ts3HintererOb2)).filter(r => r.treffer);
