// Trade-Setup 3.0, Setup „LQ-Sweep + DOB“: Jahressuche nach dem Mustertrade (Gold-Short 14.12.2026, Entry 15:50), Short und Long.
// Schreibt je Lauf .debug/<--dir, Standard ts3-lq-v6>/<symbol>-<von>-<bis>.json (ts3-lq = Rohdaten von Lauf v5, nicht überschreiben) (alle Entries, deren DOB einen Sweep im Trend als OB1-Retest hat, mit allen
// Bedingungen); ts3LqBericht.mjs baut daraus Kennzahlen und Tabelle. Zwei Hälften parallel: --von 2026-01 --bis 2026-06 und 2026-07/12.
import fs from 'node:fs/promises';
import path from 'node:path';
import { ladeTs3, root } from './ts3Laden.mjs';
import { ts3Kern } from './ts3Kern.mjs';

const flag = (name, def) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : def);
const SYMBOL = flag('--symbol', 'XAUUSD'), VON = flag('--von', '2026-01'), BIS = flag('--bis', '2026-12');
const ctx = await ladeTs3(SYMBOL), k = ts3Kern({ symbol: SYMBOL, ...ctx });
const { tradeSetup3LqSweepEntries } = await ctx.server.ssrLoadModule('/src/tradeSetup3LqSweep.js');
const monat = s => ctx.berlin.berlinDateStrFor(s).slice(0, 7);
const enden = k.sessionEnden(0).filter(e => monat(e - 60) >= VON && monat(e - 60) <= BIS);
const zaehler = { sessions: enden.length, m5Obs: 0, mitEngulfing: 0 }, rows = [];
let letzter = null;
for (const at of enden) {
  const s = tradeSetup3LqSweepEntries(k, SYMBOL, at);
  zaehler.m5Obs += s.obs; zaehler.mitEngulfing += s.mitEngulfing; rows.push(...s.rows);
  if (monat(at - 60) !== letzter) { letzter = monat(at - 60); console.error(`${SYMBOL} ${letzter} läuft · ${rows.length} Zeilen bisher`); }
}
const out = path.join(root, '.debug', flag('--dir', 'ts3-lq-v6'));
await fs.mkdir(out, { recursive: true });
await fs.writeFile(path.join(out, `${SYMBOL}-${VON}-${BIS}.json`), JSON.stringify({ symbol: SYMBOL, von: VON, bis: BIS, dataEnd: k.dataEnd, zaehler, rows }));
console.error(`fertig: ${JSON.stringify(zaehler)} · ${rows.length} Zeilen`);
await ctx.server.close();
process.exit(0);
