// Bericht zur Trade-Setup-3.0-Jahressuche aus den Rohdateien von ts3Suche.mjs: Trichter, Winrate/Max-DD/ΣR, Treffertabelle als
// Markdown und CSV in analysis/ts3-jahressuche/. Aufruf: node analysis/ts3-jahressuche/ts3Bericht.mjs [--symbol XAUUSD]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dobEntryKey, dobBackOb2 } from '../../src/dobEntryKey.js';

const dir = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(dir, '../..');
const SYMBOL = process.argv.includes('--symbol') ? process.argv[process.argv.indexOf('--symbol') + 1] : 'XAUUSD';
const teile = fs.readdirSync(path.join(root, '.debug', 'ts3')).filter(f => f.startsWith(`${SYMBOL}-`)).sort()
  .map(f => JSON.parse(fs.readFileSync(path.join(root, '.debug', 'ts3', f), 'utf8')));
const roh = teile.flatMap(t => t.rows).sort((a, b) => a.entryTime - b.entryTime);
// Kraftquelle stirbt, sobald das Pivot des M5-Schenkels in die 1H-Box überboten wird (retestPivotTod, Bruch per Docht): Bedingung 4/5
// zählen nur lebende 1H-OB-Retests. okOhneTod/quelleOhneTod behalten den Stand ohne die Regel für den Vergleich.
const TOD = 'docht', lebt = (z, m) => z.tod?.[m].totAb == null;
for (const r of roh) {
  r.okOhneTod = r.ok; r.quelleOhneTod = r.quelle; r.quelle = r.quelleMit?.[TOD] ?? null;
  r.ok = { ...r.ok, m5AusH1Box: !!r.quelle, h1Retest: r.boxen.some(z => lebt(z, TOD)) };
}
// OB2-Auswahl, wenn ein OB1 mehrere offene OB2-Kandidaten hat (ob1[].andere aus der DOB-Erkennung). Ein Entry zählt, wenn ihn mindestens
// ein tragendes Paar behält. (a) Philips Pins: nur der hintere OB2 (Short der obere, Long der untere). (b) Philips Tipp: der OB2, dessen
// Kerze einen internen M5-BOS auslöst; lösen mehrere aus, der hintere davon, löst keiner aus, gilt (a).
const AUSWAHL = {
  alle: () => true,
  a: o => !o.andere.some(c => c.rear),
  b: (o, r) => (r.ob2Bos ? !o.andere.some(c => c.rear && c.bos) : !o.andere.some(c => c.bos) && !o.andere.some(c => c.rear)) };
// Ein Entry = ein Trade (src/dobEntryKey.js): tragen mehrere OB2 dieselbe Engulfing, bleibt der hintere.
const eindeutig = list => { const m = new Map(); for (const t of list) { const k = dobEntryKey(t), o = m.get(k); m.set(k, o ? dobBackOb2(o, t) : t); } return [...m.values()]; };
const gewaehlt = v => roh.filter(r => r.ob1.some(o => AUSWAHL[v](o, r)));
const variante = v => eindeutig(gewaehlt(v));
const rows = variante('a');
const zaehler = teile.reduce((a, t) => Object.fromEntries(Object.keys(t.zaehler).map(k => [k, (a[k] ?? 0) + t.zaehler[k]])), {});

// Reihenfolge und Wortlaut wie im Brain-Task (M5-Analyse 1–4, H1-Analyse 5–8).
const BED = [['m5Swing', '1 · M5 Swing-Schenkel in Trade-Richtung'], ['m5Intern', '2 · M5 interner Schenkel in Trade-Richtung'],
  ['m5Bos', '3 · mind. ein interner M5-BOS in Trade-Richtung, nicht aufgehoben'], ['m5AusH1Box', '4 · interner M5-Schenkel beginnt in der H1-Box'],
  ['h1Retest', '5 · H1: lebender 1H-OB-Retest in Trade-Richtung'], ['h1Target', '6 · H1 hat ein Target (Trend-Extrem oder Protected)'],
  ['h1Swing', '7 · H1 Swing-Schenkel in Trade-Richtung'], ['h1Intern', '8 · H1 interner Schenkel in Trade-Richtung']];
const alle = (r, ohne) => BED.every(([k]) => k === ohne || r.ok[k]);
const treffer = rows.filter(r => alle(r));
// Treffer je Stand der Kraftquellen-Regel: 'ohne' | 'docht' | 'schluss' (Bedingung 5 folgt aus 4).
const trefferMit = (r, m) => BED.every(([k]) => k === 'm5AusH1Box' || k === 'h1Retest' || r.ok[k]) && (m === 'ohne' ? r.okOhneTod.m5AusH1Box : !!r.quelleMit?.[m]);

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
const zeit = s => (s == null ? '–' : berlin(s, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }));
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
  Entry: preis(r.entryPrice), SL: preis(r.stopPrice), 'Ergebnis (TP 2R)': ERG[r.r2.status], 'OB2 löst M5-BOS aus': r.ob2Bos ? `ja (BOS-${r.ob2Bos.nr})` : 'nein', 'H1 Trend-Extrem vor SL': ziel(r.zuExtrem),
  'H1 Protected vor SL': ziel(r.zuProtected), 'interne M5-BOS vor Entry': r.m5Bos, 'H4-Stand (nur Merkmal)': h4(r),
  // Kraftquelle (Bedingung 4/5): der 1H-OB-Retest, in dessen Box der interne M5-Schenkel beginnt.
  '1H-OB Start': zeit(r.quelle?.startTime), '1H-OB Retest': zeit(r.quelle?.retestZeit), '1H-Box': r.quelle ? `${preis(r.quelle.bottom)}–${preis(r.quelle.top)}` : '–',
  'M5-Schenkel Start': r.m5Start ? `${zeit(r.m5Start.zeit)} @ ${preis(r.m5Start.preis)}` : '–', Chart: link(r) });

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
  `| mehrere OB2 zu einem OB1: nur der hintere | ${roh.length - gewaehlt('a').length} | ${gewaehlt('a').length} | |`,
  `| ein Entry = ein Trade (gleiche Engulfing, mehrere OB2) | ${gewaehlt('a').length - rows.length} | ${rows.length} | |`,
  ...trichter.map(t => `| ${t.name} | ${t.raus} | ${t.bleibt} | ${t.allein} von ${rows.length} |`), '',
  '## Was passiert, wenn eine Bedingung wegfällt', '', KOPF, ...BED.map(([k, name]) => zeile(`ohne ${name}`, kennzahlen(rows.filter(r => alle(r, k))))),
  zeile('Bedingung 6 stattdessen: Target der H1 Analyse', kennzahlen(rows.filter(r => alle(r, 'h1Target') && r.h1Target != null))),
  zeile('zum Vergleich: alle DOB-Entries mit Engulfing', kennzahlen(rows)), '',
  '## OB-Auswahl bei mehreren DOBs (gleiches OB1, mehrere offene OB2)', '', KOPF,
  ...[['alle', 'keine Auswahl (erster Lauf)'], ['a', '(a) hinterer OB2: Short der obere, Long der untere'], ['b', '(b) OB2, dessen Kerze den M5-BOS auslöst']]
    .flatMap(([v, name]) => [zeile(`Treffer · ${name}`, kennzahlen(variante(v).filter(r => alle(r)))), zeile(`alle DOB-Entries · ${name}`, kennzahlen(variante(v)))]), '',
  ...(() => {
    const konkurrenz = roh.filter(r => r.ob1.some(o => o.andere.length)), gleich = l => l.filter(r => r.ob1.some(o => AUSWAHL.a(o, r)) === r.ob1.some(o => AUSWAHL.b(o, r))).length;
    const kt = konkurrenz.filter(r => alle(r));
    return [`Entries mit Konkurrenz (mehrere offene OB2 zum selben OB1): ${konkurrenz.length} von ${roh.length}. (a) und (b) entscheiden bei ${gleich(konkurrenz)} davon gleich, bei ${konkurrenz.length - gleich(konkurrenz)} verschieden. Unter den Entries, die alle acht Bedingungen erfüllen: ${kt.length} mit Konkurrenz, ${gleich(kt)} gleich entschieden.`, ''];
  })(),
  '## Kraftquelle stirbt, sobald das Pivot des M5-Schenkels in die 1H-Box überboten wird', '', KOPF,
  ...[['alle', 'ohne OB2-Auswahl'], ['a', '(a) hinterer OB2']].flatMap(([v, name]) => [['ohne', 'ohne die Regel'], ['docht', 'Pivot per Docht überboten'], ['schluss', 'Pivot per Schlusskurs überboten']]
    .map(([m, regel]) => zeile(`${name} · ${regel}`, kennzahlen(variante(v).filter(r => trefferMit(r, m)))))), '',
  ...(() => {
    const paare = [...new Map(roh.flatMap(r => r.boxen.map(z => [`${r.entryTime}:${z.startTime}`, z]))).values()];
    const mitQuelle = rows.filter(r => r.quelleOhneTod), q = r => r.boxen.find(z => z.startTime === r.quelleOhneTod.startTime && z.retestZeit === r.quelleOhneTod.retestZeit);
    return [`Lebende 1H-OB-Retests in Trade-Richtung zum Entry (Entry × Box, alle DOB-Entries): ${paare.length}. Davon nach der Regel tot: ${paare.filter(z => !lebt(z, 'docht')).length} per Docht, ${paare.filter(z => !lebt(z, 'schluss')).length} per Schlusskurs; noch ohne Pivot in der Box: ${paare.filter(z => !z.tod?.docht.pivot).length}.`,
      `Mehrere Schenkel in die Box: von ${mitQuelle.length} DOB-Entries mit Kraftquelle (Auswahl a, ohne die Regel) hat die Box bei ${mitQuelle.filter(r => q(r)?.tod.docht.weitere > 0).length} weitere Schenkelenden nach dem ersten Pivot. Solange die Kraftquelle lebt, ist das erste Pivot das höchste (Short) bzw. tiefste (Long) in der Box, die Frage „welches Pivot gilt“ stellt sich nicht.`, ''];
  })(),
  '## Merkmal: Kerze des OB2 löst einen internen M5-BOS in Trade-Richtung aus', '', KOPF,
  zeile('Treffer · OB2 löst BOS aus', kennzahlen(treffer.filter(r => r.ob2Bos))), zeile('Treffer · löst keinen aus', kennzahlen(treffer.filter(r => !r.ob2Bos))),
  zeile('alle DOB-Entries · OB2 löst BOS aus', kennzahlen(rows.filter(r => r.ob2Bos))), zeile('alle DOB-Entries · löst keinen aus', kennzahlen(rows.filter(r => !r.ob2Bos))), '',
  'Gemessen auf der Auswahl (a). BOS = interner M5-BOS (intern-Zickzack), dessen Bruchkerze die Impulskerze des OB2 ist; XAU 12.11.: OB 05:25 → BOS-3 des Levels 05:10.', '',
  '## Lesarten (so gerechnet)', '',
  '- Mehrere OB2 zu einem OB1: es zählt nur der hintere (Short der obere, Long der untere), solange er beim Retest des vorderen noch offen ist (in der DOB-Erkennung als Option secondOrderBlock rear, Spec test/doubleOrderBlockRearSecond.test.js).',
  '- DOB: der M5-OB mit der Engulfing ist zum Entry OB2 eines Paars der DOB-Erkennung (OB1 hat reagiert und hält bis zum Entry). Die M1-FVG-Reaktion an OB2, die das dobSetup verlangt, ersetzt die Engulfing; sie kommt oft erst nach dem Entry.',
  '- Swing-Schenkel = Trend der M5/H1 Analyse, interner Schenkel = intern-Zickzack. Bedingung 4: Startpreis des internen M5-Schenkels liegt in einer lebenden 1H-OB-Retest-Box, Start nicht vor dem Retest. Damit sind 5 und 7 schon erfüllt (Trichter dort 0).',
  '- Kraftquelle stirbt (Lib: retestPivotTod, Option retestPivotBruch der Struktur-Analyse, Spec test/structure2RetestPivotTod.test.js): der interne M5-Schenkel, der in die 1H-Box läuft, endet in einem Pivot; überbietet ein Docht dieses Pivot, ist der 1H-OB-Retest als Kraftquelle tot und bleibt es. Pivot = Ende des ersten internen M5-Schenkels ab der Retest-Kerze, das in der Box liegt.',
  '- Bedingung 6: Trend-Extrem oder ungebrochenes Protected der Gegenseite jenseits des Entrys (die Target-Arten des Mustertrades).',
  '- Stand je Entry: Struktur 2.0 neu aus den Kerzen bis zum Entry gebaut (Pane-Fenster wie der Chart im Replay); H1 kennt nur geschlossene H1-Kerzen.',
  '- Gegenprobe (ts3Gegenprobe.mjs): alle Kerzen am Entry abgeschnitten, alle Treffer kommen identisch heraus.',
  '- Mehrere Treffer am selben Tag sind einzelne Trades (eigener OB2, eigener Entry); keine Entry-Sperre 22–02 Uhr.', '',
  `## Treffer (${treffer.length})`, '');
const tab = treffer.map(spalten), kopf = Object.keys(tab[0] ?? spalten(rows[0]));
md.push(`| ${kopf.join(' | ')} |`, `|${kopf.map(() => '---').join('|')}|`, ...tab.map(t => `| ${kopf.map(k => (k === 'Chart' ? `[Chart](${t[k]})` : t[k])).join(' | ')} |`), '');

// Vergleich mit dem ersten Lauf (vor der Regel „hinterer OB2“), falls dessen Rohdaten noch in .debug/ts3-lauf1 liegen.
const alt = path.join(root, '.debug', 'ts3-lauf1');
if (fs.existsSync(alt)) {
  const vorher = fs.readdirSync(alt).filter(f => f.startsWith(`${SYMBOL}-`)).flatMap(f => JSON.parse(fs.readFileSync(path.join(alt, f), 'utf8')).rows)
    .filter(r => BED.every(([k]) => r.ok[k])).sort((a, b) => a.entryTime - b.entryTime);
  const key = r => `${r.direction}:${r.entryTime}:${r.entryPrice}:${r.stopPrice}`, jetzt = new Set(treffer.map(key)), frueher = new Set(vorher.map(key));
  const kurz = r => `| ${datum(r.entryTime)} | ${r.direction === 'long' ? 'Long' : 'Short'} | ${uhr(r.entryTime)} | ${preis(r.entryPrice)} | ${preis(r.stopPrice)} | ${ERG[r.r2.status]} | [Chart](${link(r)}) |`;
  const KURZ = '| Datum | Richtung | Entry-Zeit (Berlin) | Entry | SL | Ergebnis (TP 2R) | Chart |\n|---|---|---|---|---|---|---|';
  const weg = vorher.filter(r => !jetzt.has(key(r))), neu = treffer.filter(r => !frueher.has(key(r)));
  // Treffer nur in Variante (b), damit sichtbar ist, was der BOS-Tipp anders wählt als (a).
  const tb = variante('b').filter(r => alle(r)), kb = new Set(tb.map(key));
  md.push(`## Unterschied (a) gegen (b) bei den Treffern`, '', `### Nur in (a) (${treffer.filter(r => !kb.has(key(r))).length})`, '', KURZ, ...treffer.filter(r => !kb.has(key(r))).map(kurz), '',
    `### Nur in (b) (${tb.filter(r => !jetzt.has(key(r))).length})`, '', KURZ, ...tb.filter(r => !jetzt.has(key(r))).map(kurz), '');
  md.push('## Änderung gegenüber dem ersten Lauf (ohne die Regeln „hinterer OB2“ und „Kraftquelle stirbt“)', '', KOPF, zeile('erster Lauf', kennzahlen(vorher)), zeile('jetzt', kennzahlen(treffer)), '',
    `### Weggefallen (${weg.length})`, '', KURZ, ...weg.map(kurz), '', `### Neu (${neu.length})`, '', KURZ, ...neu.map(kurz), '');
  // Was allein die Kraftquellen-Regel herausnimmt (ohne OB2-Auswahl = die Treffer des ersten Laufs), mit dem Pivot und seinem Tod.
  const wegTod = variante('alle').filter(r => trefferMit(r, 'ohne') && !trefferMit(r, TOD)), inA = new Set(rows.map(key));
  const todVon = r => r.boxen.find(z => z.startTime === r.quelleOhneTod.startTime && z.retestZeit === r.quelleOhneTod.retestZeit).tod;
  md.push(`## Durch die Regel „Kraftquelle stirbt“ weggefallen (${wegTod.length}, gegenüber ohne OB2-Auswahl)`, '',
    '| Datum | Richtung | Entry-Zeit (Berlin) | Ergebnis (TP 2R) | in Auswahl (a) | 1H-OB Start | Pivot | überboten (Docht) | per Schlusskurs | Chart |', '|---|---|---|---|---|---|---|---|---|---|',
    ...wegTod.map(r => { const t = todVon(r); return `| ${datum(r.entryTime)} | ${r.direction === 'long' ? 'Long' : 'Short'} | ${uhr(r.entryTime)} | ${ERG[r.r2.status]} | ${inA.has(key(r)) ? 'ja' : 'nein'} | ${zeit(r.quelleOhneTod.startTime)} | ${zeit(t.docht.pivot.zeit)} @ ${preis(t.docht.pivot.preis)} | ${zeit(t.docht.totAb - 300)} | ${t.schluss.totAb ? zeit(t.schluss.totAb - 300) : 'lebt noch'} | [Chart](${link(r)}) |`; }), '');
}
// DOB-Indikator im Chart (ts3DobSichtbar.mjs): mit Route d (engulfingRoute, im Indikator an) steht das Paar am Schluss der Engulfing
// (chart.mitD); nur mit a/b erst mit fertiger M1-FVG an OB2 (chart.amEntry). chart.spaeter = Minuten nach dem Entry, bis der Chart das Paar zeigt (geprüft bis 120).
if (roh.some(r => r.chart)) {
  const erst = variante('alle').filter(r => trefferMit(r, 'ohne')), sicht = r => (r.chart.amEntry ? 'ja' : 'nein'), wann = r => (r.chart.amEntry ? 'zum Entry' : r.chart.spaeter ? `binnen ${r.chart.spaeter} min` : 'nicht binnen 2 h');
  const gruppen = (name, l) => [zeile(`${name} · zum Entry sichtbar`, kennzahlen(l.filter(r => r.chart.amEntry))), zeile(`${name} · zum Entry nicht sichtbar`, kennzahlen(l.filter(r => !r.chart.amEntry))),
    zeile(`${name} · davon später sichtbar (binnen 2 h)`, kennzahlen(l.filter(r => !r.chart.amEntry && r.chart.spaeter))), zeile(`${name} · davon nie sichtbar (binnen 2 h)`, kennzahlen(l.filter(r => !r.chart.amEntry && !r.chart.spaeter)))];
  const jetzt17 = new Set(treffer.map(r => `${r.direction}:${r.entryTime}:${r.entryPrice}:${r.stopPrice}`));
  md.push('## Zeigt der DOB-Indikator im Chart das Paar zum Entry?', '', KOPF, ...gruppen(`aktuelle Treffer (${treffer.length})`, treffer), ...gruppen(`erster Lauf (${erst.length})`, erst), '',
    `Mit Route d (Engulfing am OB2, im Indikator eingeschaltet) zeigt der Chart das Paar am Entry bei ${treffer.filter(r => r.chart.mitD).length} von ${treffer.length} aktuellen Treffern und ${erst.filter(r => r.chart.mitD).length} von ${erst.length} des ersten Laufs. Die Tabelle oben und die Spalten „nur a/b“ zeigen den Indikator ohne Route d.`, '',
    `Ohne Route d ist das Paar zum Entry ein Retest-Kandidat (OB2 berührt, M1-FVG steht aus) bei ${erst.filter(r => r.chart.alsRetest && r.chart.sucheAls === 'retest').length} von ${erst.length}; beim Rest war die M1-FVG schon da, aber beide a/b-Routen verworfen (Paar ohne möglichen a/b-Entry).`, '',
    '| Datum | Richtung | Entry-Zeit (Berlin) | Ergebnis (TP 2R) | aktueller Treffer | mit Route d zum Entry | nur a/b zum Entry | nur a/b später | Chart |', '|---|---|---|---|---|---|---|---|---|',
    ...erst.map(r => `| ${datum(r.entryTime)} | ${r.direction === 'long' ? 'Long' : 'Short'} | ${uhr(r.entryTime)} | ${ERG[r.r2.status]} | ${jetzt17.has(`${r.direction}:${r.entryTime}:${r.entryPrice}:${r.stopPrice}`) ? 'ja' : 'nein'} | ${r.chart.mitD ? 'ja' : 'nein'} | ${sicht(r)} | ${wann(r)} | [Chart](${link(r)}) |`), '');
}
fs.writeFileSync(path.join(dir, `treffer-${SYMBOL.toLowerCase()}-2026.md`), md.join('\n'));
fs.writeFileSync(path.join(dir, `treffer-${SYMBOL.toLowerCase()}-2026.csv`), [kopf.join(';'), ...tab.map(t => kopf.map(k => t[k]).join(';'))].join('\n') + '\n');
console.log(md.join('\n'));
