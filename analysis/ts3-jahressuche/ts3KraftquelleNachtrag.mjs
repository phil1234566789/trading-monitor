// Trägt in die Rohdateien von ts3Suche.mjs die Kraftquellen-Felder nach (Tod der Kraftquelle, retestPivotTod), ohne das Jahr neu zu
// rechnen: nur Zeilen mit lebendem 1H-OB-Retest werden neu geprüft, alle anderen haben keine Kraftquelle, die sterben könnte.
// Aufruf: node analysis/ts3-jahressuche/ts3KraftquelleNachtrag.mjs [--symbol XAUUSD]
import fs from 'node:fs';
import path from 'node:path';
import { ladeTs3, root } from './ts3Laden.mjs';
import { ts3Kern } from './ts3Kern.mjs';

const SYMBOL = process.argv.includes('--symbol') ? process.argv[process.argv.indexOf('--symbol') + 1] : 'XAUUSD';
const ctx = await ladeTs3(SYMBOL), k = ts3Kern({ symbol: SYMBOL, ...ctx }), dir = path.join(root, '.debug', 'ts3');
for (const f of fs.readdirSync(dir).filter(f => f.startsWith(`${SYMBOL}-`))) {
  const teil = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), offen = teil.rows.filter(r => r.boxen.length);
  let n = 0;
  for (const r of offen) {
    const p = k.pruefe(k.kette(r.entryTime), r.entryTime, r.direction, r.entryPrice, r);
    if (JSON.stringify(p.ok) !== JSON.stringify(r.ok)) throw new Error(`Bedingungen weichen ab: ${r.entryTime}`);
    Object.assign(r, k.kraftFelder(p), { ok: p.ok, okOhneTod: p.okOhneTod, treffer: p.treffer });
    if (++n % 50 === 0) console.error(`${f}: ${n}/${offen.length}`);
  }
  fs.writeFileSync(path.join(dir, f), JSON.stringify(teil));
  console.log(`${f}: ${offen.length} von ${teil.rows.length} Zeilen nachgetragen`);
}
await ctx.server.close();
