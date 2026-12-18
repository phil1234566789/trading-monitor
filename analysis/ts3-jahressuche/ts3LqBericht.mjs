// Bericht zur Jahressuche „LQ-Sweep + DOB“ (Trade-Setup 3.0) aus den Rohdateien der früheren Suche ab jedem M5-OB (Läufe v5–v7, Skript entfernt; v8 rechnet scripts/dobTradeSetupsFill.mjs): Winrate/Max-DD/ΣR mit und ohne
// Positionssperre, Wirkung je Bedingung, Treffertabelle als Markdown in analysis/ts3-jahressuche/. Aufruf: node …/ts3LqBericht.mjs [--symbol XAUUSD]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tradeSetup3LqSweepTrades } from '../../src/tradeSetup3LqSweepAuswahl.js';
import { dobOpenPositionBlocked } from '../../src/dobOnePosition.js';
import { kennzahlen } from './ts3Kennzahlen.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(dir, '../..');
const SYMBOL = process.argv.includes('--symbol') ? process.argv[process.argv.indexOf('--symbol') + 1] : 'XAUUSD';
const lies = d => (fs.existsSync(path.join(root, '.debug', d)) ? fs.readdirSync(path.join(root, '.debug', d)).filter(f => f.startsWith(`${SYMBOL}-`)).sort()
  .map(f => JSON.parse(fs.readFileSync(path.join(root, '.debug', d, f), 'utf8'))) : []);
// ts3-lq = Rohdaten von Lauf v5 (alte Sweeps, Entry am ersten neuen M5-OB), nur für den Vergleich.
// Gerechnet ist nur ein Teil des Jahres (Zwischenstand): der Vergleich nimmt aus v5 dieselben Monate.
const teile = lies('ts3-lq-v6'), VON = teile[0].von, BIS = teile.at(-1).bis, imZeitraum = r => { const m = new Date(r.entryTime * 1000).toISOString().slice(0, 7); return m >= VON && m <= BIS; };
const v5 = tradeSetup3LqSweepTrades(lies('ts3-lq').flatMap(t => t.rows)).filter(imZeitraum);
const roh = teile.flatMap(t => t.rows).sort((a, b) => a.entryTime - b.entryTime);
const trades = tradeSetup3LqSweepTrades(roh);
// Positionssperre wie der Lauf (src/dobOnePosition.js), Positionsende = Ausgang bei TP 2R; ein Ausgang ohne Zeit (Kerzenlücke) sperrt nichts.
const ohneGesperrte = list => { const e = list.map(r => ({ r, entryTime: r.entryTime, endTime: r.r2.status === 'open' ? null : r.r2.recognizedAt ?? r.entryTime, key: SYMBOL, direction: r.direction }));
  const b = dobOpenPositionBlocked(e); return e.filter(x => !b.has(x)).map(x => x.r); };

const berlin = (s, o) => new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', ...o }).format(s * 1000);
const datum = s => berlin(s, { dateStyle: 'medium' }), uhr = s => berlin(s, { hour: '2-digit', minute: '2-digit' });
const zeit = s => (s == null ? '–' : berlin(s, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }));
const preis = p => (p == null ? '–' : p.toFixed(SYMBOL === 'XAUUSD' ? 2 : 5));
const link = r => `https://phil1234566789.github.io/trading-monitor/#/?instrument=${SYMBOL}&bar=5m&replay=${(Math.floor(r.entryTime / 300) + 2) * 300}`;
const ERG = { success: 'Win +2R', loss: 'Loss −1R', open: 'offen', ambiguous: 'unklar (SL und TP in einer M1)', unknown: 'unbekannt (Datenlücke)' };
const halbjahr = r => (Number(berlin(r.entryTime, { month: 'numeric' })) <= 6 ? 'Jan–Jun' : 'Jul–Dez');
const kopf = ['| Gruppe | Trades | Win | Loss | offen/unklar | Winrate | Max-DD | ΣR |', '|---|---|---|---|---|---|---|---|'];
const zeile = (name, list) => { const k = kennzahlen(list); return `| ${name} | ${k.n} | ${k.win} | ${k.loss} | ${k.sonst} | ${k.wr} | ${k.maxDd} | ${k.sumR} |`; };
const paar = (name, list) => [zeile(name, list), zeile(`${name} · mit Positionssperre`, ohneGesperrte(list))];
const mitte = v => { const s = [...v].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : null; };
const ohne = k => tradeSetup3LqSweepTrades(roh, r => Object.keys(TEXT).every(b => b === k || r.ok[b]));
const TEXT = { sweep: 'M5-LS im Trend', ob1Retest: 'OB1-Retest liegt in der Sweep-Bewegung', lsReaktion: 'LS-Reaktion des Sweeps ist IN (Regel von TS1.1/TS2.0)', extremHaelt: 'Sweep-Extrem bis zum Entry nicht überboten (R1)', m5Bos: 'interner M5-BOS nach dem Sweep-Extrem',
  entryOb: 'Entry-OB (BOS vor dem DOB: OB2, sonst nur der BOS-OB)', m5Swing: 'M5 Swing in Trade-Richtung', m5Intern: 'M5 intern in Trade-Richtung', h1Intern: '1H intern in Trade-Richtung',
  h1Richtung: '1H intern in Trade-Richtung oder Sweep = 1H Inducement im 1H-Trend' };
const BED = Object.keys(TEXT);
const prot = trades.filter(r => r.zuM5Protected);
const ART = { ob2: 'OB2', bos: 'BOS-OB' };
// BOS schon beim DOB da: der Entry bleibt an OB2. Welcher OB den BOS auslöst und ob das OB2 ist, steht nur zur Entscheidung da.
const vorDob = trades.filter(r => r.bosVorDob), gleich = r => r.bosOb?.startTime === r.ob2.startTime;
const nenne = r => `[Gold-${r.direction === 'long' ? 'Long' : 'Short'} ${berlin(r.entryTime, { day: '2-digit', month: '2-digit' })} Entry ${uhr(r.entryTime)}](${link(r)}) (${ERG[r.r2.status]})`;
// Derselbe Trade in beiden Läufen = dasselbe DOB-Paar in derselben Richtung (die Lauf-ID des Trades).
const paarId = r => `${r.direction}:${r.ob1.startTime}:${r.ob2.startTime}`, in6 = new Map(trades.map(r => [paarId(r), r])), in5 = new Map(v5.map(r => [paarId(r), r]));
const liste = l => (l.length ? l.map(x => `- ${x}`) : ['- keine']);
// BOS-OB nicht abgeholt: DOBs mit spätem BOS, bei denen alles außer dem Entry-OB stimmt, aber kein Entry am BOS-OB zustande kam.
// Gezählt nur, wo es an irgendeinem späteren M5-OB eine M1-Engulfing gab (sonst gibt es keine Rohzeile).
const nichtAbgeholt = ohne('entryOb').filter(r => !r.bosVorDob && !in6.has(paarId(r)));
const zaehler = teile.reduce((a, t) => Object.fromEntries(Object.keys(t.zaehler).map(k => [k, (a[k] ?? 0) + t.zaehler[k]])), {});

const md = [`# Trade-Setup 3.0 · LQ-Sweep + DOB · Lauf v6 · ZWISCHENSTAND ${SYMBOL} ${VON} bis ${BIS}`, '',
  `**Zwischenstand, Zeitraum ${VON} bis ${BIS}.** Der Rest des Jahres ist nicht gerechnet; der eigentliche Lauf folgt nach der Umstellung der M5-Analyse.`, '',
  'Sweep-Kandidaten: die LS der M5-Analyse (strukturAnalyse, lebende LS im laufenden Schenkel), nicht die Kandidatensuche von TS2.0. Bewertet wird jeder davon mit der LS-Reaktion von TS1.1/TS2.0 (evaluateLiquiditySweepReaction).', '',
  `Suche nach dem Mustertrade Gold-Short 14.12.2026 (Entry 15:50), Short und Long gespiegelt. Daten bis ${datum(teile[0].dataEnd)}. Kausal: jede Bedingung mit Stand am Entry. TP 2R, SL ferne Kante des Entry-OB.`, '',
  '## Ergebnis', '', ...kopf, ...paar('**alle Treffer**', trades), ...['Jan–Jun', 'Jul–Dez'].flatMap(h => paar(h, trades.filter(r => halbjahr(r) === h))),
  ...paar('Short', trades.filter(r => r.direction === 'short')), ...paar('Long', trades.filter(r => r.direction === 'long')),
  zeile('BOS schon beim DOB da (Entry an OB2)', trades.filter(r => r.bosVorDob)), zeile('BOS nach dem DOB (Entry am BOS-OB)', trades.filter(r => !r.bosVorDob)),
  zeile('BOS schon da · OB2 ist der BOS-OB', vorDob.filter(gleich)), zeile('BOS schon da · ein anderer OB löst den BOS aus', vorDob.filter(r => r.bosOb && !gleich(r))), zeile('BOS schon da · kein OB an der Bruchkerze', vorDob.filter(r => !r.bosOb)),
  zeile('1H-Swing in Trade-Richtung', trades.filter(r => r.ok.h1Swing)), zeile('1H-Swing gegen die Trade-Richtung (wie der Mustertrade)', trades.filter(r => !r.ok.h1Swing)), '',
  'Winrate = Win / (Win + Loss). Max-DD und ΣR in Entry-Reihenfolge, Win +2R, Loss −1R. Positionssperre: kein Entry, solange die vorige Position (bis TP 2R oder SL) läuft.', '',
  `## BOS-auslösender OB nicht abgeholt: ${nichtAbgeholt.length} DOBs ohne Trade`, '', 'Später BOS, alle anderen Bedingungen erfüllt, aber kein Entry am BOS-OB (Entry stünde an einem anderen M5-OB):', '', ...liste(nichtAbgeholt.map(nenne)), '',
  '## BOS schon beim Entstehen des DOB da: welcher OB löst den BOS aus?', '', 'Der Entry liegt in diesen Fällen unverändert an OB2 des DOB. Zur Entscheidung:', '',
  '| Trade | OB2 (Entry-OB) | BOS gebrochen | OB, der den BOS auslöst | fällt mit OB2 zusammen |', '|---|---|---|---|---|',
  ...vorDob.map(r => `| ${nenne(r)} | ${zeit(r.ob2.startTime)} | ${zeit(r.bos.zeit)} | ${r.bosOb ? zeit(r.bosOb.startTime) : 'keiner'} | ${r.bosOb ? (gleich(r) ? 'ja' : 'nein') : '–'} |`), '',
  `## Vergleich mit Lauf v5 (nur ${VON} bis ${BIS})`, '', ...kopf, zeile('Lauf v5', v5), zeile('Lauf v6', trades), '',
  `**Weg (${v5.filter(r => !in6.has(paarId(r))).length}):**`, ...liste(v5.filter(r => !in6.has(paarId(r))).map(nenne)), '',
  `**Neu (${trades.filter(r => !in5.has(paarId(r))).length}):**`, ...liste(trades.filter(r => !in5.has(paarId(r))).map(nenne)), '',
  '**Anderer Entry am selben DOB:**', ...liste(trades.filter(r => in5.has(paarId(r)) && in5.get(paarId(r)).entryTime !== r.entryTime).map(r => `v5 ${nenne(in5.get(paarId(r)))} → v6 ${nenne(r)}`)), '',
  '## Was passiert, wenn eine Bedingung wegfällt', '', ...kopf, ...BED.filter(k => k !== 'sweep' && k !== 'ob1Retest').map(k => zeile(`ohne · ${TEXT[k]}`, ohne(k))), '',
  'Sweep im Trend und OB1-Retest in der Sweep-Bewegung sind die Voraussetzung jeder Rohzeile und lassen sich hier nicht weglassen.', '',
  '## Mitgemessen', '',
  `- M5-OBs ${zaehler.m5Obs} in ${zaehler.sessions} Sessions, davon mit M1-Engulfing ${zaehler.mitEngulfing}; Entry × DOB mit Sweep im Trend als OB1-Retest: ${roh.length} Rohzeilen.`,
  `- Zeit vom DOB bis zum Entry (Median): ${Math.round((mitte(trades.map(r => r.entryTime - r.dobZeit)) ?? 0) / 60)} min; vom Sweep bis zum Entry: ${Math.round((mitte(trades.map(r => r.entryTime - r.ls.sweepZeit)) ?? 0) / 60)} min.`,
  `- M5 Protected der Gegenseite als Ziel: ${prot.length} Treffer haben eines, ${prot.filter(r => r.zuM5Protected.status === 'success').length} erreichen es vor dem SL (Median-Abstand ${mitte(prot.map(r => r.zuM5Protected.r))?.toFixed(1) ?? '–'} R).`, '',
  `## Treffer (${trades.length})`, '',
  '| Datum | Richtung | Entry-Zeit (Berlin) | Entry | SL | Ergebnis (TP 2R) | Entry-OB | M5-LS | Sweep | Sweep-Extrem | BOS gebrochen | 1H Swing/intern | M5 Protected vor SL | Chart |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|',
  ...trades.map(r => `| ${datum(r.entryTime)} | ${r.direction === 'long' ? 'Long' : 'Short'} | ${uhr(r.entryTime)} | ${preis(r.entryPrice)} | ${preis(r.stopPrice)} | ${ERG[r.r2.status]} | ${ART[r.entryObArt]} ${zeit(r.entryOb.startTime)} | ${zeit(r.ls.zeit)} @ ${preis(r.ls.preis)} | ${zeit(r.ls.sweepZeit)} | ${preis(r.extrem.preis)} | ${zeit(r.bos.zeit)} | ${r.h1Trend ?? '–'}/${r.h1Intern ?? '–'} | ${r.zuM5Protected ? `${{ success: 'ja', loss: 'nein' }[r.zuM5Protected.status] ?? r.zuM5Protected.status} (${r.zuM5Protected.r.toFixed(1)}R)` : 'kein Level'} | [Chart](${link(r)}) |`), ''];
fs.writeFileSync(path.join(dir, `treffer-lq-sweep-v6-${SYMBOL.toLowerCase()}-2026.md`), md.join('\n'));
console.log(md.slice(4, 40).join('\n'));
