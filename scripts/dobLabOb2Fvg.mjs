// Labor DOB-LAB-OB2-FVG (Philip, nur Messung, kein Filter): Wie oft läuft der Preis nach dem Entry in die offene Impuls-FVG von OB2
// zurück (Berührung) oder schließt sie ganz, und hängt das an Entry-Stunde/Session? Offener Teil kausal am Entry (src/dobOb2Fvg.js).
// Läufe v3d (XAU/GBP/EUR), Ziel = target_price des Laufs. Schreibt analysis/dob-setup/lab-ob2-fvg-2026.json.
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import { createServer } from 'vite';
import { dobCandleCache } from './dobCandleCache.mjs';

const RUNS = [['XAUUSD', 'dob-lq-sweep-v3d'], ['GBPUSD', 'dob-lq-sweep-gbpusd-v3d'], ['EURUSD', 'dob-lq-sweep-eurusd-v3d']];
const EXAMPLE_ID = 'dob-lq-sweep-v3d:dob:XAUUSD:-1:1774439100:1774441200:b';
const root = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '');
let envDir = root;
while (!existsSync(path.join(envDir, '.env')) && path.dirname(envDir) !== envDir) envDir = path.dirname(envDir);
const server = await createServer({ root, envDir, server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
try {
  const L = p => server.ssrLoadModule(p);
  const [{ supabase }, { fetchInitialCandles }, { fetchAllRows }, st, bt, { markIgnoredCandles, sessionOccurrences }, atrM, fvgM, { dobIntradayEnd }] = await Promise.all([
    '/src/supabaseClient.js', '/src/forexCandles.js', '/src/dbReadPaging.js', '/src/dobTradeStatistics.js', '/src/berlinTime.js', '/src/chartTechnik/index.ts',
    '/src/chartTechnik/index.ts', '/src/dobOb2Fvg.js', '/src/dobIntraday.js'].map(L));
  const offset = sec => bt.berlinOffsetMinutes(sec * 1000);
  const hourOf = s => new Date((s + offset(s) * 60) * 1000).getUTCHours();
  const pct = (a, b) => b ? Math.round(1000 * a / b) / 10 : null, r2 = v => v == null ? null : Math.round(v * 100) / 100;
  const median = xs => { const s = xs.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };
  // WR und Max-DD zuerst (Konvention), ΣR danach; Win = Ziel-R aus target_price, Loss = −1, Rest zählt nicht.
  const perf = list => { const w = list.filter(t => t.outcome === 'success').length, l = list.filter(t => t.outcome === 'loss').length;
    return { n: list.length, wr: pct(w, w + l), maxDd: st.dobMaxDrawdown(list.map(t => ({ time: t.entry, r: t.r }))), sumR: r2(list.reduce((s, t) => s + (t.r ?? 0), 0)), win: w, loss: l }; };
  const fillStats = list => ({ n: list.length,
    touched: pct(list.filter(t => t.fill.touchedAt != null).length, list.length), closed: pct(list.filter(t => t.fill.closedAt != null).length, list.length),
    touchedNy: pct(list.filter(t => t.ny.touchedAt != null).length, list.length), closedNy: pct(list.filter(t => t.ny.closedAt != null).length, list.length),
    // Ein Loss schließt die FVG fast immer mechanisch (ferne Kante vor dem SL); die eigentliche Frage ist der Schluss vor dem Win.
    ...(w => ({ winsTouchVorTp: pct(w.filter(t => t.touchRel === 'vorExit').length, w.length), winsCloseVorTp: pct(w.filter(t => t.closeRel === 'vorExit').length, w.length) }))(list.filter(t => t.outcome === 'success')),
    ...perf(list) });
  const halves = (list, f) => Object.fromEntries(st.DOB_HALVES.map(h => [h, f(list.filter(t => t.half === h))]));
  const groupBy = (list, keysOf) => { const m = new Map(); for (const t of list) for (const k of [keysOf(t)].flat()) m.set(k, [...(m.get(k) ?? []), t]); return m; };
  const table = (list, keysOf, order) => Object.fromEntries([...groupBy(list, keysOf)].sort((a, b) => (order?.indexOf(a[0]) ?? 0) - (order?.indexOf(b[0]) ?? 0) || String(a[0]).localeCompare(String(b[0]), 'de', { numeric: true }))
    .map(([k, l]) => [k, { ...fillStats(l), halves: halves(l, x => ({ n: x.length, touched: pct(x.filter(t => t.fill.touchedAt != null).length, x.length), closed: pct(x.filter(t => t.fill.closedAt != null).length, x.length) })) }]));
  const PRICE_BUCKETS = ['<3', '3–6', '6–10', '≥10'], ATR_BUCKETS = ['<0.25', '0.25–0.5', '≥0.5'];
  const priceBucket = v => v < 3 ? '<3' : v < 6 ? '3–6' : v < 10 ? '6–10' : '≥10', atrBucket = v => v == null ? 'ohne ATR' : v < 0.25 ? '<0.25' : v < 0.5 ? '0.25–0.5' : '≥0.5';

  const out = { measurement: 'dob-lab-ob2-fvg-v1', git: execSync('git rev-parse --short HEAD').toString().trim(),
    methodology: [
      'Kandidaten: 3-Kerzen-M5-FVG in Trade-Richtung (Short: low[i-1] > high[i+1]), Mittelkerze von OB2-Start − 2 Bars bis zum Impuls-Extrem (Short tiefstes Tief) vor dem Entry; Fenster mit Spread-Hour-Kerze fällt aus.',
      'Offener Teil am Entry (kausal): Gegenseite bis zum Entry aus M5, die vor dem Entry geschlossen sind, plus M1 der angebrochenen M5 bis vor die Entry-Minute, plus Entry-Preis. Mehrere offen: größter offener Teil.',
      'Größe: XAU in USD, Forex in Pips (0.0001); H1-ATR(14) der letzten geschlossenen Stunde vor dem Entry (closedHourAtrResolver auf M5 ohne Spread-Hour).',
      'Nachher auf M1 ab Entry-Minute: berührt = Preis erreicht die nahe Kante des offenen Teils, geschlossen = ferne Kante. Fenster (a) bis Trade-Ausgang (exit_time), (b) bis NY-Close des Entry-Tags (dobIntradayEnd, 22/23 Uhr Berlin).',
      'vorExit: Berührung/Schluss in einer M1 vor der Ausgangskerze; amExit = in der Ausgangskerze (SL-Kerze), Reihenfolge darin unbekannt.',
      'Sessions: sessions-Tabelle des Instruments (Asia 00–07, MMM 10:30–13, NY 14–22 Berlin; ein Entry kann in mehreren liegen). Die Tabelle hat kein London: 07:00–10:30 als Berlin-Band „London“, Rest (13–14, 22–24) ohne Session. Stunde = Berliner Entry-Stunde.',
      'WR = success/(success+loss), Win = Ziel-R aus target_price, Loss = −1; Max-DD in R nach Entry-Reihenfolge. Tabellen nach Nachher-Merkmal (berührt/geschlossen) sind beschreibend, kein Filter (nicht am Entry bekannt).'],
    instruments: {} };

  for (const [instrument, run] of RUNS) {
    const { data: rows, error } = await fetchAllRows((from, to) => supabase.from('dob_trade_setups')
      .select('id,direction,entry_time,entry_price,stop_price,target_price,outcome,exit_time,second_ob_start,first_ob_start')
      .eq('instrument', instrument).eq('run_id', run).order('entry_time').order('id').range(from, to));
    if (error) throw error;
    const since = bt.berlinDayRangeUtcMs('2025-12-20').startUtcMs / 1000;
    const cache = dobCandleCache({ outDir: path.join(root, '.debug', 'dob-setup', 'ob2-fvg'), symbol: instrument, refresh: process.argv.includes('--refresh'),
      defaultStartSec: since, startSec: since, fetchInitialCandles, supabase });
    const sessions = await cache.sessions(), mark = c => markIgnoredCandles(c, sessions, offset);
    const m5 = mark(await cache.candles('5m', 300, 300)), m1 = mark(await cache.candles('1m', 60, 1500));
    const dataEnd = m1.at(-1).time + 60;
    const atrAt = atrM.closedHourAtrResolver(m5.filter(c => !c.ignored), 14);
    const unit = instrument === 'XAUUSD' ? 1 : 1e4;
    // Die sessions-Tabelle hat keine London-Session: 07:00–10:30 Berlin zählt als Band „London“, der Rest ohne Session.
    const sessionsOf = t => { const l = sessions.filter(s => !s.ignoreLiquidity && sessionOccurrences(s.fromMinutes, s.toMinutes, t, t + 1, offset, s.days).length).map(s => s.label);
      const m = (t + offset(t) * 60) % 86400 / 60;
      return l.length ? l : [m >= 420 && m < 630 ? 'London (07–10:30, Band)' : 'ohne Session']; };
    const trades = rows.map(r => {
      const entry = r.entry_time, risk = Math.abs(r.entry_price - r.stop_price), short = r.direction === 'short';
      const R = Math.abs(r.target_price - r.entry_price) / risk;
      const t = { id: r.id, direction: r.direction, entry, entryPrice: r.entry_price, stop: r.stop_price, outcome: r.outcome, exit: r.exit_time,
        r: r.outcome === 'success' ? R : r.outcome === 'loss' ? -1 : null, targetR: r2(R), half: st.dobTradeHalf(r), hour: hourOf(entry), sessions: sessionsOf(entry) };
      const fvg = fvgM.dobOb2OpenFvg({ m5: atrM.candlesInWindow(m5, r.second_ob_start - 86400, entry), m1: atrM.candlesInWindow(m1, entry - 600, entry),
        direction: r.direction, ob2Start: r.second_ob_start, entryTime: entry, entryPrice: r.entry_price });
      if (!fvg) return { ...t, fvg: null };
      const atr = atrAt(entry), fill = (to) => fvgM.dobFvgFillAfter({ m1: atrM.candlesInWindow(m1, entry, to), direction: r.direction, near: fvg.near, far: fvg.far, from: entry, to });
      const exitEnd = r.exit_time ?? dataEnd, nyEnd = Math.min(dobIntradayEnd(entry), dataEnd);
      const f = fill(exitEnd), ny = fill(nyEnd), exitBar = r.exit_time != null ? r.exit_time - 60 : Infinity;
      const rel = at => at == null ? 'nie' : at < exitBar ? 'vorExit' : 'amExit';
      return { ...t, fvg: { ...fvg, sizeUnits: r2(fvg.size * unit), atr, sizeAtr: atr ? fvg.size / atr : null,
        farBeyondSl: short ? fvg.far > r.stop_price : fvg.far < r.stop_price, farR: Math.abs(fvg.far - r.entry_price) / risk, nearR: Math.abs(fvg.near - r.entry_price) / risk },
        fill: f, ny, touchRel: rel(f.touchedAt), closeRel: rel(f.closedAt),
        minToTouch: f.touchedAt == null ? null : (f.touchedAt - entry) / 60, minToClose: f.closedAt == null ? null : (f.closedAt - entry) / 60 };
    });
    const withF = trades.filter(t => t.fvg), without = trades.filter(t => !t.fvg);
    const res = {
      run, trades: trades.length, dataEnd,
      sessionLabels: sessions.filter(s => !s.ignoreLiquidity).map(s => `${s.label} ${Math.floor(s.fromMinutes / 60)}:${String(s.fromMinutes % 60).padStart(2, '0')}–${Math.floor(s.toMinutes / 60)}:${String(s.toMinutes % 60).padStart(2, '0')}`),
      mitVsOhne: { mitOffenerFvg: { ...perf(withF), halves: halves(withF, perf) }, ohneOffeneFvg: { ...perf(without), halves: halves(without, perf) } },
      mitFvg: { ...fillStats(withF), halves: halves(withF, fillStats),
        entryInsideFvg: withF.filter(t => t.fvg.entryInside).length, fullyOpenAtEntry: pct(withF.filter(t => t.fvg.fullyOpen).length, withF.length),
        farBeyondSl: pct(withF.filter(t => t.fvg.farBeyondSl).length, withF.length),
        medianSizeUnits: median(withF.map(t => t.fvg.sizeUnits)), medianSizeAtr: r2(median(withF.map(t => t.fvg.sizeAtr))), medianFarR: r2(median(withF.map(t => t.fvg.farR))),
        medianMinToTouch: median(withF.map(t => t.minToTouch)), medianMinToClose: median(withF.map(t => t.minToClose)) },
      // Schließt sich die FVG vor dem Ausgang? Getrennt nach Ausgang, damit „vor dem Win“ sichtbar wird.
      timing: Object.fromEntries(['success', 'loss'].map(o => { const l = withF.filter(t => t.outcome === o);
        return [o, { n: l.length, touchVorExit: pct(l.filter(t => t.touchRel === 'vorExit').length, l.length), touchAmExit: pct(l.filter(t => t.touchRel === 'amExit').length, l.length),
          closeVorExit: pct(l.filter(t => t.closeRel === 'vorExit').length, l.length), closeAmExit: pct(l.filter(t => t.closeRel === 'amExit').length, l.length),
          closeNy: pct(l.filter(t => t.ny.closedAt != null).length, l.length) }]; })),
      // Ferne Kante hinter dem SL: Schluss = SL getroffen; eigentliche Frage nur bei ferner Kante vor dem SL.
      farVorSl: (l => ({ ...fillStats(l), timing: Object.fromEntries(['success', 'loss'].map(o => { const x = l.filter(t => t.outcome === o);
        return [o, { n: x.length, closeVorExit: pct(x.filter(t => t.closeRel === 'vorExit').length, x.length) }]; })) }))(withF.filter(t => !t.fvg.farBeyondSl)),
      bySizePrice: table(withF, t => priceBucket(t.fvg.sizeUnits), PRICE_BUCKETS),
      bySizeAtr: table(withF, t => atrBucket(t.fvg.sizeAtr), ATR_BUCKETS),
      bySession: table(withF, t => t.sessions),
      byHour: table(withF, t => `${String(t.hour).padStart(2, '0')} h`),
      // Vergleich je Session/Stunde: WR mit vs ohne offene FVG.
      perfBySession: Object.fromEntries([...groupBy(trades, t => t.sessions)].map(([k, l]) => [k, { mit: perf(l.filter(t => t.fvg)), ohne: perf(l.filter(t => !t.fvg)) }])),
      perfByHour: Object.fromEntries([...groupBy(trades, t => `${String(t.hour).padStart(2, '0')} h`)].sort().map(([k, l]) => [k, { mit: perf(l.filter(t => t.fvg)), ohne: perf(l.filter(t => !t.fvg)) }])),
      // Beschreibend (Nachher-Merkmal): WR nach berührt/geschlossen vor dem Ausgang.
      perfByFill: { geschlossenVorExit: perf(withF.filter(t => t.closeRel === 'vorExit')), nurBeruehrtVorExit: perf(withF.filter(t => t.touchRel === 'vorExit' && t.closeRel !== 'vorExit')),
        unberuehrtVorExit: perf(withF.filter(t => t.touchRel !== 'vorExit')) },
      trades: trades.map(t => ({ id: t.id, direction: t.direction, entry: t.entry, outcome: t.outcome, targetR: t.targetR, hour: t.hour, sessions: t.sessions,
        ...(t.fvg ? { fvg: { bottom: t.fvg.bottom, top: t.fvg.top, near: t.fvg.near, far: t.fvg.far, sizeUnits: t.fvg.sizeUnits, sizeAtr: r2(t.fvg.sizeAtr), candleTime: t.fvg.candleTime,
          farBeyondSl: t.fvg.farBeyondSl, entryInside: t.fvg.entryInside }, touchedAt: t.fill.touchedAt, closedAt: t.fill.closedAt, touchedNyAt: t.ny.touchedAt, closedNyAt: t.ny.closedAt,
          touchRel: t.touchRel, closeRel: t.closeRel } : {}) })),
    };
    out.instruments[instrument] = res;
    const ex = trades.find(t => t.id === EXAMPLE_ID);
    if (ex) {
      const fmt = s => s == null ? '–' : bt.formatDatedTime(s);
      out.example = { id: ex.id, fvg: ex.fvg && { bottom: ex.fvg.bottom, top: ex.fvg.top, near: ex.fvg.near, far: ex.fvg.far, candle: fmt(ex.fvg.candleTime), farR: r2(ex.fvg.farR) },
        touched: fmt(ex.fill.touchedAt), closed: fmt(ex.fill.closedAt), exit: fmt(ex.exit), outcome: ex.outcome };
      console.log('Beispiel:', JSON.stringify(out.example));
    }
    const m = res.mitVsOhne;
    console.log(`\n== ${instrument} ${run}: ${trades.length} T · mit FVG ${withF.length} (WR ${m.mitOffenerFvg.wr}%, DD ${m.mitOffenerFvg.maxDd}, Σ ${m.mitOffenerFvg.sumR}) · ohne ${without.length} (WR ${m.ohneOffeneFvg.wr}%, DD ${m.ohneOffeneFvg.maxDd}, Σ ${m.ohneOffeneFvg.sumR})`);
    console.log(` berührt ${res.mitFvg.touched}% · geschlossen ${res.mitFvg.closed}% (bis NY ${res.mitFvg.touchedNy}/${res.mitFvg.closedNy}%) · ferne Kante hinter SL ${res.mitFvg.farBeyondSl}% · Entry in FVG ${res.mitFvg.entryInsideFvg}`);
    console.log(' timing', JSON.stringify(res.timing), 'farVorSl', JSON.stringify({ n: res.farVorSl.n, touched: res.farVorSl.touched, closed: res.farVorSl.closed, wr: res.farVorSl.wr, timing: res.farVorSl.timing }));
    for (const key of ['bySizePrice', 'bySizeAtr', 'bySession', 'byHour']) console.log(` ${key}`, Object.entries(res[key]).map(([k, v]) => `${k}: n${v.n} T${v.touched}% C${v.closed}% WR${v.wr} DD${v.maxDd} winC${v.winsCloseVorTp}%`).join(' | '));
  }
  await fs.writeFile(path.join(root, 'analysis', 'dob-setup', 'lab-ob2-fvg-2026.json'), JSON.stringify(out, null, 2));
} finally {
  await server.close();
}
