// Labor DOB-LAB-GEGEN-FVG (Philip): trägt die maßgebliche Gegen-FVG (M1) der OB2-Reaktion die schwachen b-Entries? Merkmal
// features.opposing_m1_fvg (src/dobOpposingM1Fvg.js, am Entry bekannt: offen bei Reaktion, offen am Entry nur aus Füllung ≤ Entry,
// Größe, Abstand, Alter). Läufe v3d, Ziel = target_price des Laufs. Schreibt analysis/dob-setup/lab-opposing-m1-fvg-2026.json.
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import { createServer } from 'vite';

const RUNS = [['XAUUSD', 'dob-lq-sweep-v3d'], ['GBPUSD', 'dob-lq-sweep-gbpusd-v3d'], ['EURUSD', 'dob-lq-sweep-eurusd-v3d']];
const root = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '');
let envDir = root;
while (!existsSync(path.join(envDir, '.env')) && path.dirname(envDir) !== envDir) envDir = path.dirname(envDir);
const server = await createServer({ root, envDir, server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
try {
  const L = p => server.ssrLoadModule(p);
  const [{ supabase }, { fetchAllRows }, st, bt, { DOB_OPPOSING_M1_FVG_KEY }, { DOB_GUARDRAILS_DEFAULT, dobCounterFvgBlocked }] = await Promise.all([
    '/src/supabaseClient.js', '/src/dbReadPaging.js', '/src/dobTradeStatistics.js', '/src/berlinTime.js', '/src/dobTradeFeatures.js', '/src/dobGuardrails.js'].map(L));
  const pct = (a, b) => b ? Math.round(1000 * a / b) / 10 : null, r2 = v => v == null ? null : Math.round(v * 100) / 100;
  // WR und Max-DD zuerst (Konvention), ΣR danach; Win = Ziel-R aus target_price, Loss = −1, Rest zählt nicht.
  const perf = list => { const w = list.filter(t => t.outcome === 'success').length, l = list.filter(t => t.outcome === 'loss').length;
    return { wr: pct(w, w + l), maxDd: st.dobMaxDrawdown(list.map(t => ({ time: t.entry, r: t.r }))), sumR: r2(list.reduce((s, t) => s + (t.r ?? 0), 0)), n: list.length, win: w, loss: l }; };
  const cell = list => ({ ...perf(list), halves: Object.fromEntries(st.DOB_HALVES.map(h => [h, (p => ({ wr: p.wr, n: p.n }))(perf(list.filter(t => t.half === h)))])) });
  const table = (list, keyOf, order = []) => { const m = new Map();
    for (const t of list) { const k = keyOf(t); if (k != null) m.set(k, [...(m.get(k) ?? []), t]); }
    return Object.fromEntries([...m].sort((a, b) => (order.indexOf(a[0]) + 1 || 99) - (order.indexOf(b[0]) + 1 || 99) || String(a[0]).localeCompare(String(b[0]))).map(([k, l]) => [k, cell(l)])); };
  const state = v => v === true ? 'offen' : v === false ? 'gefüllt' : 'unbekannt';
  const SIZE = ['<1', '1–2', '2–4', '≥4'], sizeBucket = v => v < 1 ? '<1' : v < 2 ? '1–2' : v < 4 ? '2–4' : '≥4';
  const ATR = ['<0.05', '0.05–0.1', '0.1–0.2', '≥0.2'], atrBucket = v => v == null ? 'ohne ATR' : v < 0.05 ? '<0.05' : v < 0.1 ? '0.05–0.1' : v < 0.2 ? '0.1–0.2' : '≥0.2';
  // Feste Berlin-Bänder (Philip): Asia 00–07, London 07–10:30, MMM 10:30–13, NY 14–22, Rest „sonst“.
  const SESSIONS = ['Asia', 'London', 'MMM', 'NY', 'sonst'];
  const sessionOf = s => { const m = (s + bt.berlinOffsetMinutes(s * 1000) * 60) % 86400 / 60;
    return m < 420 ? 'Asia' : m < 630 ? 'London' : m < 780 ? 'MMM' : m >= 840 && m < 1320 ? 'NY' : 'sonst'; };
  const quantiles = xs => { const s = xs.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? Object.fromEntries([10, 25, 50, 75, 90].map(q => [`p${q}`, r2(s[Math.min(s.length - 1, Math.floor(q / 100 * s.length))])])) : null; };

  const out = { measurement: 'dob-lab-opposing-m1-fvg-v1', git: execSync('git rev-parse --short HEAD').toString().trim(),
    methodology: [
      'Merkmal je Trade: preislich nächste Gegen-FVG (M1) vor der Entry-Nase der OB2-Reaktion, gebildet seit der M5-OB bis zur Reaktion (orderBlockReaction.js opposingFvgs nearest) – dieselbe FVG, die heute Route a ablehnt.',
      'Am Entry bekannt: offen bei Reaktion; offen am Entry (erste volle Füllung ≤ Entry-Zeit, eine Füllung danach zählt nicht; Lücke/Spread-Hour davor = unbekannt); Größe (XAU USD, Forex Pips), Größe in H1-ATR(14) der letzten geschlossenen Stunde (LQ-Algo-Resolver wie R3), Abstand Entry → nahe Kante, Alter.',
      'Route a mit offener FVG bei der Reaktion gibt es per Definition nicht (Route a wird dann abgelehnt); „offen bei Reaktion“ trifft also nur b-Entries.',
      'WR = success/(success+loss), Win = Ziel-R aus target_price, Loss = −1; Max-DD in R nach Entry-Reihenfolge; ΣR danach. H1/H2 = Jan–Jun/Jul–Dez.',
      'Sessions als feste Berlin-Bänder der Entry-Zeit: Asia 00–07, London 07–10:30, MMM 10:30–13, NY 14–22, sonst Rest.',
      'Sperr-Simulation: dobCounterFvgBlocked mit when reaction/entry und minSize 0/1/2/4 (Einheit USD bzw. Pips); erlaubt vs. gesperrt.'],
    instruments: {} };

  for (const [instrument, run] of RUNS) {
    const { data: rows, error } = await fetchAllRows((from, to) => supabase.from('dob_trade_setups')
      .select('id,route,entry_time,entry_price,stop_price,target_price,outcome,features')
      .eq('instrument', instrument).eq('run_id', run).order('entry_time').order('id').range(from, to));
    if (error) throw error;
    const trades = rows.map(r => { const R = Math.abs(r.target_price - r.entry_price) / Math.abs(r.entry_price - r.stop_price);
      return { id: r.id, route: r.route, entry: r.entry_time, outcome: r.outcome, r: r.outcome === 'success' ? R : r.outcome === 'loss' ? -1 : null,
        half: st.dobTradeHalf(r), session: sessionOf(r.entry_time), features: r.features ?? {}, f: r.features?.[DOB_OPPOSING_M1_FVG_KEY] }; });
    const missing = trades.filter(t => t.f === undefined).length;
    if (missing) throw new Error(`${instrument}: ${missing} Trades ohne Merkmal ${DOB_OPPOSING_M1_FVG_KEY} (Backfill fehlt)`);
    const withF = trades.filter(t => t.f), openR = withF.filter(t => t.f.openAtReaction === true), openE = withF.filter(t => t.f.openAtEntry === true);
    const reactionKey = t => t.f ? state(t.f.openAtReaction) : 'keine', entryKey = t => t.f ? state(t.f.openAtEntry) : 'keine';
    const block = Object.fromEntries(['reaction', 'entry'].flatMap(when => [0, 1, 2, 4].map(minSize => {
      const cfg = { ...DOB_GUARDRAILS_DEFAULT, counterFvg: { enabled: true, when, minSize } }, b = trades.filter(t => dobCounterFvgBlocked(cfg, t.features));
      return [`${when} ≥${minSize}`, { erlaubt: cell(trades.filter(t => !b.includes(t))), gesperrt: cell(b) }]; })));
    out.instruments[instrument] = { run, trades: trades.length,
      alle: cell(trades),
      route: table(trades, t => t.route, ['a', 'b']),
      gegenFvg: table(trades, t => t.f ? 'vorhanden' : 'keine', ['vorhanden', 'keine']),
      offenBeiReaktion: table(trades, reactionKey, ['offen', 'gefüllt', 'unbekannt', 'keine']),
      offenAmEntry: table(trades, entryKey, ['offen', 'gefüllt', 'unbekannt', 'keine']),
      reaktionAmEntry: table(withF, t => `${state(t.f.openAtReaction)} → ${state(t.f.openAtEntry)}`),
      routeXReaktion: table(trades, t => `${t.route} · ${reactionKey(t)}`),
      routeXEntry: table(trades, t => `${t.route} · ${entryKey(t)}`),
      groesseOffenBeiReaktion: table(openR, t => sizeBucket(t.f.sizeUnits), SIZE),
      groesseOffenAmEntry: table(openE, t => sizeBucket(t.f.sizeUnits), SIZE),
      atrOffenBeiReaktion: table(openR, t => atrBucket(t.f.sizeH1Atr), ATR),
      atrOffenAmEntry: table(openE, t => atrBucket(t.f.sizeH1Atr), ATR),
      sessionXReaktion: table(trades, t => `${t.session} · ${t.f?.openAtReaction === true ? 'offen' : 'nicht offen'}`),
      sessionXEntry: table(trades, t => `${t.session} · ${t.f?.openAtEntry === true ? 'offen' : 'nicht offen'}`),
      verteilung: { sizeUnits: quantiles(withF.map(t => t.f.sizeUnits)), sizeH1Atr: quantiles(withF.map(t => t.f.sizeH1Atr)),
        distUnits: quantiles(withF.map(t => t.f.distUnits)), ageMin: quantiles(withF.map(t => t.f.ageMin)) },
      sperrSimulation: block };
  }
  const file = path.join(root, 'analysis', 'dob-setup', 'lab-opposing-m1-fvg-2026.json');
  await fs.writeFile(file, JSON.stringify(out, null, 1) + '\n');
  // Konsole: Kernzeilen je Instrument (WR · Max-DD · ΣR · n).
  const line = (k, c) => `${k.padEnd(26)} WR ${String(c.wr ?? '–').padStart(5)} % · DD ${String(c.maxDd).padStart(5)} · ΣR ${String(c.sumR).padStart(7)} · n ${c.n} (H1 ${c.halves['Jan–Jun'].wr ?? '–'}/${c.halves['Jan–Jun'].n}, H2 ${c.halves['Jul–Dez'].wr ?? '–'}/${c.halves['Jul–Dez'].n})`;
  for (const [i, r] of Object.entries(out.instruments)) {
    console.log(`\n== ${i} (${r.trades})`);
    for (const sec of ['alle', 'route', 'offenBeiReaktion', 'offenAmEntry', 'routeXReaktion', 'routeXEntry', 'groesseOffenBeiReaktion', 'groesseOffenAmEntry', 'atrOffenBeiReaktion', 'atrOffenAmEntry', 'sessionXReaktion', 'sessionXEntry']) {
      console.log(`-- ${sec}`);
      if (sec === 'alle') console.log(line('alle', r.alle)); else for (const [k, c] of Object.entries(r[sec])) console.log(line(k, c));
    }
    console.log('-- sperrSimulation'); for (const [k, v] of Object.entries(r.sperrSimulation)) { console.log(line(`${k} erlaubt`, v.erlaubt)); console.log(line(`${k} gesperrt`, v.gesperrt)); }
    console.log('-- verteilung', JSON.stringify(r.verteilung));
  }
  console.log(`\n${file}`);
} finally {
  await server.close();
}
