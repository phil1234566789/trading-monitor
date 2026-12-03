// Messung: liefert Struktur 2.0 auf M5 dieselbe Struktur wie Struktur 1.0 (Chart-Toggle „Structure“)?
// Je M5-Schluss T beide kausal zum Stand T: Str 1.0 wie usePriceChartMarketStructure.refreshM5Structure
// (H1-Anker innermostStructureStart, 7-Tage-Lookback, Perioden H1 5/2, M5 5/2, Spread Hour raus),
// Str 2.0 wie usePriceChartStructure2 (analyzeChain-Ebene M5: Periode 2, Konsolidierung an, rohe M5-Kerzen).
// Aufruf: node analysis/m5-str2-vs-str1/messen.mjs [--refresh]. Kerzen-Cache in .debug/m5-str2-vs-str1.
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { dobCandleCache } from '../../scripts/dobCandleCache.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url)).replace(/[\\/]$/, '');
let envDir = root;
while (!existsSync(path.join(envDir, '.env')) && path.dirname(envDir) !== envDir) envDir = path.dirname(envDir);
const outDir = path.join(root, '.debug', 'm5-str2-vs-str1');
const B = s => Date.parse(s) / 1000;
const LAEUFE = [
  { symbol: 'GBPUSD', von: B('2026-01-05T23:00+01:00'), bis: B('2026-02-10T00:00+01:00'), vorlauf: B('2025-12-01T00:00+01:00') },
  { symbol: 'EURUSD', von: B('2026-10-26T00:00+01:00'), bis: B('2026-11-21T00:00+01:00'), vorlauf: B('2026-09-20T00:00+02:00') },
];

const server = await createServer({ root, envDir, server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
try {
  const L = p => server.ssrLoadModule(p);
  const [{ fetchInitialCandles }, { supabase }, msa, { buildStructureWithPhases }, { markIgnoredCandles }, { berlinOffsetMinutes },
    { analyzeChain }, { ownPhaseAt, analyzeLevel }, { findFractals }] = await Promise.all(['/src/forexCandles.js', '/src/supabaseClient.js',
    '/src/marketStructureAnalysis.ts', '/src/trendPhases.js', '/src/sessionOccurrences.js', '/src/berlinTime.js',
    '/src/structure2/chain.js', '/src/structure2/level.js', '/src/structure2/pivots.js'].map(L));
  const { computeRangesPivots, collectNestedChain, innermostStructureStart, deriveTrendReaction } = msa;
  const off = s => berlinOffsetMinutes(s * 1000);
  const berlin = s => new Date((s + off(s) * 60) * 1000).toISOString().slice(0, 16).replace('T', ' ');
  const report = { erzeugt: 'node analysis/m5-str2-vs-str1/messen.mjs', laeufe: [] };

  for (const lauf of LAEUFE) {
    const { symbol, von, bis, vorlauf } = lauf;
    const cache = dobCandleCache({ outDir, symbol, refresh: process.argv.includes('--refresh'), defaultStartSec: vorlauf, startSec: vorlauf,
      fetchInitialCandles: (s, bar, n) => fetchInitialCandles(s, bar, n, bis * 1000 - 1), supabase });
    const m5raw = (await cache.candles('5m', 300, 50)).filter(c => c.time >= vorlauf && c.time + 300 <= bis);
    const h1raw = (await cache.candles('1h', 3600, 50)).filter(c => c.time >= vorlauf && c.time + 3600 <= bis);
    const sessions = (await cache.sessions()).filter(s => s.instrument === symbol || !s.instrument);
    const clean = rows => markIgnoredCandles(rows, sessions, off).filter(c => !c.ignored);
    const m5c = clean(m5raw), h1c = clean(h1raw);
    console.log(symbol, 'M5', m5raw.length, 'sauber', m5c.length, 'H1', h1raw.length, berlin(m5raw[0].time), '→', berlin(m5raw.at(-1).time));

    // Str 2.0: Ebene M5 der Kette wie im Chart (rohe M5-Kerzen, Pane lädt 14000), einmal gerechnet, as-of abgefragt.
    // Volle Chart-Kette: als oberste Ebene bekäme M5 den Strukturstart (STRUKTUR_START) als Kerzenfilter, im Chart nicht.
    // Die M5-Phase hängt nicht an 4H/1H (ownPhaseAt), deshalb reicht 4H leer.
    const lvl2 = analyzeChain({ instrument: symbol, '4h': [], '1h': h1raw, '5m': m5raw }).levels.M5;

    // Str 1.0 je T. H1 nur geschlossene Kerzen (der Chart nimmt im Replay die bei T offene H1-Kerze mit fertigem OHLC mit,
    // das wäre Vorgriff). H1-Zustand ändert sich nur stündlich.
    const h1Cache = new Map();
    const anchorAt = T => {
      const n = h1c.findLastIndex(c => c.time + 3600 <= T) + 1, cutoff = T - 168 * 3600;
      // Pivotzeiten liegen auf vollen Stunden: der rollende cutoff ändert die Auswahl nur beim Überschreiten einer Stunde.
      const key = `${n}|${Math.ceil(cutoff / 3600)}`;
      if (h1Cache.has(key)) return h1Cache.get(key);
      const rows = h1c.slice(0, n);
      const st = msa.buildMarketStructureState(computeRangesPivots(rows, 5, cutoff), computeRangesPivots(rows, 2, cutoff), 5, 2, rows);
      const a = innermostStructureStart(st, cutoff);
      h1Cache.clear(); h1Cache.set(key, a);
      return a;
    };
    const idxM5 = new Map(m5c.map((c, i) => [c.time, i]));
    const str1At = (T, anchor) => {
      const end = m5c.findLastIndex(c => c.time + 300 <= T) + 1;
      let start = m5c.findIndex(c => c.time >= anchor);
      start = Math.max(0, (start < 0 ? end : start) - 30);
      const rows = m5c.slice(start, end);
      const po = computeRangesPivots(rows, 5, anchor), pi = computeRangesPivots(rows, 2, anchor);
      return { po, pi, ...buildStructureWithPhases(po, pi, 5, 2, rows, 300) };
    };

    const prot = lv => { const p = lv?.structurePivots.find(x => x.type === (lv.trend === 'downtrend' ? 'protected-high' : 'protected-low')); return p ? { zeit: p.pivotTime, preis: p.price } : null; };
    const TR = { uptrend: 'up', downtrend: 'down' };
    const zeilen = [];
    const ev1 = { bos: new Map(), choch: new Map() };
    let lastChoch1 = null;
    for (const c of m5raw) {
      const T = c.time + 300;
      if (T <= von || T > bis) continue;
      const anchor = anchorAt(T);
      const r = anchor == null ? null : str1At(T, anchor);
      const st = r?.state ?? null;
      const chain = st ? collectNestedChain(st) : [];
      const inner = chain.at(-1);
      // Str-1.0-Ereignisse in Str-1.0-Benennung: „BOS“ = break-of-structure-Pivot (Schluss hinter Protected), „CHoCH“ = neue
      // bestätigte Nested-Ebene (deriveTrendReaction). Erstes Auftauchen = knownAt.
      for (const lv of chain) for (const p of lv.structurePivots) if (p.type === 'break-of-structure') {
        const k = `${p.pivotTime}|${p.price}`;
        if (!ev1.bos.has(k)) ev1.bos.set(k, { knownAt: T, zeit: p.pivotTime, preis: p.price, richtung: c.close < p.price ? 'down' : 'up' });
      }
      if (chain.length > 1 && inner.firstConfirmedAt && inner.appliedPivots[1]) {
        const k = `${msa.pivotTimeOf(inner.firstConfirmedAt)}|${inner.appliedPivots[1].price}`;
        if (k !== lastChoch1 && !ev1.choch.has(k)) ev1.choch.set(k, { knownAt: T, zeit: inner.appliedPivots[1].pivotTime, preis: inner.appliedPivots[1].price, richtung: TR[inner.trend] });
        lastChoch1 = k;
      }
      const s2 = ownPhaseAt(lvl2, c.time, T);
      zeilen.push({ T, anchor, s1: st ? { outer: TR[st.trend] ?? null, inner: TR[inner.trend] ?? null, tiefe: chain.length - 1,
        protOuter: prot(st), protInner: chain.length > 1 ? prot(inner) : null } : null,
        s2: { phase: s2.phase, richtung: s2.richtung, prot: s2.protected } });
      if (zeilen.length % 1000 === 0) console.log(symbol, zeilen.length, berlin(T));
    }
    // Pivots: Str 2.0 Fraktal 2/2 auf rohen Kerzen vs. Str 1.0 detectLiquidityLevels P2/P5 ohne Spread Hour, im Messfenster.
    const inWin = p => p.t >= von && p.t < bis;
    const p2 = findFractals(m5raw, 300, 2).map(p => ({ t: p.zeit, typ: p.typ, preis: p.preis })).filter(inWin);
    const p1 = per => computeRangesPivots(m5c, per, -Infinity).map(p => ({ t: p.pivotTime, typ: p.type, preis: p.price })).filter(inWin);
    const ev2 = lvl2.events.filter(e => e.knownAt > von && e.knownAt <= bis && (e.typ === 'bos' || e.typ === 'choch'));
    report.laeufe.push({ symbol, von, bis, zeilen, ev1: { bos: [...ev1.bos.values()], choch: [...ev1.choch.values()] }, ev2,
      pivots: { s2: p2, s1p2: p1(2), s1p5: p1(5) }, sessionsIgnoriert: sessions.filter(s => s.ignoreLiquidity).map(s => [s.fromMinutes, s.toMinutes]) });

    // Kausalitäts-Stichprobe Str 2.0: Ebene nur auf Kerzen bis T gerechnet muss dieselbe Phase liefern wie die Gesamtrechnung as-of T.
    let abw = 0;
    for (let i = 0; i < 25; i++) {
      const z = zeilen[Math.floor((i + 0.5) * zeilen.length / 25)];
      const kurz = analyzeLevel(m5raw.filter(c => c.time + 300 <= z.T), { tf: 'M5', periode: 2, konsolidierung: true });
      const a = ownPhaseAt(kurz, z.T - 300, z.T);
      if (JSON.stringify([a.phase, a.richtung, a.protected]) !== JSON.stringify([z.s2.phase, z.s2.richtung, z.s2.prot])) abw++;
    }
    console.log(symbol, 'Str-2.0-Kausalitätsstichprobe: Abweichungen', abw, '/ 25');
    report.laeufe.at(-1).kausalStichprobeStr2 = abw;
  }
  await fs.mkdir(outDir, { recursive: true });
  await fs.writeFile(path.join(outDir, 'roh.json'), JSON.stringify(report));
  console.log('roh.json geschrieben');
} finally {
  await server.close();
}
