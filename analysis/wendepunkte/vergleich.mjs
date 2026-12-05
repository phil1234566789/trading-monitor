// Kernzahlen beider Wende-Definitionen nebeneinander (Pane-Pivot-Linie vs. Range-ZigZag der H4 Analyse), fürs Artifact.
//   node analysis/wendepunkte/vergleich.mjs   → analysis/wendepunkte/artifact/vergleich.json
// Liest die Ergebnis-Dateien beider Auswertungen und die M5-Roh-Wenden (für die Kreuztabelle M5 × 4H × 1H).
import fs from 'node:fs';

const HIER = 'analysis/wendepunkte', HALB = Date.parse('2026-07-01T00:00Z') / 1000;
const DEFS = { pivot: '', range: '-range' };
const DIR = { up: 1, down: -1 };
const json = f => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null);
const roh = (x, tf = 'M5') => (d => fs.existsSync(d) ? fs.readdirSync(d).filter(f => f.includes(`-${tf}-`))
  .flatMap(f => fs.readFileSync(`${d}/${f}`, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse)) : [])(`local-data/wendepunkte/roh${x}`);
const r1 = v => (v == null ? null : Math.round(v * 10) / 10);

// Mess-Trades einer Gruppe: WR zuerst, RR-Median und R je Trade nur zur Einordnung (RR-Ausgleich).
function st(xs) {
  const t = xs.filter(w => w.trade?.status === 'win' || w.trade?.status === 'loss');
  if (!t.length) return { n: 0 };
  const rr = t.map(w => w.trade.rr).sort((a, b) => a - b);
  return { n: t.length, wr: r1(t.filter(w => w.trade.status === 'win').length / t.length * 100), rr: Math.round(rr[t.length >> 1] * 100) / 100,
    rProTrade: Math.round(t.reduce((a, w) => a + w.trade.r, 0) / t.length * 100) / 100 };
}
const teile = xs => ({ H1: st(xs.filter(w => w.zeit < HALB)).wr, H2: st(xs.filter(w => w.zeit >= HALB)).wr,
  GBP: st(xs.filter(w => w.inst === 'GBPUSD')).wr, EUR: st(xs.filter(w => w.inst === 'EURUSD')).wr });
// Range-Wenden: Stand zum Erkennungszeitpunkt (bekannt), Pivot-Wenden: an der Wende-Kerze (zwei Kerzen vor der Bestätigung).
const eigen = w => (w.bekannt ? w.phaseBekannt : w.phaseWende), htfVon = (w, tf) => (w.bekannt ? w.bekannt.htf[tf] : w.htf[tf]);
const lage = (w, p) => (!p?.richtung ? 'ohne' : DIR[p.richtung] === (w.seite === 'long' ? 1 : -1) ? 'mit' : 'gegen');

const out = {};
for (const [def, x] of Object.entries(DEFS)) {
  const ebenen = Object.fromEntries(['4H', '1H', 'M5'].map(tf => {
    const e = json(`${HIER}/ergebnis${x}-${tf}.json`);
    const tr = e?.erkennung?.kategorien?.trend;
    // Erkennung: Kerzen von der Wende-Kerze bis zur Bestätigung (Pivot: Fractal, Range: Str 2.0 zeigt den neuen Trend), Median.
    const sec = { '4H': 14400, '1H': 3600, M5: 300 }[tf];
    const bis = roh(x, tf).map(w => (w.knownAt - w.zeit) / sec).sort((a, b) => a - b);
    return [tf, e && { ...e.basis, trendSpaetMedian: tr?.spaetMedian ?? null, trendNie: tr ? r1(tr.nie / tr.n * 100) : null, trendN: tr?.n ?? null,
      bekanntMedian: bis.length ? bis[bis.length >> 1] : null, bekanntP75: bis.length ? bis[Math.floor(bis.length * 0.75)] : null }];
  }));
  const m5 = roh(x);
  const excel = m5.filter(w => w.seite === 'short' && lage(w, eigen(w)) === 'gegen' && lage(w, htfVon(w, '4H')) === 'mit' && lage(w, htfVon(w, '1H')) === 'gegen');
  const obTf = w => ['4H', '1H'].find(t => w.ob.some(o => o.tf === t)) ?? (w.ob.length ? 'klein' : 'kein');
  const t = json(`${HIER}/ergebnis${x}-targets.json`);
  out[def] = {
    ebenen,
    excelLage: { ...st(excel), teile: teile(excel), spiegel: st(m5.filter(w => w.seite === 'long' && lage(w, eigen(w)) === 'gegen' && lage(w, htfVon(w, '4H')) === 'mit' && lage(w, htfVon(w, '1H')) === 'gegen')) },
    obFilter: { htf: st(m5.filter(w => ['4H', '1H'].includes(obTf(w)))), ohne: st(m5.filter(w => obTf(w) === 'kein')), alle: st(m5) },
    endboss: t?.endboss?.n ? { n: t.endboss.n, naeher: t.endboss.basis.naeher, wendeSeite: t.endboss.basis.wendeSeite,
      ...Object.fromEntries(['zeit', 'asset'].map(k => [k, { abstandOos: t.endboss[k].abstandOos, geprueft: t.endboss[k].geprueft,
        mittelLiftOos: t.endboss[k].mittelLiftOos, liftHaelt: t.endboss[k].liftHaelt, mitLiftIn: t.endboss[k].mitLiftIn }])) } : null,
  };
}
fs.writeFileSync(`${HIER}/artifact/vergleich.json`, JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
