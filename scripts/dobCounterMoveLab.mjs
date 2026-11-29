// DOB-LAB-GEGENIMPULS (Philip, nur Messung): kommt der Kurs impulsiv statt korrektiv in den Retest, kein Entry.
// Messgrößen aus src/counterMove.js auf den DB-Läufen; Mustertrades aus pin_context (model) und DOB_OB_SAMPLES.
// Schreibt analysis/dob-setup/lab-counter-move-2026.json.
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import { createServer } from 'vite';
import { dobCandleCache } from './dobCandleCache.mjs';
import { DOB_OB_SAMPLES } from './dobRuns.mjs';

const RUNS = ['dob-lq-sweep-v3b-probe', 'dob-lq-sweep-gbpusd-v3b-probe', 'dob-lq-sweep-v3c-probe', 'dob-lq-sweep-gbpusd-v3c-probe', 'dob-lq-sweep-v2', 'dob-lq-sweep-gbpusd-v2', 'dob-lq-sweep-eurusd-v2',
  'dob-setup-v3', 'dob-setup-gbpusd-v3', 'dob-setup-eurusd-v3'];
const PHILIP = { instrument: 'XAUUSD', setupPrefix: 'dob:XAUUSD:1:1792117500:1792157400' };
const METRICS = { er: [0.5, 0.6, 0.7, 0.8], speed: [1, 1.5, 2, 3], pullbackShare: [0.15, 0.2, 0.25, 0.3], maxRun: [4, 5, 6, 8] };
// pullbackShare: wenige Gegenkerzen = impulsiv, darum dort „unter Schwelle“ = impulsiv.
const impulsive = (k, v, th) => k === 'pullbackShare' ? v < th : v >= th;

const root = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '');
let envDir = root;
while (!existsSync(path.join(envDir, '.env')) && path.dirname(envDir) !== envDir) envDir = path.dirname(envDir);
const server = await createServer({ root, envDir, server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
try {
  const load = p => server.ssrLoadModule(p);
  const [{ fetchInitialCandles }, { supabase }, { fetchAllRows }, bt, { closedHourAtrResolver }, { counterMoveMetrics, counterMovePivots }, { dobChartUrl }, { dobCounterImpulse }, { markIgnoredCandles }]
    = await Promise.all(['/src/forexCandles.js', '/src/supabaseClient.js', '/src/dbReadPaging.js', '/src/berlinTime.js', '/src/atr.js',
      '/src/counterMove.js', '/src/dobAlarm.js', '/src/dobCounterImpulse.js', '/src/sessionOccurrences.js'].map(load));
  const startSec = bt.berlinDayRangeUtcMs('2025-12-20').startUtcMs / 1000;
  const data = {};
  for (const sym of ['XAUUSD', 'GBPUSD', 'EURUSD']) {
    const cache = dobCandleCache({ outDir: path.join(root, '.debug', 'dob-setup'), symbol: sym, refresh: false, defaultStartSec: startSec, startSec,
      fetchInitialCandles, supabase });
    const m5 = await cache.candles('5m', 300, 300);
    // marked: wie Fill/R3 (Spread Hour ignoriert, ATR ohne ignored); m5 ungefiltert bleibt für den Vergleich mit der ersten Messung.
    const marked = markIgnoredCandles(m5, await cache.sessions(), s => bt.berlinOffsetMinutes(s * 1000));
    data[sym] = { m5, atr: closedHourAtrResolver(m5), marked, atrMarked: closedHourAtrResolver(marked.filter(c => !c.ignored)) };
  }
  const cols = 'id,run_id,instrument,direction,setup_id,entry_time,entry_price,stop_price,target_price,outcome';
  const rows = [];
  for (const run of RUNS) {
    const { data: d, error } = await fetchAllRows((a, b) => supabase.from('dob_trade_setups').select(cols).eq('run_id', run).order('id').range(a, b));
    if (error) throw error;
    rows.push(...d);
  }
  const { data: pins, error: pe } = await supabase.from('pin_context').select('id,kind,dob_trade_context,dob_pin_key').eq('pin_type', 'model').in('kind', ['dob_trade', 'double_order_block']).limit(100);
  if (pe) throw pe;

  const measure = r => {
    const [, sym, , , ob2] = r.setup_id.split(':'), d = data[sym];
    const lo = d.m5.findIndex(c => c.time >= +ob2 - 3600);
    const m5 = d.m5.slice(lo, lo + 2000);
    const h1Atr = d.atr(r.entry_time), base = { direction: r.direction, entryTime: r.entry_time, entryPrice: r.entry_price, h1Atr };
    const m0 = counterMoveMetrics({ ...base, m5, ob2Start: +ob2 });
    // Pivot-Fenster ab 2 Tagen vor OB2, damit das letzte bestätigte Gegen-Pivot auch vor OB2 liegen darf.
    const m = m0 && { ...m0, ...counterMovePivots({ ...base, m5: d.m5.slice(Math.max(0, lo - 576), lo + 2000), extremeTime: m0.extremeTime }) };
    const ci = dobCounterImpulse({ ...base, h1Atr: d.atrMarked(r.entry_time), m5: d.marked.slice(Math.max(0, lo - 576), lo + 2000), ob2Start: +ob2 });
    const rWin = Math.abs(r.target_price - r.entry_price) / Math.abs(r.entry_price - r.stop_price);
    return { ...r, rWin, m, ci, half: bt.berlinDateStrFor(r.entry_time).slice(5, 7) <= '06' ? 'Jan–Jun' : 'Jul–Nov',
      when: `${bt.formatDatedTime(r.entry_time)}`, url: dobChartUrl(r.id, r.instrument, r.entry_time) };
  };
  const all = rows.map(measure);
  // Mustertrades: Pin-Trades über trade_key-Kontext, DOB-Pin über setup_id-Präfix, OB-Muster per Zeit im HTF-OB-v3-Lauf.
  const models = [];
  for (const p of pins) {
    if (p.kind === 'dob_trade') models.push({ pin: p.id, ...measure(p.dob_trade_context) });
    else all.filter(t => t.setup_id.startsWith(p.dob_pin_key)).forEach(t => models.push({ pin: p.id, ...t }));
  }
  const berlin = (day, hhmm) => { const utc = Date.parse(`${day}T${hhmm}:00Z`) / 1000; return utc - bt.berlinOffsetMinutes(utc * 1000) * 60; };
  for (const [name, day, at, dir] of DOB_OB_SAMPLES) {
    const near = all.filter(t => t.run_id === 'dob-setup-v3' && t.direction === dir && Math.abs(t.entry_time - berlin(day, at)) <= 1800)
      .sort((a, b) => Math.abs(a.entry_time - berlin(day, at)) - Math.abs(b.entry_time - berlin(day, at)))[0];
    models.push(near ? { pin: name, ...near } : { pin: name, missing: true });
  }
  const philip = all.filter(t => t.run_id === 'dob-lq-sweep-v3b-probe' && t.setup_id.startsWith(PHILIP.setupPrefix));

  // Kennzahlen: Win/Loss nach Lauf-Ausgang, Max-DD = Peak bis Tal der R-Equity in Entry-Reihenfolge.
  const stats = list => {
    const done = list.filter(t => t.outcome === 'success' || t.outcome === 'loss').sort((a, b) => a.entry_time - b.entry_time);
    let eq = 0, peak = 0, dd = 0, w = 0;
    for (const t of done) { if (t.outcome === 'success') { w++; eq += t.rWin; } else eq -= 1; peak = Math.max(peak, eq); dd = Math.max(dd, peak - eq); }
    return { n: done.length, wr: done.length ? +(w / done.length * 100).toFixed(1) : null, dd: +dd.toFixed(1), sumR: +eq.toFixed(1) };
  };
  const split = (list, k, th) => {
    const m = list.filter(t => t.m), imp = m.filter(t => impulsive(k, t.m[k], th)), cor = m.filter(t => !impulsive(k, t.m[k], th));
    const by = l => ({ all: stats(l), 'Jan–Jun': stats(l.filter(t => t.half === 'Jan–Jun')), 'Jul–Nov': stats(l.filter(t => t.half === 'Jul–Nov')) });
    return { impulsive: by(imp), corrective: by(cor) };
  };
  const result = { measurement: 'dob-lab-counter-move-v1', git: execSync('git rev-parse --short HEAD', { cwd: root }).toString().trim(),
    definition: ['Gegenbewegung: Extrem gegen die Trade-Richtung (Long höchstes Hoch, Short tiefstes Tief) der M5-Kerzen von OB2-Start bis vor den Entry, bis zum Entry-Preis.',
      'er = Nettoweg / Close-zu-Close-Weg (Kaufman), speed = Strecke in H1-ATR(14) pro Stunde, pullbackShare = Anteil Kerzen in Trade-Richtung nach dem Extrem, maxRun = längste Folge von Kerzen in Bewegungsrichtung.',
      'impulsiv: er/speed/maxRun ≥ Schwelle, pullbackShare < Schwelle. Ausgang wie im Lauf (TP des Laufs), Max-DD in R nach Entry-Reihenfolge.'],
    philip: philip.map(({ when, direction, entry_price, outcome, m, ci, url }) => ({ when, direction, entry_price, outcome, m, ci, url })),
    models: models.map(({ pin, missing, when, run_id, direction, outcome, m, ci, url }) => ({ pin, missing, when, run_id, direction, outcome, m, ci, url })),
    runs: {} };
  const groups = { ...Object.fromEntries(RUNS.map(r => [r, all.filter(t => t.run_id === r)])),
    'v3b XAU+GBP': all.filter(t => t.run_id.includes('v3b')), 'v3c XAU+GBP': all.filter(t => t.run_id.includes('v3c')), 'LQ-v2 alle': all.filter(t => t.run_id.startsWith('dob-lq') && t.run_id.endsWith('-v2')),
    'HTF-OB-v3 alle': all.filter(t => t.run_id.startsWith('dob-setup')) };
  for (const [g, list] of Object.entries(groups)) {
    result.runs[g] = { base: stats(list), measured: list.filter(t => t.m).length, splits: {} };
    for (const [k, ths] of Object.entries(METRICS)) for (const th of ths) result.runs[g].splits[`${k}@${th}`] = split(list, k, th);
  }
  result.trades = all.map(({ id, run_id, direction, when, outcome, rWin, half, m, ci }) => ({ id, run_id, direction, when, outcome, rWin: +rWin.toFixed(2), half, m, ci }));
  await fs.mkdir(path.join(root, 'analysis', 'dob-setup'), { recursive: true });
  await fs.writeFile(path.join(root, 'analysis', 'dob-setup', 'lab-counter-move-2026.json'), JSON.stringify(result, null, 1));
  const f = x => x == null ? '–' : (+x).toFixed(2);
  console.log('Philip:', JSON.stringify(result.philip, null, 1));
  for (const m of result.models) console.log('Muster', m.pin, m.when, m.direction, m.outcome, m.m && ['er', 'speed', 'pullbackShare', 'maxRun', 'distAtr', 'bars'].map(k => `${k}=${f(m.m[k])}`).join(' '));
  const s = x => `${x.n} ${x.wr ?? '–'}% DD${x.dd}`;
  for (const [g, r] of Object.entries(result.runs)) {
    console.log(`\n== ${g}: ${s(r.base)} (gemessen ${r.measured})`);
    for (const [k, sp] of Object.entries(r.splits)) console.log(`  ${k.padEnd(18)} imp ${s(sp.impulsive.all)} [H1 ${s(sp.impulsive['Jan–Jun'])} | H2 ${s(sp.impulsive['Jul–Nov'])}]  kor ${s(sp.corrective.all)} [H1 ${s(sp.corrective['Jan–Jun'])} | H2 ${s(sp.corrective['Jul–Nov'])}]`);
  }
} finally {
  await server.close();
}
