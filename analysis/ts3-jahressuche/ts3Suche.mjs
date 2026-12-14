// Trade-Setup 3.0: Jahressuche nach dem Mustertrade (Gold-Short 12.11.2026) über alle DOB-Entries eines Instruments, Short und Long.
// Schreibt je Lauf eine Rohdatei .debug/ts3/<symbol>-<von>-<bis>.json (alle DOB-Entries mit Bedingungen); ts3Bericht.mjs baut daraus
// Trichter, Kennzahlen und Tabelle. Zwei Hälften parallel: --von 2026-01 --bis 2026-06 und --von 2026-07 --bis 2026-12.
import fs from 'node:fs/promises';
import path from 'node:path';
import { ladeTs3, root } from './ts3Laden.mjs';
import { ts3Kern } from './ts3Kern.mjs';

const flag = (name, def) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : def);
const SYMBOL = flag('--symbol', 'XAUUSD'), VON = flag('--von', '2026-01'), BIS = flag('--bis', '2026-12');
const ctx = await ladeTs3(SYMBOL), k = ts3Kern({ symbol: SYMBOL, ...ctx });
const monat = s => ctx.berlin.berlinDateStrFor(s).slice(0, 7);
const enden = k.sessionEnden(0).filter(e => monat(e - 60) >= VON && monat(e - 60) <= BIS);
const zaehler = { sessions: enden.length, m5Obs: 0, mitEngulfing: 0, dobEntries: 0 }, rows = [];
let letzter = null;
for (const at of enden) {
  const s = k.sessionEntries(at);
  zaehler.m5Obs += s.obs; zaehler.mitEngulfing += s.mitEngulfing; zaehler.dobEntries += s.entries.length;
  // Ohne Dedup und ohne OB2-Auswahl: der Bericht rechnet daraus jede Auswahl-Variante (alle / hinterer OB2 / OB2 mit BOS).
  for (const e of s.entries) {
    const chain = k.kette(e.entryTime), p = k.pruefe(chain, e.entryTime, e.direction, e.entryPrice);
    e.ob2Bos = k.bosDerKerze(chain, e.ob2.startTime, e.direction, e.entryTime);
    for (const o of e.ob1) for (const c of o.andere) c.bos = !!k.bosDerKerze(chain, c.startTime, e.direction, e.entryTime);
    const { m5BosListe, boxen, quelle, m5Start, ...rest } = p;
    rows.push({ ...e, ...rest, m5Start, boxen: boxen.map(z => ({ startTime: z.startTime, retestZeit: z.retestZeit, top: z.top, bottom: z.bottom })),
      quelle: quelle && { startTime: quelle.startTime, retestZeit: quelle.retestZeit, top: quelle.top, bottom: quelle.bottom },
      m5BosZeiten: m5BosListe.map(b => b.zeit),
      // Ausgänge nur für Treffer und Fast-Treffer nötig, aber billig: für alle, damit der Bericht jede Lockerung nachrechnen kann.
      r2: k.ausgang(e), zuExtrem: k.zuTarget(e, p.h1Extrem), zuProtected: k.zuTarget(e, p.h1Protected), zuAnalyseTarget: k.zuTarget(e, p.h1Target) });
  }
  if (monat(at - 60) !== letzter) { letzter = monat(at - 60); console.error(`${SYMBOL} ${letzter} läuft · ${rows.length} DOB-Entries bisher`); }
}
const out = path.join(root, '.debug', 'ts3');
await fs.mkdir(out, { recursive: true });
await fs.writeFile(path.join(out, `${SYMBOL}-${VON}-${BIS}.json`), JSON.stringify({ symbol: SYMBOL, von: VON, bis: BIS, dataEnd: k.dataEnd, zaehler, rows }));
console.error(`fertig: ${JSON.stringify(zaehler)}`);
await ctx.server.close();
