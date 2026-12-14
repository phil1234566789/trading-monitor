// DOB-EINE-POSITION (Messung zur Regel src/dobOnePosition.js): Wirkung von „eine Position gleichzeitig“ je Lauf, vorher/nachher,
// Winrate und Max-DD zuerst, je Halbjahr. Ohne Konfig (TP 2R) und mit gespeicherter Konfig; dazu die Variante „nur gleiche Richtung
// sperrt“ und für XAU das genaue Positionsende nach Konfig-TP aus den M1-Kerzen (der Lauf speichert nur den 2R-Ausgang).
// Schreibt analysis/dob-setup/lab-one-position-2026.json. Nur lesend.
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
  const L = p => server.ssrLoadModule(p);
  const [{ supabase }, st, g, pp, bt, { fetchAllRows }, op, poi, cp, rs, { evaluateDoubleOrderBlockOutcome }, { markIgnoredCandles }, { fetchInitialCandles }, { dobRunTradeChartUrl }] = await Promise.all(
    ['/src/supabaseClient.js', '/src/dobTradeStatistics.js', '/src/dobGuardrails.js', '/src/dobPartialProfit.js', '/src/berlinTime.js', '/src/dbReadPaging.js',
      '/src/dobOnePosition.js', '/src/dobPoiType.js', '/src/dobChartPositions.js', '/src/dobRowStop.js', '/src/doubleOrderBlockOutcome.js', '/src/chartTechnik/index.ts',
      '/src/forexCandles.js', '/src/dobAlarm.js'].map(L));
  const carriers = [{ instrument: 'XAUUSD', run: 'dob-setup-v4', poiType: 'htf_ob' },
    ...['XAUUSD', 'GBPUSD', 'EURUSD'].flatMap(instrument => ['htf_ob', 'lq_sweep'].map(poiType => ({ instrument, poiType, run: poi.dobCanonicalRunId(instrument, poiType) })))];
  const r1 = v => Math.round(v * 10) / 10;
  const stats = (rows, k) => { const s = st.dobTotalStats(rows, k); return { n: rows.length, win: s.success, loss: s.loss, wr: s.winrate == null ? null : r1(s.winrate * 100), maxDd: s.maxDd, sumR: s.sumR }; };
  const halves = (rows, k) => ({ gesamt: stats(rows, k), ...Object.fromEntries(st.DOB_HALVES.map(h => [h, stats(rows.filter(r => st.dobTradeHalf(r) === h), k)])) });
  // Genaues Positionsende nach Konfig (XAU, M1): Ziel bzw. Rest nach Teilprofit bis TP, SL oder Entry; offen = null.
  const startSec = bt.berlinDayRangeUtcMs('2026-01-01').startUtcMs / 1000;
  const cache = dobCandleCache({ outDir: path.join(root, '.debug', 'dob-setup'), symbol: 'XAUUSD', refresh: false, defaultStartSec: startSec, startSec, fetchInitialCandles, supabase });
  const m1 = markIgnoredCandles(await cache.candles('1m', 60, 1500), await cache.sessions(), s => bt.berlinOffsetMinutes(s * 1000)), dataEnd = m1.at(-1).time + 60;
  const lowerBound = t => { let lo = 0, hi = m1.length; while (lo < hi) { const m = (lo + hi) >> 1; if (m1[m].time < t) lo = m + 1; else hi = m; } return lo; };
  // Genaues Ende über die Lib (pos_end wie der Fill es speichern wird), gegengeprüft mit einer direkten Auswertung zum Konfig-TP.
  const direct = (cfg, row) => { const tp = g.dobRowConfigTpR(cfg, row), stopPrice = rs.dobRowStopPrice(cfg, row), swing = stopPrice !== row.stop_price, plan = swing ? null : g.dobPartialPlan(cfg, tp);
    const o = evaluateDoubleOrderBlockOutcome({ direction: row.direction, entryTime: row.entry_time, entryPrice: row.entry_price, stopPrice, candles: m1.slice(lowerBound(row.entry_time)),
      evaluatedAt: dataEnd, instrument: 'XAUUSD', rMultiple: tp * Math.abs(row.entry_price - row.stop_price) / Math.abs(row.entry_price - stopPrice), breakevenAtR: plan?.be ? plan.atR : null });
    return row.outcome === 'unknown' ? row.entry_time : o.recognizedAt ?? (o.status === 'unknown' ? o.checkedThrough : null); };
  const ends = new Map(); let checked = 0;
  const exactEnd = (cfg, row) => { if (!ends.has(row)) ends.set(row, op.dobPositionEnds({ direction: row.direction, entryTime: row.entry_time, entryPrice: row.entry_price, stopPrice: row.stop_price,
      swingStopPrice: row.swing_stop_price ?? null }, { candles: m1.slice(lowerBound(row.entry_time)), dataEnd, instrument: 'XAUUSD' }));
    const end = op.dobRowPositionEnd(cfg, { ...row, features: { ...row.features, pos_end: ends.get(row) } }), want = direct(cfg, row);
    if (end !== want) throw new Error(`Positionsende weicht ab: ${row.id} Lib ${end} direkt ${want}`);
    checked++; return end; };

  const out = { generatedAt: new Date().toISOString(), rule: 'src/dobOnePosition.js', carriers: {} };
  for (const c of carriers) {
    const { data: rows, error } = await fetchAllRows((from, to) => supabase.from('dob_trade_setups').select('*').eq('instrument', c.instrument).eq('run_id', c.run)
      .order('entry_time').order('id').range(from, to));
    if (error) throw error;
    if (!rows.length) { out.carriers[`${c.instrument} ${c.run}`] = { trades: 0 }; continue; }
    const { data: cfgRow, error: e2 } = await g.dobGuardrailsQuery(supabase, c.instrument, c.poiType);
    if (e2) throw e2;
    const cfg = g.dobGuardrailsFromRow(cfgRow), score = cfgX => r => pp.dobRowConfigScore(cfgX, r);
    const variant = (cfgX, k, options) => { const before = g.dobRowGuardrailReason, reasons = op.dobRowsGuardrailReasons(cfgX, rows, options);
      const kept = rows.filter(r => !reasons.get(r)), dropped = rows.filter(r => reasons.get(r) === op.DOB_OPEN_POSITION_REASON);
      return { vorher: halves(rows.filter(r => !before(cfgX, r)), k), nachher: halves(kept, k), gesperrt: halves(dropped, k), dropped }; };
    const strip = v => ({ vorher: v.vorher, nachher: v.nachher, gesperrt: v.gesperrt });
    const raw = variant(cp.DOB_RAW_CONFIG, 2), conf = variant(cfg, score(cfg));
    out.carriers[`${c.instrument} ${c.run}`] = { trades: rows.length, config: g.dobGuardrailsSummary(cfg),
      ohneKonfig2R: strip(raw), ohneKonfig2RNurGleicheRichtung: strip(variant(cp.DOB_RAW_CONFIG, 2, { sameDirection: true })),
      mitKonfig: strip(conf), mitKonfigNurGleicheRichtung: strip(variant(cfg, score(cfg), { sameDirection: true })),
      ...(c.instrument === 'XAUUSD' ? { mitKonfigGenauesEnde: strip(variant(cfg, score(cfg), { endOf: exactEnd })) } : {}),
      gesperrteEntries: raw.dropped.map(r => ({ richtung: r.direction, entry: bt.formatDatedTime(r.entry_time), ergebnis2R: r.outcome, chart: dobRunTradeChartUrl(r) })) };
  }
  console.log(`Positionsende Lib = direkte Auswertung: ${checked} Prüfungen ohne Abweichung`);
  await fs.writeFile(path.join(root, 'analysis', 'dob-setup', 'lab-one-position-2026.json'), JSON.stringify(out, null, 1));
  const cell = s => `${s.wr ?? '–'} % · DD ${s.maxDd} · n ${s.n} · ${s.sumR > 0 ? '+' : ''}${s.sumR} R`;
  for (const [name, c] of Object.entries(out.carriers)) {
    if (!c.trades) { console.log(`\n${name}: kein Lauf`); continue; }
    console.log(`\n## ${name} (${c.trades} Trades)`);
    for (const key of Object.keys(c).filter(k => c[k]?.vorher)) for (const part of ['gesamt', ...st.DOB_HALVES])
      console.log(`${key} | ${part} | vorher ${cell(c[key].vorher[part])} | nachher ${cell(c[key].nachher[part])} | gesperrt ${cell(c[key].gesperrt[part])}`);
  }
} finally { await server.close(); }
