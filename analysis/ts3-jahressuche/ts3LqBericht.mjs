// Bericht zur Jahressuche „LQ-Sweep + DOB“ (Trade-Setup 3.0) aus den Rohdateien von ts3LqSuche.mjs: Winrate/Max-DD/ΣR mit und ohne
// Positionssperre, Wirkung je Bedingung, Treffertabelle als Markdown in analysis/ts3-jahressuche/. Aufruf: node …/ts3LqBericht.mjs [--symbol XAUUSD]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tradeSetup3LqSweepTrades } from '../../src/tradeSetup3LqSweepAuswahl.js';
import { dobOpenPositionBlocked } from '../../src/dobOnePosition.js';
import { kennzahlen } from './ts3Kennzahlen.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(dir, '../..');
const SYMBOL = process.argv.includes('--symbol') ? process.argv[process.argv.indexOf('--symbol') + 1] : 'XAUUSD';
const teile = fs.readdirSync(path.join(root, '.debug', 'ts3-lq')).filter(f => f.startsWith(`${SYMBOL}-`)).sort()
  .map(f => JSON.parse(fs.readFileSync(path.join(root, '.debug', 'ts3-lq', f), 'utf8')));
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
const TEXT = { sweep: 'M5-LS im Trend', ob1Retest: 'OB1-Retest liegt in der Sweep-Bewegung', extremHaelt: 'Sweep-Extrem hält', m5Bos: 'interner M5-BOS nach dem Sweep-Extrem',
  entryOb: 'Entry-OB (BOS vor dem DOB: OB2, sonst erster neuer M5-OB)', m5Swing: 'M5 Swing in Trade-Richtung', m5Intern: 'M5 intern in Trade-Richtung', h1Intern: '1H intern in Trade-Richtung' };
const BED = Object.keys(TEXT);
const prot = trades.filter(r => r.zuM5Protected);
const zaehler = teile.reduce((a, t) => Object.fromEntries(Object.keys(t.zaehler).map(k => [k, (a[k] ?? 0) + t.zaehler[k]])), {});

const md = [`# Trade-Setup 3.0 · LQ-Sweep + DOB · Jahressuche ${SYMBOL} 2026`, '',
  `Suche nach dem Mustertrade Gold-Short 14.12.2026 (Entry 15:50), Short und Long gespiegelt. Daten bis ${datum(teile[0].dataEnd)}. Kausal: jede Bedingung mit Stand am Entry. TP 2R, SL ferne Kante des Entry-OB.`, '',
  '## Ergebnis', '', ...kopf, ...paar('**alle Treffer**', trades), ...['Jan–Jun', 'Jul–Dez'].flatMap(h => paar(h, trades.filter(r => halbjahr(r) === h))),
  ...paar('Short', trades.filter(r => r.direction === 'short')), ...paar('Long', trades.filter(r => r.direction === 'long')),
  zeile('BOS schon beim DOB da (Entry an OB2)', trades.filter(r => r.bosVorDob)), zeile('BOS nach dem DOB (Entry am neuen M5-OB)', trades.filter(r => !r.bosVorDob)),
  zeile('1H-Swing in Trade-Richtung', trades.filter(r => r.ok.h1Swing)), zeile('1H-Swing gegen die Trade-Richtung (wie der Mustertrade)', trades.filter(r => !r.ok.h1Swing)), '',
  'Winrate = Win / (Win + Loss). Max-DD und ΣR in Entry-Reihenfolge, Win +2R, Loss −1R. Positionssperre: kein Entry, solange die vorige Position (bis TP 2R oder SL) läuft.', '',
  '## Was passiert, wenn eine Bedingung wegfällt', '', ...kopf, ...BED.filter(k => k !== 'sweep' && k !== 'ob1Retest').map(k => zeile(`ohne · ${TEXT[k]}`, ohne(k))), '',
  'Sweep im Trend und OB1-Retest in der Sweep-Bewegung sind die Voraussetzung jeder Rohzeile und lassen sich hier nicht weglassen.', '',
  '## Mitgemessen', '',
  `- M5-OBs ${zaehler.m5Obs} in ${zaehler.sessions} Sessions, davon mit M1-Engulfing ${zaehler.mitEngulfing}; Entry × DOB mit Sweep im Trend als OB1-Retest: ${roh.length} Rohzeilen.`,
  `- Zeit vom DOB bis zum Entry (Median): ${Math.round((mitte(trades.map(r => r.entryTime - r.dobZeit)) ?? 0) / 60)} min; vom Sweep bis zum Entry: ${Math.round((mitte(trades.map(r => r.entryTime - r.ls.sweepZeit)) ?? 0) / 60)} min.`,
  `- M5 Protected der Gegenseite als Ziel: ${prot.length} Treffer haben eines, ${prot.filter(r => r.zuM5Protected.status === 'success').length} erreichen es vor dem SL (Median-Abstand ${mitte(prot.map(r => r.zuM5Protected.r))?.toFixed(1) ?? '–'} R).`, '',
  `## Treffer (${trades.length})`, '',
  '| Datum | Richtung | Entry-Zeit (Berlin) | Entry | SL | Ergebnis (TP 2R) | Entry-OB | M5-LS | Sweep | Sweep-Extrem | BOS gebrochen | 1H Swing/intern | M5 Protected vor SL | Chart |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|',
  ...trades.map(r => `| ${datum(r.entryTime)} | ${r.direction === 'long' ? 'Long' : 'Short'} | ${uhr(r.entryTime)} | ${preis(r.entryPrice)} | ${preis(r.stopPrice)} | ${ERG[r.r2.status]} | ${r.entryOb.istOb2 ? 'OB2' : 'neuer OB'} ${zeit(r.entryOb.startTime)} | ${zeit(r.ls.zeit)} @ ${preis(r.ls.preis)} | ${zeit(r.ls.sweepZeit)} | ${preis(r.extrem.preis)} | ${zeit(r.bos.zeit)} | ${r.h1Trend ?? '–'}/${r.h1Intern ?? '–'} | ${r.zuM5Protected ? `${{ success: 'ja', loss: 'nein' }[r.zuM5Protected.status] ?? r.zuM5Protected.status} (${r.zuM5Protected.r.toFixed(1)}R)` : 'kein Level'} | [Chart](${link(r)}) |`), ''];
fs.writeFileSync(path.join(dir, `treffer-lq-sweep-${SYMBOL.toLowerCase()}-2026.md`), md.join('\n'));
console.log(md.slice(4, 40).join('\n'));
