// Befüllt dob_trade_setups (Statistikseite /dob-statistik) mit den einmaligen v0-Trades ab --from (Berlin), gleiche Zählweise wie
// dobSetupWinrate.mjs: jeder M5-Schluss im Live-Fenster, letzte Sichtung je Setup-ID, Ausgang neu bis Datenende, Dedup Richtung/Entry/SL.
// Flags: --instrument (Standard XAUUSD), --refresh (Kerzen neu holen), --from YYYY-MM-DD, --dry (nichts schreiben, nur Kennzahlen), --run <Lauf-ID aus RUNS>,
// --dump <Datei> (mit --dry: Zeilen als JSON, für bitgenaue Regressionsvergleiche nach Umbauten), --allow-missing-model (schreibt trotz fehlender Mustertrades),
// --allow-changed-trades (überschreibt gespeicherte Trades trotz geänderter Ergebnisse; sonst neuen Lauf anlegen),
// --days YYYY-MM-DD,… (nur diese Berliner Tage rastern, Probelauf; Mustertrade-Prüfung dann nur für Pins dieser Tage),
// --r2-off (nur mit --dry: v3 ohne 3-h-Grenze, R2 nur gemessen; Diagnose, welchen LS die Mustertrades sonst bekämen).
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { aggregateDobByMonth } from './dobWinrateAggregate.mjs';
import { dobCandleCache } from './dobCandleCache.mjs';
import { collectDobSetups, dobGridTrades, dobEntryKey, uniqueDobTrades } from './dobSetupGrid.mjs';
import { instrumentConfig, isArchiveInstrument } from '../src/instrumentConfig.js';
import { DOB_LQ_R3_MAX_H1_ATR } from '../src/dobLqSweepCoupling.js';
import { tradeSetup3Candles } from './tradeSetup3Candles.mjs';
import { readdirSync, readFileSync } from 'node:fs';

const flag = name => process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : undefined;
const SYMBOL = flag('--instrument') ?? 'XAUUSD', START_DAY = flag('--from') ?? '2026-01-01', DRY = process.argv.includes('--dry');
// Ein Lauf = ein Eintrag im Dropdown der Seite. v1 (POI) kommt als weiterer Eintrag mit eigenem Trade-Filter dazu.
// pick: welche Setups von checkDobTradeSetup() der Lauf zählt. v0 = jedes DOB-Setup, v1 = nur mit POI.
// poiType: POI-Art des Laufs (src/dobPoiType.js), bestimmt die POI-Erkennung; künftige LQ-Sweep-Läufe heißen dob-lq-sweep-v….
// Lauf-IDs: XAU behält dob-setup-vN, andere Instrumente bekommen das Instrument im Namen (dob-setup-gbpusd-vN), damit ein Füllen
// nie die XAU-Läufe berührt. Der POI-Abstand k kommt je Instrument aus instrumentConfig (dobPoiMaxAtr).
const runId = v => SYMBOL === 'XAUUSD' ? `dob-setup-${v}` : `dob-setup-${SYMBOL.toLowerCase()}-${v}`;
const atrText = (instrumentConfig(SYMBOL).dobPoiMaxAtr ?? 0).toLocaleString('de-DE');
const RUNS = Object.fromEntries([
  ['v0', { label: 'v0 · nur DOB', description: 'DOB + TP 2R, ohne POI', sort: 0, pick: r => [...r.setups, ...r.rejected] }],
  ['v1', { label: `v1 · POI (G ${atrText} ATR)`, description: `DOB + TP 2R, aktive H1/H4-OB-Zone höchstens ${atrText} H1-ATR von OB1`,
    sort: 1, pick: r => r.setups, poiOptions: { requireRetest: false } }],
  ['v2', { label: 'v2 · POI mit Retest', description: 'wie v1, die H1/H4-Zone muss vor OB1 retestet sein',
    sort: 2, pick: r => r.setups, poiOptions: { requireRetest: true } }],
  // v3: alle v2-Trades mit Gegen-DOB-Status (none/dead/live); was gesperrt oder mit 5R gehandelt wird, entscheidet die Konfig.
  ['v3', { label: 'v3 · Gegen-DOB', description: 'wie v2 mit Gegen-DOB-Status seit dem Retest des POI; Sperre bzw. TP über die Setup-Konfiguration',
    sort: 3, pick: r => r.setups, poiOptions: { requireRetest: true }, counterDob: true }],
].map(([v, run]) => [runId(v), { ...run, version: `dob-setup-${v}`, poiType: 'htf_ob' }]));
// v4: Trade-Setup 3.0 (src/tradeSetup3.js). Die Entries kommen aus der Jahressuche (analysis/ts3-jahressuche/ts3Suche.mjs, Rohdateien
// .debug/ts3) statt aus dem DOB-Raster; Zeilenform, Wächter und Schreibweg sind dieselben. Nur XAU; GBP/EUR laufen über den Jahreslauf v5.
// Trade-Setup-3.0-Läufe werden immer gebaut (v5/v9 leiten sich davon ab), v4 und LQ v5–v8b aber nur für XAU registriert.
const TS3 = {};
TS3['dob-setup-v4'] = { label: 'v4 · Trade-Setup 3.0 (Struktur 2.0)', sort: 4, version: 'dob-setup-v4', poiType: 'htf_ob', ts3: true, structure2Features: true,
  description: 'DOB mit M1-Engulfing am zweiten M5-OB als Entry (Route d), SL ferne Kante des M5-OB, TP 2R; M5 und 1H Swing und intern in Trade-Richtung, mind. ein interner M5-BOS, '
    + 'interner M5-Schenkel beginnt in einem lebenden 1H-OB-Retest (stirbt, sobald sein M5-Pivot per Docht überboten wird), 1H hat ein Target; bei mehreren OB2 der hintere. Je Entry Struktur 2.0 wie LQ-Sweep v4' };
// LQ-Sweep v0: POI = LS-Reaktion-Setup mit gleicher Kante an OB1/OB2 (Philip). Der Lauf nimmt auch Überlappung und knapp daneben
// auf (features.poi_match), welche Stufe zählt, entscheidet die Konfig (poiMatchMode, Default gleiche Kante). Lauf-ID wie oben:
// XAU dob-lq-sweep-v0, sonst mit Instrument (dob-lq-sweep-gbpusd-v0).
RUNS[SYMBOL === 'XAUUSD' ? 'dob-lq-sweep-v0' : `dob-lq-sweep-${SYMBOL.toLowerCase()}-v0`] = { label: 'v0 · LS-Reaktion an OB1/OB2',
  description: 'Zwischenstand, nur Januar bis Juni 2026. DOB, dessen OB1 oder OB2 eine Kante mit einem LS-Reaktion-OB teilt (LS-Reaktion wie im Chart, mit Trend-Policy; Überlappung/daneben als Merkmal); Gegen-DOB-Status wie v3',
  sort: 10, version: 'dob-lq-sweep-v0', poiType: 'lq_sweep', pick: r => r.setups, poiOptions: { match: 'adjacent' }, counterDob: true };
// LQ-Sweep v1: Konfiguration wie v0, nur mit dem LS-Reaktion-Stand nach Philips Wurzel-Skizze (Pivot-Alter + Wurzel als Quelle, v7).
// v0 bleibt als Vergleich stehen und kanonisch (dobCanonicalRunId).
const lqV0 = RUNS[SYMBOL === 'XAUUSD' ? 'dob-lq-sweep-v0' : `dob-lq-sweep-${SYMBOL.toLowerCase()}-v0`];
RUNS[SYMBOL === 'XAUUSD' ? 'dob-lq-sweep-v1' : `dob-lq-sweep-${SYMBOL.toLowerCase()}-v1`] = { ...lqV0, label: 'v1 · LS-Reaktion (Wurzel-Skizze)',
  description: `${lqV0.description}; LS-Reaktion mit Pivot-Alter-Regel und Wurzel als LS-Quelle nach Philips Skizze`, sort: 11, version: 'dob-lq-sweep-v1' };
// LQ-Sweep v2: ob ein POI trägt, entscheidet die Kanten-Geometrie wie v1; welcher LS, die kausale Auswahl des LQ-Algos
// (liquiditySweepSelection.js: jüngster gültiger, gehaltener Sweep vor OB1, alle LS der Sweep-Kerze). v0/v1 bleiben eingefroren.
RUNS[SYMBOL === 'XAUUSD' ? 'dob-lq-sweep-v2' : `dob-lq-sweep-${SYMBOL.toLowerCase()}-v2`] = { ...lqV0, label: 'v2 · LS kausal',
  description: `${lqV0.description}; LS = jüngster gültiger, gehaltener Sweep vor OB1 (alle LS der Sweep-Kerze, Zähler)`,
  sort: 12, version: 'dob-lq-sweep-v2', poiOptions: { ...lqV0.poiOptions, selection: 'causal' } };
// LQ-Sweep v3: kausale Kopplung (src/dobLqSweepCoupling.js, Philips R1–R5) statt Geometrie; erst als Probelauf auf ausgewählten Tagen.
RUNS[SYMBOL === 'XAUUSD' ? 'dob-lq-sweep-v3-probe' : `dob-lq-sweep-${SYMBOL.toLowerCase()}-v3-probe`] = { ...lqV0, label: 'v3 · LS-DOB-Kopplung kausal (Probe)',
  description: 'Nur Probetage. DOB gehört zum jüngsten LS vor OB1 mit gehaltenem Extrem bis zum Entry (R1), OB1 ≤ 3 h nach der Sweep-Kerze (R2), selber Tag (R5); kein DOB-OB über dem Umkehr-OB (R4); Abstand in M5-ATR gemessen (R3)',
  sort: 13, version: 'dob-lq-sweep-v3', poiOptions: { selection: 'causal', coupling: 'causal' } };
// v3b: dieselbe Kopplung mit TS1.1-Pflicht (LS-Reaktion passed), R6, OB-Kanten ohne Ursprungsfraktal und Sweep-Regel A; die
// veröffentlichte v3-probe bleibt als Vergleich stehen.
const lqV3 = RUNS[SYMBOL === 'XAUUSD' ? 'dob-lq-sweep-v3-probe' : `dob-lq-sweep-${SYMBOL.toLowerCase()}-v3-probe`];
RUNS[SYMBOL === 'XAUUSD' ? 'dob-lq-sweep-v3b-probe' : `dob-lq-sweep-${SYMBOL.toLowerCase()}-v3b-probe`] = { ...lqV3, label: 'v3b · LS-DOB-Kopplung mit TS1.1 (Probe)',
  description: `${lqV3.description}; zusätzlich TS1.1 mit LS-Reaktion passed Pflicht, R6 (kein Start-Extrem der Range), OB-Kanten ohne Ursprungsfraktal, Sweep-Regel A`,
  sort: 14, version: 'dob-lq-sweep-v3b' };
// v3c: wie v3b (inkl. Dubletten-Regel „ein Entry = ein Trade“) plus R3 als Filter mit DOB_LQ_R3_MAX_H1_ATR.
const lqV3b = RUNS[SYMBOL === 'XAUUSD' ? 'dob-lq-sweep-v3b-probe' : `dob-lq-sweep-${SYMBOL.toLowerCase()}-v3b-probe`];
RUNS[SYMBOL === 'XAUUSD' ? 'dob-lq-sweep-v3c-probe' : `dob-lq-sweep-${SYMBOL.toLowerCase()}-v3c-probe`] = { ...lqV3b, label: 'v3c · wie v3b, R3 in H1-ATR (Probe)',
  description: `${lqV3b.description}; ein Entry = ein Trade (hinterer OB2); R3 als Filter in H1-ATR(14): ${Object.entries(DOB_LQ_R3_MAX_H1_ATR).map(([k, v]) => `${k} ≤ ${v}`).join(', ')}, sonst nur gemessen`,
  sort: 15, version: 'dob-lq-sweep-v3c', poiOptions: { ...lqV3b.poiOptions, maxR3Atr: DOB_LQ_R3_MAX_H1_ATR } };
// v3d: Jahreslauf wie v3c (R3-Grenze aus src/dobLqSweepCoupling.js), dazu als reine Merkmale ohne Sperre Gegenimpuls
// (src/dobCounterImpulse.js) und Gegen-LS mit Bezug OB1 (src/dobCounterLs.js); Schwellen erst nach diesem Lauf.
const lqV3c = RUNS[SYMBOL === 'XAUUSD' ? 'dob-lq-sweep-v3c-probe' : `dob-lq-sweep-${SYMBOL.toLowerCase()}-v3c-probe`];
RUNS[SYMBOL === 'XAUUSD' ? 'dob-lq-sweep-v3d' : `dob-lq-sweep-${SYMBOL.toLowerCase()}-v3d`] = { ...lqV3c, label: 'v3d · LS-DOB-Kopplung kausal (Jahr)',
  description: lqV3c.description.replace('Nur Probetage. ', '') + '; Gegenimpuls und Gegen-LS (Bezug OB1) nur als Merkmal',
  sort: 16, version: 'dob-lq-sweep-v3d', counterFeatures: true };
// v4: Trades wie v3d (Struktur 1.0 wählt im LQ-Sweep-Lauf nichts aus), dazu je Entry Struktur-2.0-Etiketten 4H/1H/M5 kausal ab Entry
// (src/dobStructure2Features.js). Die M5-Top-down-Regel aus 03-htf-bias.md ist noch nicht auf main: nur als Kandidat str2_ctx.m5_topdown.
const lqV3d = RUNS[SYMBOL === 'XAUUSD' ? 'dob-lq-sweep-v3d' : `dob-lq-sweep-${SYMBOL.toLowerCase()}-v3d`];
RUNS[SYMBOL === 'XAUUSD' ? 'dob-lq-sweep-v4' : `dob-lq-sweep-${SYMBOL.toLowerCase()}-v4`] = { ...lqV3d, label: 'v4 · v3d + Struktur 2.0',
  description: `${lqV3d.description}; je Entry Struktur 2.0 (4H/1H/M5: Phase, Trend, Status, LS, Targets mit Wahrscheinlichkeit) kausal ab Entry wie das Chart-Pane. `
    + 'M5-Regel „kein Gegen-Target bei 4H=1H=M5 und lebendem M5-LS“ noch nicht im Algo, nur als Kandidat (str2_ctx.m5_topdown.sperre). '
    + (SYMBOL === 'XAUUSD' ? 'Gegenüber v3d fehlen 2 XAU-Longs vom 08.05.2026 (OB1 09:30): Gleichstand am OB1-Retest-Extrem 4.706,53 um 10:05 ist seit 05.12. ein Bruch, kein DOB' : ''),
  sort: 17, version: 'dob-lq-sweep-v4', structure2Features: true };
// v5: Trade-Setup 3.0, Setup „LQ-Sweep + DOB“. Entries aus der früheren Suche ab jedem M5-OB (Skript entfernt, Rohdateien
// .debug/ts3-lq); Kraftquelle ist ein M5-LS im Trend, deshalb POI-Familie LQ-Sweep. Die LS-Reaktion-Maschinerie der Läufe v0–v4 läuft hier nicht.
TS3['dob-lq-sweep-v5'] = { label: 'v5 · Trade-Setup 3.0 LQ-Sweep + DOB', sort: 18, version: 'dob-lq-sweep-v5', poiType: 'lq_sweep', ts3: 'lq', structure2Features: true,
  description: 'DOB, dessen OB1-Retest zugleich ein M5-LS im Trend ist (Sweeps der M5 Analyse); das Sweep-Extrem hält. Entry-Bestätigung: interner M5-BOS nach dem Sweep-Extrem. '
    + 'Ist er beim Entstehen des DOB schon da, Entry an OB2, sonst am ersten neuen M5-OB nach dem BOS; Entry an der M1-Engulfing (Route d), SL ferne Kante des Entry-OB, TP 2R. '
    + 'M5 Swing und intern sowie 1H intern in Trade-Richtung; der 1H-Swing ist nur Merkmal. Je Entry Struktur 2.0' };
// v6: wie v5, nach Philips Durchsicht. Tote Sweeps tragen nichts (M5 Analyse: ein Schluss jenseits des Levels tötet den LS), und der Entry-OB
// nach spätem BOS ist nur der OB, der den BOS auslöst (tradeSetup3LqSweep). Rohdateien .debug/ts3-lq-v6; die von v5 (.debug/ts3-lq) bleiben stehen.
TS3['dob-lq-sweep-v6'] = { ...TS3['dob-lq-sweep-v5'], label: 'v6 · Zwischenstand Jan–Jun · Trade-Setup 3.0 LQ-Sweep + DOB', sort: 19, version: 'dob-lq-sweep-v6', ts3Dir: 'ts3-lq-v6', endDay: '2026-07-01',
  description: 'DOB, dessen OB1-Retest zugleich ein lebender M5-LS im Trend ist (Sweeps der M5 Analyse; ein Schluss jenseits des Levels tötet den LS) mit LS-Reaktion IN wie TS1.1/TS2.0; das Sweep-Extrem (erster M5-Pivot ab dem Touch) ist bis zum Entry nicht überboten. '
    + 'Entry-Bestätigung: interner M5-BOS nach dem Sweep-Extrem. Ist er beim Entstehen des DOB schon da, Entry an OB2. Sonst nur am M5-OB, der den BOS auslöst (von direkt aufeinanderfolgenden OBs der hintere); '
    + 'wird er nicht retestet, kein Trade. Entry an der M1-Engulfing (Route d), SL ferne Kante des Entry-OB, TP 2R. '
    + 'M5 Swing und intern sowie 1H intern in Trade-Richtung; der 1H-Swing ist nur Merkmal. Je Entry Struktur 2.0' };
// v7: wie v6 auf der Top-down-Wurzel, mit M15-OB-Kanten als LQ-Level, Sweep-Level nie in OB1, Suchrichtung als Bedingung und dem BOS-OB
// nur als Entscheider bei mehreren OBs. Rohdateien .debug/ts3-lq-v7; die von v5 und v6 bleiben stehen.
TS3['dob-lq-sweep-v7'] = { ...TS3['dob-lq-sweep-v5'], label: 'v7 · Jan–Jun · Trade-Setup 3.0 LQ-Sweep + DOB', sort: 20, version: 'dob-lq-sweep-v7', ts3Dir: 'ts3-lq-v7', endDay: '2026-07-01',
  description: 'DOB, dessen OB1-Retest zugleich ein lebender M5-LS im Trend ist (LQ-Sweeps der M5 Analyse auf der Top-down-Wurzel, auch M5- und M15-OB-Kanten) mit LS-Reaktion IN; das Sweep-Level liegt nie in OB1, das Sweep-Extrem ist bis zum Entry nicht überboten. '
    + 'Suchrichtung: nur in Richtung des 1H-Trends, mit Major Inducement gegen den 1H-Trend auch die Gegenrichtung. Entry-Bestätigung: interner M5-BOS nach dem Sweep-Extrem. '
    + 'Gibt es einen M5-OB, der den BOS auslöst (und entstand er nicht vor OB2), gilt nur er; wird er nicht retestet, kein Trade. Sonst Entry an OB2 (BOS schon beim DOB da) bzw. am ersten neuen M5-OB nach dem BOS. '
    + 'Entry an der M1-Engulfing (Route d), SL ferne Kante des Entry-OB, TP 2R. M5 Swing und intern sowie 1H intern in Trade-Richtung; der 1H-Swing ist nur Merkmal. Je Entry Struktur 2.0' };
// v8b: dasselbe Setup vom DOB aus (src/tradeSetup3LqSweep.js checkLqSweepDobSetup): Raster jeder M5-Schluss wie die übrigen DOB-Läufe, je DOB
// die Kraftquelle mit Stand Entstehen, dann die Entry-Suche ab dort. Nur Jan–Jun (endDay). Gegen-BOS-Regel B (Philip „yo B“).
TS3['dob-lq-sweep-v8b'] = { ...TS3['dob-lq-sweep-v7'],
  label: 'v8b · Jan–Jun · LQ-Sweep + DOB vom DOB aus', sort: 21, version: 'dob-lq-sweep-v8b', lqDob: true, endDay: '2026-07-01', ts3Dir: undefined,
  description: 'Wie v7, aber vom DOB aus: erst DOBs erkennen, Kraftquelle mit Stand Entstehen des DOB, dann ab dort nach dem Entry suchen (OB2-Engulfing oder neuer M5-OB nach dem internen M5-BOS); erst ein Gegen-BOS-2 setzt den internen M5-BOS zurück' };
if (SYMBOL === 'XAUUSD') Object.assign(RUNS, TS3);
// Jahresläufe Trade-Setup 3.0 für alle Instrumente (Philip 16.12.2026: beide Setups, alle Assets, ganzes Jahr). Konfig wie v4 bzw. v8b;
// v4/v8b bleiben eingefroren. v5 liest die Rohdateien aus .debug/ts3-v5 (ts3Suche.mjs --out ts3-v5).
RUNS[runId('v5')] = { ...TS3['dob-setup-v4'], label: 'v5 · Jahr · Trade-Setup 3.0 HTF-OB', sort: 5, version: 'dob-setup-v5', ts3Dir: 'ts3-v5',
  description: `${TS3['dob-setup-v4'].description}. Jahreslauf 2026 wie v4 auf dem Code-Stand mit fortgeschriebener Kette` };
RUNS[SYMBOL === 'XAUUSD' ? 'dob-lq-sweep-v9' : `dob-lq-sweep-${SYMBOL.toLowerCase()}-v9`] = { ...TS3['dob-lq-sweep-v8b'], endDay: undefined,
  label: 'v9 · Jahr · LQ-Sweep + DOB vom DOB aus', sort: 22, version: 'dob-lq-sweep-v9',
  description: `${TS3['dob-lq-sweep-v8b'].description}. Jahreslauf 2026 (v8b endete Juni)` };
// v6/v10: wie v5/v9 nach der Regel „M5 ohne eigenen Trend ab der 1H-Wurzel = kein Trend“ (marktstruktur.md › Top-down). v5/v9 bleiben stehen.
RUNS[runId('v6')] = { ...RUNS[runId('v5')], label: 'v6 · Jahr · Trade-Setup 3.0 HTF-OB', sort: 6, version: 'dob-setup-v6', ts3Dir: 'ts3-v6',
  description: `${TS3['dob-setup-v4'].description}. Jahreslauf 2026; M5 ohne eigenen Trend ab der 1H-Wurzel zeigt keinen Trend` };
const lqRunId = v => (SYMBOL === 'XAUUSD' ? `dob-lq-sweep-${v}` : `dob-lq-sweep-${SYMBOL.toLowerCase()}-${v}`);
RUNS[lqRunId('v10')] = { ...RUNS[lqRunId('v9')],
  label: 'v10 · Jahr · LQ-Sweep + DOB vom DOB aus', sort: 23, version: 'dob-lq-sweep-v10',
  description: `${TS3['dob-lq-sweep-v8b'].description}. Jahreslauf 2026; M5 ohne eigenen Trend ab der 1H-Wurzel zeigt keinen Trend` };
// v11: wie v10, innere Struktur mit „Docht-Bruch als LS startet Gegenschenkel“ (internerZickzack.js, dob-setup.md › Korrektur bestätigt).
RUNS[lqRunId('v11')] = { ...RUNS[lqRunId('v10')], label: 'v11 · Jahr · LQ-Sweep + DOB · Docht-Bruch als LS startet Gegenschenkel · OB-Kanten keine LQ-Level', sort: 24, version: 'dob-lq-sweep-v11',
  description: `${RUNS[lqRunId('v10')].description}; ein Docht-Bruch des inneren Schenkels, der ein LS ist, startet ab IN einen Gegenschenkel; M5-OB-Kanten zählen nicht mehr als LQ-Level` };
// v7 (HTF-OB) / v12 (LQ-Sweep): Konfig wie v6/v11 auf dem Regel-Stand 18.12.2026. Die Beschreibung nennt alle Regeln seit dem Vorgänger, sonst
// schreibt man Unterschiede der falschen zu. v6/v11 bleiben stehen.
const STAND_18_12 = 'ein Schluss jenseits eines älteren, tieferen Pivots des laufenden Schenkels ist ein interner BOS; ein Schluss jenseits des Starts beendet den Schenkel auf M5 und 1H; '
  + `Target und Fib folgen dem laufenden Trend-Extrem${SYMBOL === 'XAUUSD' ? '; eine M5-FVG unter 5 % der ATR zählt nur mit einem OB-Kerzen-Körper ab 1 × ATR' : ''}`;
const STAND_LABEL = SYMBOL === 'XAUUSD' ? 'kleine FVG nur mit starker Kerze · Target am laufenden Extrem' : 'Target am laufenden Extrem';
RUNS[runId('v7')] = { ...RUNS[runId('v6')], label: `v7 · Jahr · Trade-Setup 3.0 HTF-OB · ${STAND_LABEL}`, sort: 7, version: 'dob-setup-v7', ts3Dir: 'ts3-v7',
  description: `${RUNS[runId('v6')].description}; ein Docht-Bruch des inneren Schenkels, der ein LS ist, startet ab IN einen Gegenschenkel; ${STAND_18_12}` };
RUNS[lqRunId('v12')] = { ...RUNS[lqRunId('v11')], label: `v12 · Jahr · LQ-Sweep + DOB · ${STAND_LABEL}`, sort: 25, version: 'dob-lq-sweep-v12',
  description: `${RUNS[lqRunId('v11')].description}; ein LS aus einem früheren Schenkel trägt das Setup; ${STAND_18_12}` };
// v8 (HTF-OB) / v13 (LQ-Sweep): Konfig wie v7/v12 auf dem Regel-Stand 19.12.2026, zwei neue Regeln in einem Lauf. v7/v12 bleiben stehen.
const STAND_19_12 = 'OB1 darf ein unberührter M5-OB vom vorherigen Handelstag sein, OB2 stammt aus der laufenden Session; '
  + (isArchiveInstrument(SYMBOL) ? 'Pausen mit spätem Kursstart und US-Feiertage zählen als Marktschluss' : 'dünne Minuten nach dem Kursstart zählen nicht als Marktschluss');
RUNS[runId('v8')] = { ...RUNS[runId('v7')], label: 'v8 · Jahr · Trade-Setup 3.0 HTF-OB · unberührter OB1 vom Vortag', sort: 8, version: 'dob-setup-v8', ts3Dir: 'ts3-v8',
  description: `${RUNS[runId('v7')].description}; ${STAND_19_12}` };
RUNS[lqRunId('v13')] = { ...RUNS[lqRunId('v12')], label: 'v13 · Jahr · LQ-Sweep + DOB · unberührter OB1 vom Vortag · 1H Inducement', sort: 26, version: 'dob-lq-sweep-v13',
  description: `${RUNS[lqRunId('v12')].description}; ${STAND_19_12}; zeigt 1H intern gegen den Trade, trägt ihn der Sweep des Setups, wenn er selbst ein lebendes 1H Inducement in 1H-Trendrichtung ist` };
// v9 (HTF-OB) / v14 (LQ-Sweep): Konfig wie v8/v13 mit dem gemeinsamen Struktur-Check (structure2/strukturCheck.js). v8/v13 bleiben stehen.
const STRUKTUR_CHECK = 'auf 1H und M5 endet eine Korrektur am letzten gültigen HL/LH, gültig ab 38,2 % Rücklauf; läuft M5 gegen den Trade, kommt der Entry erst nach dem Bruch '
  + 'des letzten HL (Long: LH); nach dem Bruch kein Entry, solange zum hinteren Entry-OB noch eine FVG offen ist; läuft 1H intern gegen den Trade, der 1H-Swing aber mit, '
  + 'reicht der Bruch der internen M5-Struktur; solange dieser M5-BOS gilt (bis zu einem Gegen-BOS-2), sperrt ein Rücklauf nicht, der M5 intern dreht; nach dem Bruch des HL '
  + 'darf auch ein neuer M5-OB nach OB2 der Entry-OB sein, wenn er der hintere ist; ein DOB trägt nur den ersten Entry';
const CHECK_LABEL = 'HL-Sperre · offene FVG sperrt · 1H intern dagegen wartet auf M5';
RUNS[runId('v9')] = { ...RUNS[runId('v8')], label: `v9 · Jahr · Trade-Setup 3.0 HTF-OB · ${CHECK_LABEL}`, sort: 9, version: 'dob-setup-v9', ts3Dir: 'ts3-v9',
  description: `${RUNS[runId('v8')].description}; ${STRUKTUR_CHECK}` };
RUNS[lqRunId('v14')] = { ...RUNS[lqRunId('v13')], label: `v14 · Jahr · LQ-Sweep + DOB · ${CHECK_LABEL}`, sort: 27, version: 'dob-lq-sweep-v14',
  description: `${RUNS[lqRunId('v13')].description}; ${STRUKTUR_CHECK}; trägt ein 1H Inducement den Trade, gilt die HL-Sperre nicht` };
// v15 (LQ-Sweep): Konfig wie v14. Der Text baut auf v13 auf, weil v14 noch die Ausnahme „1H Inducement hebt die HL-Sperre auf“ nennt. v14 bleibt stehen.
RUNS[lqRunId('v15')] = { ...RUNS[lqRunId('v14')], label: 'v15 · Jahr · LQ-Sweep + DOB · Bruch der M5-Gegenstruktur immer Pflicht · M5-LS lebt bis Extrembruch', sort: 28, version: 'dob-lq-sweep-v15',
  description: `${RUNS[lqRunId('v13')].description}; ${STRUKTUR_CHECK}; läuft M5 gegen den Trade, wartet der Entry auf den Bruch, auch wenn ein 1H Inducement den Trade trägt; `
    + 'ein M5-LS lebt, bis ein Docht sein Sweep-Extrem bricht, ein Schluss jenseits des Levels beendet ihn nicht; das Merkmal Trend-POI auf M5 (keine Trade-Regel) hält seinen LS ebenfalls bis zum Extrembruch' };
const RUN_ID = flag('--run') ?? runId('v0');
const DAYS = flag('--days')?.split(',');
if (process.argv.includes('--r2-off')) {
  if (!DRY) throw new Error('--r2-off nur mit --dry');
  RUNS[RUN_ID].poiOptions = { ...RUNS[RUN_ID].poiOptions, maxOb1Seconds: Infinity };
}
if (!RUNS[RUN_ID]) throw new Error(`Unbekannter Lauf ${RUN_ID}, bekannt: ${Object.keys(RUNS).join(', ')}`);
const root = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '');
let envDir = root;
while (!existsSync(path.join(envDir, '.env')) && path.dirname(envDir) !== envDir) envDir = path.dirname(envDir);

// watch: null, weil der Datei-Watcher sonst das ganze Repo samt .claude/worktrees abläuft: im Hauptordner brach damit jedes
// Modul-Laden nach 60 s ab (transport invoke timed out), bevor gerechnet wurde.
const server = await createServer({ root, envDir, server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', logLevel: 'error' });
try {
  const load = p => server.ssrLoadModule(p);
  const [{ fetchInitialCandles }, { supabase }, { checkDobTradeSetup },
    { evaluateDoubleOrderBlockOutcome }, { markIgnoredCandles, htfObCandles, dobLiveWindowInput }, { berlinDayRangeUtcMs, berlinDateStrFor, berlinOffsetMinutes },
    { dobPoiContext, dobPoiZoneAgeSeconds }, { dobMaxR, dobWideVariant, dobSwingStopVariant }, { createDobCounterDobGate }, { dobTradeFeatures, dobBreakevenFeatures, dobPoiFeatures, dobCounterFeatures, DOB_BREAKEVEN_AT_R_LEVELS, DOB_OPPOSING_M1_FVG_KEY, DOB_POSITION_END_KEY, dobEntryObFeature },
    { dobLsReactionFromRow, dobLqMatchRank }, { fetchAllRows }, { lsReactionRowVerdicts, LS_REACTION_VERSION }, { createDobSwingStopGate }, { SL_ALGO_V1, SL_ALGO_POI_TYPES }, { dobIntradayOutcome },
    { createLiquiditySweepSelector }, { createDobCounterImpulseGate }, { dobCounterLs }, { dobStructure2Chain, dobStructure2Features }] = await Promise.all(['/src/forexCandles.js', '/src/supabaseClient.js', '/src/dobTradeSetup.js',
      '/src/chartTechnik/index.ts', '/src/chartTechnik/index.ts', '/src/berlinTime.js', '/src/dobHtfObPoi.js', '/src/dobMaxR.js', '/src/dobCounterDob.js', '/src/dobTradeFeatures.js',
      '/src/dobLqSweepPoi.js', '/src/dbReadPaging.js', '/src/lsReactionRows.js', '/src/dobSwingStop.js', '/src/slAlgo.js', '/src/dobIntraday.js', '/src/liquiditySweepSelection.js', '/src/dobCounterImpulse.js', '/src/dobCounterLs.js', '/src/dobStructure2Features.js'].map(load));
  const [{ fetchDobTradePins }, { missingDobModelTrades, changedDobRunTrades, dobModelRunIds }, { dobPositionEnds }] = await Promise.all(['/src/pinContext.js', '/src/dobTradeStatistics.js', '/src/dobOnePosition.js'].map(load));
  // Ende eines Laufs, der nicht bis heute rechnet (endDay, ausschließlich); sonst offen.
  const RUN_END_SEC = RUNS[RUN_ID].endDay ? berlinDayRangeUtcMs(RUNS[RUN_ID].endDay).startUtcMs / 1000 : Infinity;
  const LQ = RUNS[RUN_ID].poiType === 'lq_sweep' && !RUNS[RUN_ID].ts3, COUPLED = RUNS[RUN_ID].poiOptions?.coupling === 'causal';
  // trade_setups-Zeilen (alle Detektorversionen) nur für LQ-Sweep-Läufe; LS-Reaktion daraus erst unten mit dem Trendkontext. v3 urteilt je
  // Kandidat selbst (liquiditySweepSelection.js lsReactionVerdict) und braucht die Zeilen nur für die TS1.1-ID.
  const tradeSetupRows = LQ ? await (async () => { const { data, error } = await fetchAllRows((from, to) => supabase.from('trade_setups')
    .select('*,trade_setup_sweeps(price,pivot_time,touched_time,timeframe,is_primary),ob_zones(top,bottom)')
    .eq('instrument', SYMBOL).order('ob_start_time').order('id').range(from, to)); if (error) throw error; return data; })() : undefined;

  const startSec = berlinDayRangeUtcMs(START_DAY).startUtcMs / 1000;
  const cache = dobCandleCache({ outDir: path.join(root, '.debug', 'dob-setup'), symbol: SYMBOL, refresh: process.argv.includes('--refresh'),
    defaultStartSec: startSec, startSec, fetchInitialCandles, supabase });
  const [m5All, m1All, sessions] = [await cache.candles('5m', 300, 300), await cache.candles('1m', 60, 1500), await cache.sessions()];
  const offset = sec => berlinOffsetMinutes(sec * 1000), mark = rows => markIgnoredCandles(rows, sessions, offset);
  // POI: HTF-Zonen und H1-ATR einmal über die ganze Historie wie die Messung (Archiv beginnt 02.01.2026).
  const htf = dobCandleCache({ outDir: path.join(root, '.debug', 'dob-setup'), symbol: SYMBOL, refresh: process.argv.includes('--refresh'),
    defaultStartSec: berlinDayRangeUtcMs('2025-11-15').startUtcMs / 1000, startSec: berlinDayRangeUtcMs('2025-11-15').startUtcMs / 1000,
    fetchInitialCandles, supabase });
  const poiContext = dobPoiContext({ instrument: SYMBOL, m5Candles: mark(m5All), htfCandles: {
    '1h': htfObCandles(mark(await htf.candles('1h', 3600, 200)), sessions, offset),
    '4h': htfObCandles(mark(await htf.candles('4h', 4 * 3600, 100)), sessions, offset) } });
  // Cache-Ordner .debug/dob-setup/ts11: Persistierter Wert aus der TS1.1-Zeit, bewusst nicht umbenannt (Altzeilen/Links/Toggles), Baustein heißt LS-Reaktion.
  const lsReactionCache = LQ && dobCandleCache({ outDir: path.join(root, '.debug', 'dob-setup', 'ts11'), symbol: SYMBOL, refresh: process.argv.includes('--refresh'),
    defaultStartSec: berlinDayRangeUtcMs('2025-11-15').startUtcMs / 1000, startSec: berlinDayRangeUtcMs('2025-11-15').startUtcMs / 1000, fetchInitialCandles, supabase });
  const lsReactionCandles = LQ && { m5: await lsReactionCache.candles('5m', 300, 300), h1: await htf.candles('1h', 3600, 200), d1: await lsReactionCache.candles('1D', 86400, 300) };
  const m1Marked = mark(m1All), m5Marked = mark(m5All);
  const dataEnd = Math.min(m1All.at(-1).time + 60, Math.floor(Date.now() / 1000));
  // LS-Reaktion wie im Chart und im Watcher (lsReactionRowVerdicts, Trend-Policy). Das Urteil hängt nur an Kerzen bis zur Setup-Erkennung,
  // daher einmal zum Datenende. Eigener Cache-Ordner: M5/D1 ab 15.11.2025 für den D1-Anker, ohne die Lauf-Kerzen oben zu verändern.
  const CAUSAL = RUNS[RUN_ID].poiOptions?.selection === 'causal';
  const liquiditySweepSelector = CAUSAL ? createLiquiditySweepSelector({ instrument: SYMBOL, m5Candles: lsReactionCandles.m5,
    h1Candles: lsReactionCandles.h1, d1Candles: lsReactionCandles.d1, sessionConfigs: sessions }) : undefined;
  const tradeSetups = LQ && !COUPLED ? (() => {
    const verdicts = lsReactionRowVerdicts({ rows: tradeSetupRows, instrument: SYMBOL, m5Candles: lsReactionCandles.m5, h1Candles: lsReactionCandles.h1,
      d1Candles: lsReactionCandles.d1, evaluatedAt: dataEnd, sessionConfigs: sessions });
    const counts = Object.groupBy([...verdicts.values()], v => v.status);
    console.log(`LS-Reaktion ${LS_REACTION_VERSION}: ${tradeSetupRows.length} Zeilen · ${Object.entries(counts).map(([k, v]) => `${k} ${v.length}`).join(' · ')}`);
    // Urteil mitgeben: sein witness (bestandene Quelle) ist das LS des POI, nicht die Primär-LS der Zeile.
    return tradeSetupRows.filter(r => verdicts.get(r.id)?.status === 'passed').map(r => dobLsReactionFromRow(r, verdicts.get(r.id)));
  })() : undefined;

  const grid = { symbol: SYMBOL, m5All, m5Marked, m1Marked };
  // Der Lauf entscheidet, welche Setups zählen; die POI kommt aus dem einmal vorberechneten Kontext.
  const counterDobGate = RUNS[RUN_ID].counterDob ? createDobCounterDobGate({ m5Candles: m5Marked, m1Candles: m1Marked, instrument: SYMBOL }) : undefined;
  // SL-Algo 1.0 (Struktur-P2) gemessen für jede POI-Familie ab v1 (mit POI); ob er wirkt, entscheidet erst sl_algo.poiTypes der Konfig.
  // ATR aus demselben POI-Kontext wie der Watcher (dobH1AtrSeries).
  const swingStopGate = RUNS[RUN_ID].version !== 'dob-setup-v0' ? createDobSwingStopGate({ m5Candles: m5Marked, instrument: SYMBOL, atr: poiContext.atr }) : undefined;
  const runSetups = live => ({ setups: RUNS[RUN_ID].pick(checkDobTradeSetup({ ...live, poiType: RUNS[RUN_ID].poiType, poiContext, poiOptions: RUNS[RUN_ID].poiOptions, counterDobGate, swingStopGate, slAlgo: { ...SL_ALGO_V1, poiTypes: SL_ALGO_POI_TYPES }, h1AtrBefore: liquiditySweepSelector?.h1AtrBefore, tradeSetups, ...(COUPLED ? { tradeSetupRows } : {}), liquiditySweepSelector })) });
  // Trade-Setup 3.0: Entries der Jahressuche in der Form der Raster-Trades. Die Rohdateien müssen bis zum selben Datenende reichen.
  const ts3 = RUNS[RUN_ID].ts3 && await (async () => {
    const { tradeSetup3Suche, tradeSetup3Trades, ts3HintererOb2 } = await load('/src/tradeSetup3.js');
    const k = tradeSetup3Suche({ symbol: SYMBOL, ...await tradeSetup3Candles({ root, symbol: SYMBOL, fetchInitialCandles, supabase, berlinDayRangeUtcMs }) });
    const lq = RUNS[RUN_ID].ts3 === 'lq', lqDob = RUNS[RUN_ID].lqDob;
    const teile = lqDob ? [{ dataEnd: k.dataEnd, rows: lqDobRows(k, RUN_END_SEC,
      (await load('/src/tradeSetup3LqSweep.js')).checkLqSweepDobSetup) }]
      : (dir => readdirSync(dir).filter(f => f.startsWith(`${SYMBOL}-`)).map(f => JSON.parse(readFileSync(path.join(dir, f), 'utf8'))))(path.join(root, '.debug', RUNS[RUN_ID].ts3Dir ?? (lq ? 'ts3-lq' : 'ts3')));
    if (!teile.length || teile.some(t => t.dataEnd !== k.dataEnd)) throw new Error(`Jahressuche fehlt oder hat ein anderes Datenende als die Kerzen (${k.dataEnd}): ${lq ? 'Rohdateien der früheren LQ-Suche fehlen' : 'erst analysis/ts3-jahressuche/ts3Suche.mjs laufen lassen'}`);
    const sign = t => (t.direction === 'long' ? 1 : -1);
    // LQ-Sweep + DOB: POI = der gesweepte M5-LS bis zum Sweep-Extrem; chart.secondOrderBlock ist der Entry-OB (SL an seiner fernen Kante).
    if (lq) return { k, trades: (await load('/src/tradeSetup3LqSweep.js')).tradeSetup3LqSweepTrades(teile.flatMap(t => t.rows)).filter(t => t.entryTime >= startSec).map(t => ({
      id: `dob:${SYMBOL}:${sign(t)}:${t.ob1.startTime}:${t.ob2.startTime}:d`, direction: t.direction, route: 'd', recognizedAt: t.entryTime, entryTime: t.entryTime,
      entryPrice: t.entryPrice, stopPrice: t.stopPrice, stopAnchor: 'm5FarEdge', outcome: k.ausgang(t), traeger: 1,
      kraftquelle: { top: Math.max(t.ls.preis, t.extrem.preis), bottom: Math.min(t.ls.preis, t.extrem.preis), startTime: t.ls.zeit, retestZeit: t.ls.sweepZeit },
      poiFeatures: dobPoiFeatures({ kind: 'ts11', match: 'causal', lsSource: 'causal', lsCount: 1, lsPrice: t.ls.preis, lsPivotTime: t.ls.zeit, lsTouchedTime: t.ls.sweepZeit, coupling: { r1: { extreme: t.extrem.preis } } }),
      chart: { firstOrderBlockStart: t.ob1.startTime, secondOrderBlockStart: t.ob2.startTime, secondOrderBlock: t.entryOb } })) };
    return { k, trades: tradeSetup3Trades(teile.flatMap(t => t.rows)).filter(t => t.entryTime >= startSec).map(t => {
      const ob1 = t.ob1.find(o => ts3HintererOb2({ ob1: [o] }));
      return { id: `dob:${SYMBOL}:${sign(t)}:${ob1.startTime}:${t.ob2.startTime}:d`, direction: t.direction, route: 'd', recognizedAt: t.entryTime, entryTime: t.entryTime,
        entryPrice: t.entryPrice, stopPrice: t.stopPrice, stopAnchor: 'm5FarEdge', outcome: k.ausgang(t), kraftquelle: t.quelle, traeger: t.ob1.length,
        chart: { firstOrderBlockStart: ob1.startTime, secondOrderBlockStart: t.ob2.startTime, secondOrderBlock: t.entryOb ?? t.ob2 } };
    }) };
  })();
  // v8: Raster wie collectDobSetups der übrigen DOB-Läufe; die Kette je Entry-Zeit einmal über alle Rasterschritte (Freigabe-Auflage).
  // Fortschritt je Berliner Monat auf stderr: erledigt/gesamt Rasterschritte.
  function lqDobRows(k, endSec, checkLqSweepDobSetup) {
    // Die Kette schreibt tradeSetup3Suche fort (kettenVerlauf); Urteile sind je Kandidat memoisiert (memo, räumt alte DOBs selbst ab).
    const memo = new Map(), t0 = Date.now(), { kette, dob } = k;
    let monat = null;
    const progress = (i, n, at) => { const t = berlinDateStrFor(at - 1).slice(0, 7); if (t !== monat || i === n) { monat = t;
      process.stderr.write(`${RUN_ID} ${t} · ${i}/${n} Rasterschritte · ${Math.round((Date.now() - t0) / 1000)} s\n`); } };
    const grid = { symbol: SYMBOL, m5All: k.m5Marked, m5Marked: k.m5Marked, m1Marked: k.m1Marked };
    const { setups } = collectDobSetups(grid, { startSec, dataEnd: Math.min(k.dataEnd, endSec), dobLiveWindowInput, progress,
      keep: DAYS && (at => DAYS.includes(berlinDateStrFor(at - 1))),
      checkDobTradeSetup: live => checkLqSweepDobSetup({ ...live, kette, dob, memo }) });
    return [...setups.values()];
  }
  const trades = ts3 ? ts3.trades : dobGridTrades(collectDobSetups(grid, { startSec, dataEnd, checkDobTradeSetup: runSetups, dobLiveWindowInput,
    keep: DAYS && (at => DAYS.includes(berlinDateStrFor(at - 1))) }).setups,
    grid, dataEnd, evaluateDoubleOrderBlockOutcome);
  const carrying = new Map();
  for (const t of trades) carrying.set(dobEntryKey(t), (carrying.get(dobEntryKey(t)) ?? 0) + 1);
  if (ts3) for (const t of trades) carrying.set(dobEntryKey(t), t.traeger);
  const unique = uniqueDobTrades(trades);
  // Gegen-DOB-Status je Trade über alle tragenden Paare, bester gewinnt (none > dead > live): wie die Dedup „bleibt, sobald ein Paar passiert“.
  const RANK = { none: 0, dead: 1, live: 2 }, counterStatus = new Map();
  for (const t of trades) { const s = t.counterDob?.status, k = dobEntryKey(t); if (s && (!counterStatus.has(k) || RANK[s] < RANK[counterStatus.get(k)])) counterStatus.set(k, s); }
  // LQ-Sweep: stärkste Verbindung über alle tragenden Paare (dobLqMatchRank, wie je Paar).
  const bestPoi = new Map(), poiRank = dobLqMatchRank;
  if (LQ) for (const t of trades) { const k = dobEntryKey(t); if (t.poi && (!bestPoi.has(k) || poiRank(t.poi) < poiRank(bestPoi.get(k)))) bestPoi.set(k, t.poi); }

  // v3d-Merkmale (Gegenimpuls, Gegen-LS), Schlüssel in src/dobTradeFeatures.js. Gegenimpuls: M5 ab 3 Tagen vor OB2 (≥ 1 Tag Vorlauf auch
  // über das Wochenende), H1-ATR wie R3 aus dem LQ-Algo.
  let counterImpulseGate;
  const counterFeatures = t => dobCounterFeatures({
    counterImpulse: (counterImpulseGate ??= createDobCounterImpulseGate({ m5Marked, h1AtrBefore: liquiditySweepSelector.h1AtrBefore }))({ ...t, ob2Start: t.chart.secondOrderBlockStart }),
    counterLs: dobCounterLs({ select: liquiditySweepSelector, direction: t.direction,
      ob1: { startTime: t.chart.firstOrderBlockStart, recognizedAt: t.chart.firstOrderBlockKnown, ...t.chart.firstOrderBlock } }) });
  // Struktur 2.0 je Entry: Kerzen roh wie vom Chart geladen, Fenster und Markierung macht dobStructure2Chain.
  const str2Candles = RUNS[RUN_ID].structure2Features && !ts3 && { '4h': await htf.candles('4h', 4 * 3600, 100), '1h': await htf.candles('1h', 3600, 200),
    '15m': await htf.candles('15m', 900, 700), '5m': await lsReactionCache.candles('5m', 300, 300) };
  // Trade-Setup 3.0 nimmt die Kette der Suche (gleiches Pane-Fenster, zusätzlich der interne Zickzack).
  const str2Features = t => dobStructure2Features({ asOf: t.entryTime, direction: t.direction,
    chain: ts3 ? ts3.k.kette(t.entryTime) : dobStructure2Chain({ instrument: SYMBOL, candles: str2Candles, sessions, offset, asOf: t.entryTime }) });
  const rows = unique.map(t => ({ id: `${RUN_ID}:${t.id}`, run_id: RUN_ID, instrument: SYMBOL,
    direction: t.direction, route: t.route, setup_id: t.id, carrying_setups: carrying.get(dobEntryKey(t)), recognized_at: t.recognizedAt,
    entry_time: t.entryTime, entry_price: t.entryPrice, stop_price: t.stopPrice, target_price: t.outcome.targetPrice,
    outcome: t.outcome.status, outcome_reason: t.outcome.reason ?? null, exit_time: t.outcome.recognizedAt ?? null,
    exit_price: t.outcome.exitPrice ?? null,
    ...(({ maxR, slHit, ambiguousR }) => ({ max_r: maxR, sl_hit: slHit, ambiguous_r: ambiguousR }))(dobMaxR(t, { candles: m1Marked, dataEnd, instrument: SYMBOL })),
    // Weite SL-Variante (ferne OB2-Kante) nur, wo der SL am Retest-Extrem liegt; sonst null (eng = weit).
    ...(wide => ({ wide_max_r: wide?.maxR ?? null, wide_sl_hit: wide?.slHit ?? null, wide_ambiguous_r: wide?.ambiguousR ?? null,
      wide_risk_usd: wide?.riskUsd ?? null }))(dobWideVariant(t, { candles: m1Marked, dataEnd, instrument: SYMBOL })),
    // SL-Algo 1.0: nur bei Anti-Confluence „breit“ mit M15-P2, sonst null (Trade bleibt beim DOB-SL).
    ...(swing => ({ swing_max_r: swing?.maxR ?? null, swing_sl_hit: swing?.slHit ?? null, swing_ambiguous_r: swing?.ambiguousR ?? null,
      swing_risk_usd: swing?.riskUsd ?? null, swing_stop_price: swing?.stopPrice ?? null,
      // Zusätzliche Messgröße „Ziel bis Tagesende“ (src/dobIntraday.js), mit DOB-SL und mit SL-Algo; kein Filter.
      ...(day => ({ intraday_max_r: day?.maxR ?? null, intraday_close_r: day?.closeR ?? null }))(dobIntradayOutcome(t, { candles: m1Marked, dataEnd, instrument: SYMBOL })),
      ...(day => ({ swing_intraday_max_r: day?.maxR ?? null, swing_intraday_close_r: day?.closeR ?? null }))(swing
        ? dobIntradayOutcome({ ...t, stopPrice: swing.stopPrice }, { candles: m1Marked, dataEnd, instrument: SYMBOL, rScale: Math.abs(t.entryPrice - t.stopPrice) / swing.riskUsd }) : null) }))(dobSwingStopVariant(t, { candles: m1Marked, dataEnd, instrument: SYMBOL })),
    counter_dob_status: counterStatus.get(dobEntryKey(t)) ?? null,
    // Konfig-Merkmale als jsonb (Philip): Schlüssel nur in src/dobTradeFeatures.js, gelesen über dobRowGuardrailReason.
    // Teilprofit mit SL auf Entry: Rest-Verlauf je gespeicherter Stufe (DOB_BREAKEVEN_AT_R_LEVELS), gerechnet in src/dobPartialProfit.js.
    features: { ...dobTradeFeatures({ m5Candles: m5Marked, entryTime: t.entryTime, direction: t.direction }),
      ...Object.assign({}, ...DOB_BREAKEVEN_AT_R_LEVELS.map(atR => dobBreakevenFeatures(atR, dobMaxR(t, { candles: m1Marked, dataEnd, instrument: SYMBOL, breakevenAtR: atR })))),
      [DOB_POSITION_END_KEY]: dobPositionEnds({ direction: t.direction, entryTime: t.entryTime, entryPrice: t.entryPrice, stopPrice: t.stopPrice,
        swingStopPrice: t.swingStop?.stop?.stopPrice ?? null }, { candles: m1Marked, dataEnd, instrument: SYMBOL }),
      ...(LQ ? dobPoiFeatures(bestPoi.get(dobEntryKey(t))) : {}), ...(t.poiFeatures ?? {}), ...(ts3 ? dobEntryObFeature(t.chart.secondOrderBlock) : {}), ...(RUNS[RUN_ID].counterFeatures ? counterFeatures(t) : {}),
      // Gegen-FVG M1: dasselbe Merkmal wie im Watcher, aus checkDobTradeSetup (Setup der letzten Sichtung).
      ...(RUNS[RUN_ID].counterFeatures ? { [DOB_OPPOSING_M1_FVG_KEY]: t.features?.[DOB_OPPOSING_M1_FVG_KEY] ?? null } : {}),
      ...(RUNS[RUN_ID].structure2Features ? str2Features(t) : {}) },
    first_ob_start: t.chart.firstOrderBlockStart, second_ob_start: t.chart.secondOrderBlockStart,
    // poi_kind 'ts11': Persistierter Wert aus der TS1.1-Zeit, bewusst nicht umbenannt (Altzeilen/Links/Toggles), Baustein heißt LS-Reaktion.
    ...(LQ ? (poi => ({ poi_kind: 'ts11', poi_distance_usd: poi.gapUsd, poi_zone_top: poi.zone.top, poi_zone_bottom: poi.zone.bottom,
      poi_zone_start: poi.zoneStartTime, poi_gap_seconds: t.chart.firstOrderBlockStart - poi.zoneStartTime }))(bestPoi.get(dobEntryKey(t)))
    // Trade-Setup 3.0: POI = die Kraftquelle (1H-OB-Retest, in dessen Box der interne M5-Schenkel beginnt); Abstand/ATR/Touch-Art misst der Algo nicht.
    : ts3 ? { poi_kind: t.poiFeatures ? 'ts11' : 'ob_1h', poi_zone_top: t.kraftquelle.top, poi_zone_bottom: t.kraftquelle.bottom, poi_zone_start: t.kraftquelle.startTime,
      poi_zone_age_seconds: t.kraftquelle.retestZeit - t.kraftquelle.startTime }
    : RUNS[RUN_ID].version === 'dob-setup-v0' ? {} : { poi_kind: `ob_${t.poi.timeframe.toLowerCase()}`, poi_distance_usd: t.poi.distanceUsd,
      poi_atr: t.poi.atr, poi_distance_atr: t.poi.distanceAtr,
      poi_gap_seconds: t.chart.firstOrderBlockStart - t.poi.zoneRecognizedAt,
      poi_zone_top: t.poi.zone.top, poi_zone_bottom: t.poi.zone.bottom,
      poi_zone_start: t.poi.zoneStartTime, poi_retest_kind: t.poi.retestKind, poi_retest_age_seconds: t.poi.retestAgeSeconds,
      poi_zone_age_seconds: dobPoiZoneAgeSeconds(t.poi, t.chart.firstOrderBlockStart) }) }));

  const total = aggregateDobByMonth(unique.map(t => ({ recognizedAt: t.recognizedAt, entries: { [t.route]: { status: 'ready', outcome: t.outcome } } })),
    p => berlinDateStrFor(p.recognizedAt).slice(0, 7), ts3 ? ['d'] : undefined).total;
  console.log(`${RUNS[RUN_ID].version} · ${START_DAY} → ${berlinDateStrFor(dataEnd)} · ${trades.length} Trades mit Entry · ${rows.length} einmalig`);
  console.table(Object.entries(total.routes).map(([route, c]) => ({ route, success: c.success, loss: c.loss, ambiguous: c.ambiguous,
    open: c.open, unknown: c.unknown, winrate: c.winrate == null ? '–' : `${(c.winrate * 100).toFixed(1)}%`, sumR: c.sumR })));
  console.log('max_r:', JSON.stringify(Object.fromEntries([...Map.groupBy(rows, r => r.max_r)].sort((x, y) => x[0] - y[0]).map(([k, v]) => [k, v.length]))));
  // Abgleich: Ziel 2R aus max_r/sl_hit muss dem gespeicherten Ausgang entsprechen (gleicher Verfolgungszeitraum).
  console.log('2R aus max_r:', JSON.stringify({ win: rows.filter(r => r.max_r >= 2).length, loss: rows.filter(r => r.max_r < 2 && r.sl_hit && !(r.ambiguous_r >= 2)).length,
    open: rows.filter(r => r.max_r < 2 && !r.sl_hit).length, outcomeWin: rows.filter(r => r.outcome === 'success').length, outcomeLoss: rows.filter(r => r.outcome === 'loss').length }));
  if (flag('--dump')) (await import('node:fs')).writeFileSync(flag('--dump'), JSON.stringify(rows));
  // Mustertrades: fällt einer aus dem Lauf, wird nichts geschrieben (Philip: „darf nicht rausfliegen“). --allow-missing-model nur bewusst.
  // „LQ-Sweep + DOB“ ist ein eigenes Setup in der LQ-Sweep-Familie: die Mustertrades des LS-Reaktion-Setups (Läufe v1–v3d) gehören nicht hinein,
  // geprüft werden die Pins aller Läufe dieses Setups bis zum gerechneten (dobModelRunIds).
  const missingModels = missingDobModelTrades((await fetchDobTradePins(SYMBOL)).filter(p => (!DAYS || DAYS.includes(berlinDateStrFor(p.dobTradeContext?.entry_time)))
    && (RUNS[RUN_ID].ts3 !== 'lq' || dobModelRunIds(RUNS, RUN_ID).includes(p.dobTradeContext?.run_id))), rows, { poiType: RUNS[RUN_ID].poiType, fromSec: startSec, toSec: RUN_END_SEC });
  for (const pin of missingModels) console.error(`Mustertrade fehlt: ${pin.dobTradeContext.direction} ${berlinDateStrFor(pin.dobTradeContext.entry_time)} (Pin ${pin.id}${pin.dealingRangeId ? `, DR #${pin.dealingRangeId}` : ''})`);
  if (missingModels.length && !process.argv.includes('--allow-missing-model')) { console.error('Abbruch: Mustertrade(s) fehlen im Lauf.'); process.exitCode = 1; }
  // DOB-Setup = TS1.1 + DOB (Philip): eine LQ-Sweep-Zeile der kausalen Kopplung ohne LS-Reaktion „passed“ wird nie geschrieben. Die Regel
  // stand lange nur in der Doku; dieser Wächter und test/dobLqSweepCoupling.test.js halten sie im Code fest. Kein Schalter zum Umgehen.
  const withoutTs11 = COUPLED ? rows.filter(r => r.features?.poi_ls_reaction?.status !== 'passed') : [];
  for (const r of withoutTs11) console.error(`LQ-Sweep-DOB ohne TS1.1 mit LS-Reaktion passed: ${r.id} (${JSON.stringify(r.features?.poi_ls_reaction ?? null)})`);
  if (withoutTs11.length) { console.error('Abbruch: LQ-Sweep-DOB ohne TS1.1 (LS-Reaktion passed).'); process.exitCode = 1; }
  // Geometrisch gekoppelt, aber ohne kausalen Sweep: zählen und melden, kein Rückfall auf den LS der LS-Reaktion-Zeile.
  if (CAUSAL) console.log(`LS kausal: ${rows.filter(r => r.features?.poi_ls_source === 'causal').length} · ohne kausalen Sweep: ${rows.filter(r => r.features?.poi_ls_source === 'none').length}`);
  const { data: storedRun, error: runError } = await supabase.from('dob_trade_setup_runs').select('data_end').eq('id', RUN_ID).eq('instrument', SYMBOL).limit(1);
  const { data: stored, error: storedError } = await fetchAllRows((from, to) => supabase.from('dob_trade_setups').select('id,outcome')
    .eq('run_id', RUN_ID).eq('instrument', SYMBOL).order('id').range(from, to));
  if (runError || storedError) throw runError ?? storedError;
  const changed = changedDobRunTrades(stored, rows, { dataEnd: storedRun[0]?.data_end });
  if (changed.length) console.error(`${changed.length} gespeicherte Trades ändern sich, z.B. ${JSON.stringify(changed.slice(0, 3))}`);
  if (changed.length && !process.argv.includes('--allow-changed-trades')) {
    console.error('Abbruch: Algo-Änderung, dafür einen neuen Lauf anlegen (--allow-changed-trades nur bewusst).'); process.exitCode = 1;
  }
  if (DRY || process.exitCode) process.exit(process.exitCode ?? 0);
  // Nach 8–10 min Rechnen ist die gepoolte Verbindung oft serverseitig zu (fetch failed: ECONNRESET/ECONNABORTED); der Ersatz ist idempotent.
  const write = () => supabase.rpc('replace_dob_trade_setups', { p_run: { id: RUN_ID, label: RUNS[RUN_ID].label, description: RUNS[RUN_ID].description, sort: RUNS[RUN_ID].sort, setup_version: RUNS[RUN_ID].version, poi_type: RUNS[RUN_ID].poiType, data_end: dataEnd },
    p_instrument: SYMBOL, p_rows: rows });
  let { data, error } = await write();
  for (let i = 0; i < 2 && /fetch failed/.test(error?.message ?? ''); i++) ({ data, error } = await write());
  if (error) throw error;
  console.log(`dob_trade_setups: ${data} Zeilen für Lauf ${RUN_ID} geschrieben`);
} finally {
  await server.close();
}
