// Zeigt der DOB-Indikator im Chart das Paar eines Treffers zum Entry? Der Chart zeichnet result.pairs aus den letzten
// TRADE_SETUP_M5_CANDLE_COUNT M5-Kerzen: ohne Route d erst mit fertiger M1-FVG an OB2 (amEntry), mit Route d (engulfingRoute, so ruft
// useDoubleOrderBlockChart.js auf) schon am Schluss der Engulfing (mitD). Trägt je Zeile mit allen acht Bedingungen das Feld chart in die Rohdateien ein; den Abschnitt schreibt ts3Bericht.mjs.
// Aufruf: node analysis/ts3-jahressuche/ts3DobSichtbar.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ladeTs3, root } from './ts3Laden.mjs';
import { ts3Kern } from './ts3Kern.mjs';
import { dobGridInputAt, DOB_LIVE_LOOKBACK_SEC } from '../../src/chartTechnik/index.ts';

const SYMBOL = 'XAUUSD', M5_ANZAHL = 2500, SPAETER = [5, 15, 30, 60, 120];
const ctx = await ladeTs3(SYMBOL), k = ts3Kern({ symbol: SYMBOL, ...ctx }), dir = path.join(root, '.debug', 'ts3');
const bis = (rows, t, sec, n) => { let hi = rows.length; while (hi > 0 && rows[hi - 1].time + sec > t) hi--; return rows.slice(Math.max(0, hi - n), hi); };
// Eingabe wie doubleOrderBlockData.js + doubleOrderBlockInput.js bei Replay T.
const chart = (T, options) => ctx.dob.detectDoubleOrderBlocks({ instrument: SYMBOL, evaluatedAt: T, m5Candles: bis(k.m5Marked, T, 300, M5_ANZAHL), m1Candles: bis(k.m1Marked, T, 60, M5_ANZAHL * 5 + 5), ...(options && { options }) });
for (const f of fs.readdirSync(dir).filter(f => f.startsWith(`${SYMBOL}-`))) {
  const teil = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  for (const r of teil.rows.filter(r => Object.values(r.okOhneTod).every(Boolean))) {
    const E = r.entryTime, ist = p => p.direction === r.direction && p.secondOrderBlock.startTime === r.ob2.startTime;
    const c = chart(E, { retests: true });
    const suche = ctx.dob.detectDoubleOrderBlocks({ ...ctx.dobLiveWindowInput(dobGridInputAt({ symbol: SYMBOL, m5Marked: k.m5Marked, m1Marked: k.m1Marked }, E, DOB_LIVE_LOOKBACK_SEC)), options: { retests: true } });
    const neu = !r.chart, d = chart(E, { engulfingRoute: true }).pairs.filter(ist);
    if (neu) console.log('NEU', JSON.stringify({ sucheOhneD: suche.pairs.filter(ist).map(p => ({ ab: p.recognizedAt, a: p.entries.a?.status, b: p.entries.b?.status })), retests: (suche.retests ?? []).filter(ist).length, ohneEntry: suche.stats.pairsWithoutEntry, d: d.map(p => ({ ab: p.recognizedAt, fvg: p.secondReaction?.recognizedAt ?? null, hold: p.firstRetestHold })) }));
    r.chart = { mitD: d.some(p => p.entries.d?.entryTime === E), amEntry: c.pairs.some(ist), alsRetest: (c.retests ?? []).some(ist), sucheAls: suche.pairs.some(ist) ? 'paar' : (suche.retests ?? []).some(ist) ? 'retest' : 'fehlt',
      spaeter: SPAETER.find(m => chart(E + m * 60).pairs.some(ist)) ?? null };
    console.log(new Date(E * 1000).toISOString(), r.direction, JSON.stringify(r.chart));
  }
  fs.writeFileSync(path.join(dir, f), JSON.stringify(teil));
}
await ctx.server.close();
