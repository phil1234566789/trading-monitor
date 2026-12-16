// Vergleicht zwei Rohläufe der früheren Suche ab jedem M5-OB (Skript entfernt) (LQ-Sweep + DOB v6): Kennzahlen je Lauf und welche Trades dazukommen bzw. wegfallen.
// Aufruf: node analysis/top-down-wurzel/v6Vergleich.mjs <dirVorher> <dirNachher> [XAUUSD]   (Verzeichnisse unter .debug/)
import fs from 'node:fs';
import path from 'node:path';
import { tradeSetup3LqSweepTrades } from '../../src/tradeSetup3LqSweepAuswahl.js';
import { kennzahlen } from '../ts3-jahressuche/ts3Kennzahlen.mjs';
const [A, B, SYMBOL = 'XAUUSD'] = process.argv.slice(2), root = path.resolve(import.meta.dirname, '../..');
const lies = d => tradeSetup3LqSweepTrades(fs.readdirSync(path.join(root, '.debug', d)).filter(f => f.startsWith(`${SYMBOL}-`)).flatMap(f => JSON.parse(fs.readFileSync(path.join(root, '.debug', d, f), 'utf8')).rows));
const id = r => `${r.direction}:${r.ob1.startTime}:${r.ob2.startTime}`, a = lies(A), b = lies(B);
const b5 = s => new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(s * 1000).replace(',', '');
const nenne = r => `Gold-${r.direction === 'long' ? 'Long' : 'Short'} ${b5(r.entryTime)} (${r.r2.status}) https://phil1234566789.github.io/trading-monitor/#/?instrument=${SYMBOL}&bar=5m&replay=${(Math.floor(r.entryTime / 300) + 2) * 300}`;
for (const [n, l] of [[A, a], [B, b]]) console.log(n, JSON.stringify(kennzahlen(l)));
const inA = new Set(a.map(id)), inB = new Set(b.map(id));
console.log('gleich', a.filter(r => inB.has(id(r))).length, '\nneu:\n' + b.filter(r => !inA.has(id(r))).map(nenne).join('\n'), '\nweg:\n' + a.filter(r => !inB.has(id(r))).map(nenne).join('\n'));
