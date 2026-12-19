// Trade-Setup 3.0: welche Entries der Suche (src/tradeSetup3.js) Trades sind. Rein, ohne Lib-Import, damit auch der Bericht
// (analysis/ts3-jahressuche/ts3Bericht.mjs, ohne Vite) dieselbe Auswahl benutzt.
import { dobEntryKey, dobBackOb2 } from './dobEntryKey.js';

// Mehrere offene OB2 zum selben OB1: nur der hintere zählt (Short der obere, Long der untere). Ein Entry bleibt, wenn ihn mindestens
// ein tragendes Paar behält; `rear` je Konkurrent kommt aus der DOB-Erkennung (secondCompetitors).
export const ts3HintererOb2 = entry => entry.ob1.some(o => !o.andere.some(c => c.rear));
// Ein Entry = ein Trade (src/dobEntryKey.js): tragen zwei OB2 dieselbe Engulfing, bleibt der hintere.
export const ts3EinEntryEinTrade = list => { const m = new Map(); for (const t of list) { const k = dobEntryKey(t), o = m.get(k); m.set(k, o ? dobBackOb2(o, t) : t); } return [...m.values()]; };
// Ein DOB trägt einen Entry, den ersten: „vom DOB aus gucken wir nach einem Entry“. Der Lauf führt den Trade unter der Paar-ID (setup_id), ein
// zweiter Entry am selben Paar hätte dort keinen eigenen Platz. rows: nur Treffer (sonst verdrängt eine Zeile, die nicht trägt, den Trade mit
// derselben Engulfing); paareVon(r) = Schlüssel der DOB-Paare der Zeile.
export function ersterEntryJeDob(rows, paareVon) {
  const jeEntry = new Map(), vergeben = new Set();
  for (const r of [...rows].sort((a, b) => a.entryTime - b.entryTime)) jeEntry.set(dobEntryKey(r), [...(jeEntry.get(dobEntryKey(r)) ?? []), r]);
  return [...jeEntry.values()].flatMap(liste => {
    const frei = liste.filter(r => !paareVon(r).some(p => vergeben.has(p)));
    for (const r of frei) for (const p of paareVon(r)) vergeben.add(p);
    return frei.length ? [frei.reduce(dobBackOb2)] : [];
  });
}
export const dobPaarKey = (r, ob1) => `${r.direction}:${ob1.startTime}:${r.ob2?.startTime}`;
// rows: Entries der Suche mit den Feldern von tradeSetup3 (treffer = alle Bedingungen).
export const tradeSetup3Trades = rows => ersterEntryJeDob(rows.filter(r => ts3HintererOb2(r) && r.treffer), r => r.ob1.map(o => dobPaarKey(r, o)));
