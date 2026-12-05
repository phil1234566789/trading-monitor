// Auswertung „lebender M5-LS“: Wird das nächste Target des LS (Str-2.0-Target seiner Seite beim knownAt) vor dem Gegen-Target erreicht?
// Je Halbjahr × Trend-Lage 4H/1H/M5 zur LS-Seite, mit Abstands-Baseline (das nähere Target gewinnt) und der Lib-Einstufung der LS-Seite.
// Erreicht = M5-Docht ab knownAt, höchstens 14 Tage, gleiche M5-Kerze = beide (raus). Mehrere LS hintereinander mit demselben Target
// zählen in „Lagen“ einmal (sonst zählt eine Sweep-Serie im selben Schenkel mehrfach).
//   node analysis/gegen-ls-retest/auswertung.mjs   → analysis/gegen-ls-retest/ergebnis.json
import fs from 'node:fs';
import { m5Index } from '../wendepunkte/m5Treffer.mjs';

const ROH = 'local-data/gegen-ls-retest', HALB = Date.parse('2026-07-01T00:00Z') / 1000;
const IDX = { GBPUSD: m5Index('GBPUSD'), EURUSD: m5Index('EURUSD') };
const q = (a, n) => (n ? Math.round(a / n * 1000) / 10 : null);
const RICHTUNG = { up: 'long', down: 'short' };

const roh = fs.readdirSync(ROH).filter(f => f.endsWith('.jsonl'))
  .flatMap(f => fs.readFileSync(`${ROH}/${f}`, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse))
  .filter(s => s.long && s.short).sort((a, b) => a.inst.localeCompare(b.inst) || a.t - b.t);

const fest = [];
let vorher = null;
for (const s of roh) {
  const eigen = s[s.seite], gegen = s[s.seite === 'long' ? 'short' : 'long'], d = s.seite === 'long' ? 1 : -1;
  const I = IDX[s.inst], te = I.treffer(s.t, eigen.preis, d), tg = I.treffer(s.t, gegen.preis, -d);
  const neueLage = !(vorher && vorher.inst === s.inst && vorher.seite === s.seite && vorher.ziel === eigen.preis);
  vorher = { inst: s.inst, seite: s.seite, ziel: eigen.preis };
  if (te == null && tg == null || te === tg) continue;
  const tr = ['4H', '1H', 'M5'].map(tf => RICHTUNG[s.trend[tf]] ?? null);
  const lage = tr.every(x => x === s.seite) ? 'alle mit LS' : tr.slice(0, 2).every(x => x && x !== s.seite) ? '4H+1H gegen LS' : 'gemischt';
  const lsZuerst = tg == null || (te != null && te < tg), naeher = Math.abs(eigen.preis - s.kurs) < Math.abs(gegen.preis - s.kurs);
  fest.push({ ...s, neueLage, hj: s.t < HALB ? 'H1' : 'H2', lage, lsZuerst, naeher, baseline: naeher === lsZuerst, w: eigen.w });
}

const zelle = xs => ({ n: xs.length, lsZuerst: q(xs.filter(x => x.lsZuerst).length, xs.length), baseline: q(xs.filter(x => x.baseline).length, xs.length),
  lsNaeher: q(xs.filter(x => x.naeher).length, xs.length),
  // Getrennt nach Geometrie: sonst misst die Quote vor allem, welches Target näher liegt.
  wennNaeher: q(xs.filter(x => x.naeher && x.lsZuerst).length, xs.filter(x => x.naeher).length),
  wennFerner: q(xs.filter(x => !x.naeher && x.lsZuerst).length, xs.filter(x => !x.naeher).length) });
const halb = xs => Object.fromEntries(['H1', 'H2'].map(h => [h, zelle(xs.filter(x => x.hj === h))]));
const tabelle = xs => ({
  lage: Object.fromEntries(['alle mit LS', 'gemischt', '4H+1H gegen LS', 'alle'].map(l => [l, halb(xs.filter(x => l === 'alle' || x.lage === l))])),
  libEinstufung: Object.fromEntries(['wahrscheinlich', 'neutral', 'unwahrscheinlich'].map(w => [w, halb(xs.filter(x => x.w === w))])),
});
const ergebnis = { stand: new Date().toISOString(), ereignisse: roh.length, entschieden: fest.length,
  alle: tabelle(fest), lagen: tabelle(fest.filter(x => x.neueLage)),
  jeInstrument: Object.fromEntries(['GBPUSD', 'EURUSD'].map(i => [i, tabelle(fest.filter(x => x.inst === i && x.neueLage))])) };
fs.writeFileSync('analysis/gegen-ls-retest/ergebnis.json', JSON.stringify(ergebnis, null, 1));

const z = c => [c.lsZuerst, c.wennNaeher, c.wennFerner, c.lsNaeher, c.baseline].map(v => v ?? '-').join(' | ') + ` | ${c.n}`;
for (const [titel, t] of [['alle Ereignisse', ergebnis.alle], ['Lagen (Serie einmal)', ergebnis.lagen], ...Object.entries(ergebnis.jeInstrument)]) {
  console.log(`\n${titel}  (LS-Target zuerst % | wenn näher | wenn ferner | LS-Target näher % | Baseline % | n)`);
  for (const teil of ['lage', 'libEinstufung']) for (const [k, h] of Object.entries(t[teil])) console.log(`${k.padEnd(18)} H1 ${z(h.H1)}   H2 ${z(h.H2)}`);
}
