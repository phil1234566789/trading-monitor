// Trockenlauf „eine Position gleichzeitig“ für den dob-watcher (src/dobOnePosition.js): welche gesendeten Entry-Alarme aus
// dob_alarm_events wären gesperrt worden, weil die Position des vorigen gesendeten Alarms (gleiches Instrument, gleiche POI-Familie)
// noch lief? Entry, SL und TP aus dem Alarmtext, Ende auf M1 (letzter TP oder SL, nach TP1 mit „SL auf Entry“ der Entry). Nur lesend.
// Schreibt analysis/dob-setup/watcher-one-position-dry.json.
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { dobCandleCache } from './dobCandleCache.mjs';

const root = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '');
let envDir = root;
while (!existsSync(path.join(envDir, '.env')) && path.dirname(envDir) !== envDir) envDir = path.dirname(envDir);
const server = await createServer({ root, envDir, server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
try {
  const [{ supabase }, bt, op, { evaluateDoubleOrderBlockOutcome }, { fetchInitialCandles }, { fetchAllRows }] = await Promise.all(['/src/supabaseClient.js', '/src/berlinTime.js',
    '/src/dobOnePosition.js', '/src/doubleOrderBlockOutcome.js', '/src/forexCandles.js', '/src/dbReadPaging.js'].map(p => server.ssrLoadModule(p)));
  const { data: events, error } = await fetchAllRows((from, to) => supabase.from('dob_alarm_events').select('id,instrument,poi_type,direction,signal_at,text')
    .eq('phase', 'entry').eq('status', 'sent').is('guardrail', null).order('signal_at').order('id').range(from, to));
  if (error) throw error;
  const num = s => Number(s.replace(/\./g, '').replace(',', '.'));
  const out = { generatedAt: new Date().toISOString(), groups: {} }, entries = [];
  for (const instrument of [...new Set(events.map(e => e.instrument))]) {
    const list = events.filter(e => e.instrument === instrument), startSec = Math.floor(Date.parse(list[0].signal_at) / 1000) - 86400;
    const cache = dobCandleCache({ outDir: path.join(root, '.debug', 'dob-watcher-dry'), symbol: instrument, refresh: false, defaultStartSec: startSec, startSec, fetchInitialCandles, supabase });
    const m1 = await cache.candles('1m', 60, 1500), dataEnd = m1.at(-1).time + 60;
    for (const e of list) {
      const entryTime = Math.floor(Date.parse(e.signal_at) / 1000), entryPrice = num(e.text.match(/\nEntry ([\d.,]+)/)[1]), stopPrice = num(e.text.match(/ · SL ([\d.,]+)/)[1]);
      const tps = [...e.text.matchAll(/TP\d? ([\d,]+)R @ ([\d.,]+)/g)], tp = tps.at(-1), targetPrice = tp ? num(tp[2]) : null, risk = Math.abs(entryPrice - stopPrice);
      const be = tps.length > 1 && e.text.includes('danach SL auf Entry') ? Math.abs(num(tps[0][2]) - entryPrice) / risk : null;
      const o = targetPrice == null ? null : evaluateDoubleOrderBlockOutcome({ direction: e.direction, entryTime, entryPrice, stopPrice, candles: m1.filter(c => c.time >= entryTime), evaluatedAt: dataEnd,
        instrument, rMultiple: Math.abs(targetPrice - entryPrice) / risk, breakevenAtR: be });
      entries.push({ e, entryTime, endTime: o == null || o.status === 'unknown' ? entryTime : o.recognizedAt, key: `${instrument}:${e.poi_type}`, direction: e.direction, status: o?.status ?? 'kein TP im Text', tp: tp?.[1] ?? null });
    }
  }
  const blocked = op.dobOpenPositionBlocked(entries), when = s => bt.formatDatedTime(s);
  for (const [key, list] of Map.groupBy(entries, x => x.key)) {
    const wr = l => { const w = l.filter(x => x.status === 'success').length, n = l.filter(x => x.status === 'loss').length + w; return `${n ? (w / n * 100).toFixed(1) : '–'} % (${w}/${n})`; };
    let open = null; const rows = [];
    for (const x of list) { if (blocked.has(x)) rows.push({ richtung: x.direction, entry: when(x.entryTime), ergebnis: x.status, tpR: x.tp, sperrendePosition: `${open.direction} ${when(open.entryTime)}, Ende ${open.endTime ? when(open.endTime) : 'offen'}`, chart: x.e.text.split('\n').at(-1) }); else open = x; }
    const status = Object.fromEntries([...Map.groupBy(list, x => x.status)].map(([k, l]) => [k, l.length]));
    out.groups[key] = { gesendet: list.length, status, waerenGesperrt: rows.length, wrVorher: wr(list), wrNachher: wr(list.filter(x => !blocked.has(x))), wrGesperrte: wr(list.filter(x => blocked.has(x))), gesperrt: rows };
    console.log(`${key}: ${JSON.stringify(status)}`);
    console.log(`${key}: ${list.length} gesendet, ${rows.length} wären gesperrt · WR vorher ${wr(list)} · nachher ${out.groups[key].wrNachher} · gesperrte ${out.groups[key].wrGesperrte}`);
    for (const r of rows) console.log(`  ${r.richtung} ${r.entry} (${r.ergebnis}, TP ${r.tpR}R) ← ${r.sperrendePosition}`);
  }
  await fs.writeFile(path.join(root, 'analysis', 'dob-setup', 'watcher-one-position-dry.json'), JSON.stringify(out, null, 1));
} finally { await server.close(); }
