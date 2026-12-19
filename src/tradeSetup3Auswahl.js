// Trade-Setup 3.0: welche Entries der Suche (src/tradeSetup3.js) Trades sind. Rein, ohne Lib-Import, damit auch der Bericht
// (analysis/ts3-jahressuche/ts3Bericht.mjs, ohne Vite) dieselbe Auswahl benutzt.
import { dobEntryKey, dobBackOb2 } from './dobEntryKey.js';

// Mehrere offene OB2 zum selben OB1: nur der hintere zählt (Short der obere, Long der untere). Ein Entry bleibt, wenn ihn mindestens
// ein tragendes Paar behält; `rear` je Konkurrent kommt aus der DOB-Erkennung (secondCompetitors).
export const ts3HintererOb2 = entry => entry.ob1.some(o => !o.andere.some(c => c.rear));
// Ein Entry = ein Trade (src/dobEntryKey.js): tragen zwei OB2 dieselbe Engulfing, bleibt der hintere.
export const ts3EinEntryEinTrade = list => { const m = new Map(); for (const t of list) { const k = dobEntryKey(t), o = m.get(k); m.set(k, o ? dobBackOb2(o, t) : t); } return [...m.values()]; };
// Ein DOB trägt einen Entry, den ersten: Ein Entry am OB nach OB2 (entryOb) fällt weg, wenn eines seiner Paare schon einen Trade hatte.
const paare = t => t.ob1.map(o => `${t.direction}:${o.startTime}:${t.ob2.startTime}`);
// rows: Entries der Suche mit den Feldern von tradeSetup3 (treffer = alle Bedingungen).
export function tradeSetup3Trades(rows) {
  const vergeben = new Set();
  return ts3EinEntryEinTrade(rows.filter(ts3HintererOb2)).filter(r => r.treffer).sort((a, b) => a.entryTime - b.entryTime)
    .filter(t => { if (t.entryOb && paare(t).some(p => vergeben.has(p))) return false; if (t.ob2) paare(t).forEach(p => vergeben.add(p)); return true; });
}
