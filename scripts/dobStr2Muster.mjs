// Findet in einem v4-Dump (dobTradeSetupsFill.mjs --dump) die Trades mit demselben Struktur-2.0-Muster wie ein Beispiel-Entry:
// gleiche Phase je Ebene, Trend-Richtung relativ zur Trade-Richtung (mit/gegen) gleich, also gespiegelt für die andere Richtung.
// Aufruf: node scripts/dobStr2Muster.mjs <dump.json> <setup_id des Beispiels>
import fs from 'node:fs';
import { dobRunTradeChartUrl } from '../src/dobAlarm.js';
const [dump, beispielId] = process.argv.slice(2);
const rows = JSON.parse(fs.readFileSync(dump, 'utf8'));
const tfs = ['str2_h4', 'str2_h1', 'str2_m5'];
const muster = r => tfs.map(k => { const e = r.features[k];
  const rel = e.richtung ? ((e.richtung === 'up') === (r.direction === 'long') ? 'mit' : 'gegen') : '–';
  return `${e.phase}/${rel}`; }).join(' · ');
const bsp = rows.find(r => r.setup_id === beispielId);
if (!bsp) throw new Error(`Beispiel ${beispielId} nicht im Dump`);
const m = muster(bsp);
const berlin = s => new Date(s * 1000).toLocaleString('de-DE', { timeZone: 'Europe/Berlin', dateStyle: 'short', timeStyle: 'short' });
const treffer = rows.filter(r => muster(r) === m).sort((a, b) => a.entry_time - b.entry_time);
console.log(`Muster ${m}: ${treffer.length} Trades`);
// Markdown-Tabelle für analysis/: Trade, Entry, Chart (mit Replay), Ergebnis, Etiketten.
const ja = b => (b ? 'ja' : 'nein');
console.log('| Trade | Entry (Berlin) | Chart | Ergebnis | max_r | wahrsch. Target M5 / 1H / 4H | lebende Short-LS M5 / 1H | M5-Trend-POI angetestet | M5-Regel würde Gegen-Target sperren |');
console.log('|---|---|---|---|---|---|---|---|---|');
for (const r of treffer) { const f = r.features;
  console.log(`| ${r.instrument === 'XAUUSD' ? 'XAU' : r.instrument} ${r.direction === 'long' ? 'Long' : 'Short'} | ${berlin(r.entry_time)} | [Chart](${dobRunTradeChartUrl(r)}) | ${r.outcome} | ${r.max_r} | `
    + `${f.str2_m5.wahrscheinlich} / ${f.str2_h1.wahrscheinlich} / ${f.str2_h4.wahrscheinlich} | ${f.str2_m5.ls_short} / ${f.str2_h1.ls_short} | ${ja(f.str2_m5.trend_poi?.gold)} | ${ja(f.str2_ctx.m5_topdown.sperre)} |`); }
// Häufigkeit aller Muster, damit die Größe der Gruppe einzuordnen ist.
const alle = Object.entries(Object.groupBy(rows, muster)).map(([k, v]) => [k, v.length]).sort((a, b) => b[1] - a[1]);
console.log('\nAlle Muster:'); for (const [k, n] of alle.slice(0, 15)) console.log(n, k);
