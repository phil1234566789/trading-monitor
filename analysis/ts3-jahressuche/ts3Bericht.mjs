// Bericht zur Trade-Setup-3.0-Jahressuche aus den Rohdateien von ts3Suche.mjs: Trichter, Winrate/Max-DD/ΣR, Treffertabelle als
// Markdown und CSV in analysis/ts3-jahressuche/. Aufruf: node analysis/ts3-jahressuche/ts3Bericht.mjs [--symbol XAUUSD]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(dir, '../..');
const SYMBOL = process.argv.includes('--symbol') ? process.argv[process.argv.indexOf('--symbol') + 1] : 'XAUUSD';
const teile = fs.readdirSync(path.join(root, '.debug', 'ts3')).filter(f => f.startsWith(`${SYMBOL}-`)).sort()
  .map(f => JSON.parse(fs.readFileSync(path.join(root, '.debug', 'ts3', f), 'utf8')));
const rows = teile.flatMap(t => t.rows).sort((a, b) => a.entryTime - b.entryTime);
const zaehler = teile.reduce((a, t) => Object.fromEntries(Object.keys(t.zaehler).map(k => [k, (a[k] ?? 0) + t.zaehler[k]])), {});

// Reihenfolge und Wortlaut wie im Brain-Task (M5-Analyse 1–4, H1-Analyse 5–8).
const BED = [['m5Swing', '1 · M5 Swing-Schenkel in Trade-Richtung'], ['m5Intern', '2 · M5 interner Schenkel in Trade-Richtung'],
  ['m5Bos', '3 · mind. ein interner M5-BOS in Trade-Richtung, nicht aufgehoben'], ['m5AusH1Box', '4 · interner M5-Schenkel beginnt in der H1-Box'],
  ['h1Retest', '5 · H1: lebender 1H-OB-Retest in Trade-Richtung'], ['h1Target', '6 · H1 hat ein Target (Trend-Extrem oder Protected)'],
  ['h1Swing', '7 · H1 Swing-Schenkel in Trade-Richtung'], ['h1Intern', '8 · H1 interner Schenkel in Trade-Richtung']];
const alle = (r, ohne) => BED.every(([k]) => k === ohne || r.ok[k]);
const treffer = rows.filter(r => alle(r));

function kennzahlen(list, status = r => r.r2.status, gewinnR = () => 2) {
  const w = list.filter(r => status(r) === 'success'), l = list.filter(r => status(r) === 'loss');
  let sum = 0, peak = 0, dd = 0;
  for (const r of list) { sum += status(r) === 'success' ? gewinnR(r) : status(r) === 'loss' ? -1 : 0; peak = Math.max(peak, sum); dd = Math.max(dd, peak - sum); }
  return { n: list.length, win: w.length, loss: l.length, sonst: list.length - w.length - l.length,
    wr: w.length + l.length ? `${(w.length / (w.length + l.length) * 100).toFixed(1)} %` : '–', maxDd: `${dd.toFixed(1)} R`, sumR: `${sum >= 0 ? '+' : ''}${sum.toFixed(1)} R` };
}
const zeile = (name, k) => `| ${name} | ${k.n} | ${k.win} | ${k.loss} | ${k.sonst} | ${k.wr} | ${k.maxDd} | ${k.sumR} |`;
const KOPF = '| Gruppe | Trades | Win | Loss | offen/unklar | Winrate | Max-DD | ΣR |\n|---|---|---|---|---|---|---|---|';

const berlin = (s, o) => new Date(s * 1000).toLocaleString('de-DE', { timeZone: 'Europe/Berlin', ...o });
const datum = s => berlin(s, { dateStyle: 'medium' }), uhr = s => berlin(s, { hour: '2-digit', minute: '2-digit' });
const preis = p => (p == null ? '–' : p.toFixed(2));
// Replay eine M5-Kerze nach der Entry-Kerze, damit die Entry-Kerze geschlossen im Bild steht (wie der Link des Mustertrades im Brain-Task).
const link = r => `https://phil1234566789.github.io/trading-monitor/#/?instrument=${SYMBOL}&bar=5m&replay=${(Math.floor(r.entryTime / 300) + 2) * 300}`;
const ERG = { success: 'Win +2R', loss: 'Loss −1R', open: 'offen', ambiguous: 'unklar (SL und TP in einer M1)', unknown: 'unbekannt (Datenlücke)' };
const ZIEL = { success: 'ja', loss: 'nein', open: 'offen', ambiguous: 'unklar', unknown: 'unbekannt' };
const ziel = z => (z ? `${ZIEL[z.status]} (${z.r.toFixed(1)}R)` : 'kein Level');
const rel = (richtung, r) => (richtung ? ((richtung === 'up') === (r.direction === 'long') ? 'mit' : 'gegen') : '–');
const h4 = r => `${r.h4Phase ?? '–'} (${rel(r.h4Richtung, r)}) · intern ${r.h4Intern ?? '–'} (${rel(r.h4Intern, r)})`;
const asset = SYMBOL === 'XAUUSD' ? 'XAU' : SYMBOL;
const spalten = r => ({ Datum: datum(r.entryTime), Asset: asset, Richtung: r.direction === 'long' ? 'Long' : 'Short', 'Entry-Zeit (Berlin)': uhr(r.entryTime),
  Entry: preis(r.entryPrice), SL: preis(r.stopPrice), 'Ergebnis (TP 2R)': ERG[r.r2.status], 'H1 Trend-Extrem vor SL': ziel(r.zuExtrem),
  'H1 Protected vor SL': ziel(r.zuProtected), 'interne M5-BOS vor Entry': r.m5Bos, 'H4-Stand (nur Merkmal)': h4(r), Chart: link(r) });

// Trichter: der Reihe nach und je Bedingung allein (wie viele DOB-Entries sie für sich bestehen).
let rest = rows;
const trichter = BED.map(([k, name]) => { const vor = rest.length; rest = rest.filter(r => r.ok[k]); return { name, raus: vor - rest.length, bleibt: rest.length, allein: rows.filter(r => r.ok[k]).length }; });

const von = datum(rows[0].entryTime), bis = datum(Math.max(...teile.map(t => t.dataEnd)) - 60);
const md = [];
md.push(`# Trade-Setup 3.0 · Jahressuche ${asset} 2026`, '',
  `Suche nach dem Mustertrade Gold-Short 12.11.2026 (Entry 14:09), Short und Long gespiegelt. Daten ${von} bis ${bis}. Reine Messung, kausal: jede Bedingung mit Stand am Entry.`, '',
  '## Ergebnis (TP 2R, SL ferne Kante des M5-OB)', '', KOPF, zeile('**alle Treffer**', kennzahlen(treffer)),
  zeile('Short', kennzahlen(treffer.filter(r => r.direction === 'short'))), zeile('Long', kennzahlen(treffer.filter(r => r.direction === 'long'))),
  zeile('genau 1 interner M5-BOS', kennzahlen(treffer.filter(r => r.m5Bos === 1))), zeile('2 und mehr interne M5-BOS', kennzahlen(treffer.filter(r => r.m5Bos >= 2))),
  zeile('H4 Swing mit Trade', kennzahlen(treffer.filter(r => rel(r.h4Richtung, r) === 'mit'))), zeile('H4 Swing gegen Trade / ohne', kennzahlen(treffer.filter(r => rel(r.h4Richtung, r) !== 'mit'))), '',
  'Winrate = Win / (Win + Loss). Max-DD und ΣR in Entry-Reihenfolge, Win +2R, Loss −1R; offen/unklar zählt 0.', '',
  '## H1-Target vor dem SL erreicht (Mitmessung, kein Filter)', '', '| Level | Treffer mit Level | vor SL erreicht | SL zuerst | offen/unklar | Quote |', '|---|---|---|---|---|---|');
for (const [name, f] of [['Trend-Extrem (Downtrend.low / Uptrend.high)', 'zuExtrem'], ['Protected der Gegenseite', 'zuProtected'], ['Target der H1 Analyse (Short-/Long-Target)', 'zuAnalyseTarget']]) {
  const mit = treffer.filter(r => r[f]), k = kennzahlen(mit, r => r[f].status);
  md.push(`| ${name} | ${mit.length} | ${k.win} | ${k.loss} | ${k.sonst} | ${k.wr} |`);
}
md.push('', '## Trichter', '', '| Stufe | fällt heraus | bleibt | besteht die Bedingung für sich |', '|---|---|---|---|',
  `| M5-OBs in ${zaehler.sessions} Sessions | | ${zaehler.m5Obs} | |`,
  `| mit M1-Engulfing-Entry (Finder d) | ${zaehler.m5Obs - zaehler.mitEngulfing} | ${zaehler.mitEngulfing} | |`,
  `| OB ist zum Entry OB2 eines DOB | ${zaehler.mitEngulfing - zaehler.dobEntries} | ${zaehler.dobEntries} | |`,
  `| ein Entry = ein Trade (gleiche Engulfing, mehrere OB2) | ${zaehler.dobEntries - rows.length} | ${rows.length} | |`,
  ...trichter.map(t => `| ${t.name} | ${t.raus} | ${t.bleibt} | ${t.allein} von ${rows.length} |`), '',
  '## Was passiert, wenn eine Bedingung wegfällt', '', KOPF, ...BED.map(([k, name]) => zeile(`ohne ${name}`, kennzahlen(rows.filter(r => alle(r, k))))),
  zeile('Bedingung 6 stattdessen: Target der H1 Analyse', kennzahlen(rows.filter(r => alle(r, 'h1Target') && r.h1Target != null))),
  zeile('zum Vergleich: alle DOB-Entries mit Engulfing', kennzahlen(rows)), '',
  '## Lesarten (so gerechnet)', '',
  '- DOB: der M5-OB mit der Engulfing ist zum Entry OB2 eines Paars der DOB-Erkennung (OB1 hat reagiert und hält bis zum Entry). Die M1-FVG-Reaktion an OB2, die das dobSetup verlangt, ersetzt die Engulfing; sie kommt oft erst nach dem Entry.',
  '- Swing-Schenkel = Trend der M5/H1 Analyse, interner Schenkel = intern-Zickzack. Bedingung 4: Startpreis des internen M5-Schenkels liegt in einer lebenden 1H-OB-Retest-Box, Start nicht vor dem Retest. Damit sind 5 und 7 schon erfüllt (Trichter dort 0).',
  '- Bedingung 6: Trend-Extrem oder ungebrochenes Protected der Gegenseite jenseits des Entrys (die Target-Arten des Mustertrades).',
  '- Stand je Entry: Struktur 2.0 neu aus den Kerzen bis zum Entry gebaut (Pane-Fenster wie der Chart im Replay); H1 kennt nur geschlossene H1-Kerzen.',
  '- Gegenprobe (ts3Gegenprobe.mjs): alle Kerzen am Entry abgeschnitten, alle Treffer kommen identisch heraus.',
  '- Mehrere Treffer am selben Tag sind einzelne Trades (eigener OB2, eigener Entry); keine Entry-Sperre 22–02 Uhr.', '',
  `## Treffer (${treffer.length})`, '');
const tab = treffer.map(spalten), kopf = Object.keys(tab[0] ?? spalten(rows[0]));
md.push(`| ${kopf.join(' | ')} |`, `|${kopf.map(() => '---').join('|')}|`, ...tab.map(t => `| ${kopf.map(k => (k === 'Chart' ? `[Chart](${t[k]})` : t[k])).join(' | ')} |`), '');

fs.writeFileSync(path.join(dir, `treffer-${SYMBOL.toLowerCase()}-2026.md`), md.join('\n'));
fs.writeFileSync(path.join(dir, `treffer-${SYMBOL.toLowerCase()}-2026.csv`), [kopf.join(';'), ...tab.map(t => kopf.map(k => t[k]).join(';'))].join('\n') + '\n');
console.log(md.join('\n'));
