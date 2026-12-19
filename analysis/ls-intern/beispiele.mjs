// Erzeugt src/chartTechnik/caseCandles/lsInternBeispiele.js: 20 positive und 10 negative Beispiele für interne LQ-Sweeps (lsIntern) auf M5
// und 1H. Gold und GBP M5 nutzen die Kerzen aus m5LsBeispiele.js, neu sind nur EUR/US500 M5 und GBP/Gold 1H. Jeder Stand wird auf den
// abgeschnittenen Kerzen nachgerechnet, wie im Replay.
//   node analysis/ls-intern/beispiele.mjs <Kerzenordner FX/Gold> <Kerzenordner US500>
import fs from 'node:fs';
import { strukturAnalyse, analyzeChain, markIgnoredCandles } from '../../src/chartTechnik/index.ts';
import { berlinOffsetMinutes } from '../../src/berlinTime.js';
import { M5_LS_KERZEN } from '../../src/chartTechnik/caseCandles/m5LsBeispiele.js';

const [fx, us] = process.argv.slice(2), T = s => Date.parse(s) / 1000;
const lade = (ordner, s, datei, von, bis) => {
  const lies = f => JSON.parse(fs.readFileSync(`${ordner}/${f}`, 'utf8')), x = lies(`candles-${s}-${datei}.json`);
  return markIgnoredCandles((x.rows ?? x).filter(c => c.time >= T(von) && c.time < T(bis)), lies(`sessions-v2-${s}.json`), sec => berlinOffsetMinutes(sec * 1000))
    .map(c => [c.time, c.open, c.high, c.low, c.close, ...(c.ignored ? [1] : [])]);
};
const NEU = {
  'EURUSD|M5': lade(fx, 'EURUSD', 'm5', '2026-09-21', '2026-09-26'), 'US500|M5': lade(us, 'US500', 'm5', '2026-11-30', '2026-12-05'),
  'GBPUSD|1H': lade(fx, 'GBPUSD', '1h', '2026-08-03', '2026-09-12'), 'XAUUSD|1H': lade(fx, 'XAUUSD', '1h', '2026-04-20', '2026-05-30') };
const reihen = { 'XAUUSD|M5': M5_LS_KERZEN.XAUUSD, 'GBPUSD|M5': M5_LS_KERZEN.GBPUSD, ...NEU }, alle = [];
for (const [key, rows] of Object.entries(reihen)) {
  const [s, tf] = key.split('|'), sec = tf === 'M5' ? 300 : 3600, bar = tf === 'M5' ? '5m' : '1h';
  const k = rows.map(([time, open, high, low, close, ignored]) => ({ time, open, high, low, close, ...(ignored && { ignored: true }) }));
  const kette = asOf => analyzeChain({ instrument: s, [bar]: k.filter(c => c.time + sec <= asOf) });
  const gleich = (a, b) => a.typ === b.typ && a.zeit === b.zeit && a.sweepZeit === b.sweepZeit;
  const urteil = (asOf, l) => { const a = strukturAnalyse(kette(asOf), { tf, asOf, mitIntern: true }); return a.lsIntern.some(x => gleich(x, l)) ? 'intern' : a.ls.some(x => gleich(x, l)) ? 'extern' : null; };
  const probe = (l, stand, soll, grund) => { if (stand <= k.at(-1).time + sec && urteil(stand, l) === soll) alle.push({ s, tf, typ: l.typ, zeit: l.zeit, preis: l.preis, sweepZeit: l.sweepZeit, stand, soll, grund }); };
  const gesehen = new Set(), ende = k.at(-1).time + sec, schritt = tf === 'M5' ? 86400 : 4 * 3600;
  const neu = l => { const id = `${l.typ}${l.zeit}${l.sweepZeit}`; return !gesehen.has(id) && gesehen.add(id); };
  for (let t = k[0].time + (tf === 'M5' ? 2 : 10) * 86400; t <= ende; t += schritt) {
    const ch = kette(t), a = strukturAnalyse(ch, { tf, asOf: t, mitIntern: true, ...(tf === 'M5' && { messung: 'kandidaten' }) });
    for (const l of a.lsIntern) if (neu(l)) {
      const r = l.reaktion;
      if (tf === '1H') { probe(l, l.sweepZeit + sec, 'intern', 'haelt'); const tot = k.find(c => c.time > l.sweepZeit && (c.close - l.preis) * (l.typ === 'high' ? 1 : -1) > 0); if (tot) probe(l, tot.time + sec, null, 'levelTot'); continue; }
      if (r.status === 'in') { if (r.extremGebrochen == null || r.extremGebrochen > r.umkehrObBekannt) probe(l, r.umkehrObBekannt, 'intern', 'in'); probe(l, l.sweepZeit + sec, null, 'offen'); if (r.extremGebrochen != null) probe(l, r.extremGebrochen + sec, null, 'tot'); }
      else if (r.status === 'out') probe(l, l.sweepZeit + 3600, null, r.grund);
    }
    for (const l of a.ls) if (neu(l)) probe(l, l.reaktion?.umkehrObBekannt ?? l.sweepZeit + sec, 'extern', 'extern');
    for (const p of ch.levels[tf].pivots) {
      const sw = k.find(c => c.time > p.zeit && c.time + sec <= t && (p.typ === 'high' ? c.high > p.preis : c.low < p.preis)), l = sw && { typ: p.typ, zeit: p.zeit, preis: p.preis, sweepZeit: sw.time };
      if (l && l.sweepZeit >= p.knownAt && t - l.sweepZeit < 86400 && neu(l)) probe(l, l.sweepZeit + (tf === 'M5' ? 3600 : sec), null, k.find(c => c.time === p.zeit).ignored ? 'spreadHour' : 'ungueltig');
    }
  }
  console.log(key, k.length, Object.entries(Object.groupBy(alle.filter(b => b.s === s && b.tf === tf), b => b.grund)).map(([g, v]) => `${g} ${v.length}`).join(' · '));
}
// Reihum über Asset, Ebene und Seite, jede Sweep-Kerze nur einmal.
const nimm = (grund, n) => {
  const gruppen = [...Map.groupBy(alle.filter(b => grund.includes(b.grund)), b => `${b.s}:${b.tf}:${b.typ}`).values()], wahl = [], kerzen = new Set();
  for (let i = 0; wahl.length < n && i < 100; i++) for (const g of gruppen) {
    const b = g.find(x => !kerzen.has(`${x.s}:${x.tf}:${x.sweepZeit}`));
    if (b && wahl.length < n) { kerzen.add(`${b.s}:${b.tf}:${b.sweepZeit}`); g.splice(g.indexOf(b), 1); wahl.push(b); }
  }
  return wahl;
};
const wahl = [...nimm(['in', 'haelt'], 20), ...nimm(['extern'], 2), ...nimm(['offen'], 1), ...nimm(['tot'], 1), ...nimm(['sweepReactionInterrupted'], 1), ...nimm(['sweepExtremeBroken'], 1),
  ...nimm(['levelTot'], 1), ...nimm(['spreadHour'], 1), ...nimm(['ungueltig'], 2)];
console.log('gewählt', wahl.length, Object.entries(Object.groupBy(wahl, b => `${b.grund} ${b.tf}`)).map(([g, v]) => `${g} ${v.length}`).join(' · '));
const json = rows => `[${rows.map(r => JSON.stringify(r)).join(',\n')}]`;
fs.writeFileSync(new URL('../../src/chartTechnik/caseCandles/lsInternBeispiele.js', import.meta.url),
  `// Kerzen (EUR/US500 M5, GBP/Gold 1H) und Stände für die Fälle interner LQ-Sweeps (strukturAnalyse.cases.js). Erzeugt von analysis/ls-intern/beispiele.mjs.
// Kerze = [time, open, high, low, close, 1 wenn ausgenommen (Spread Hour)].
export const LS_INTERN_KERZEN = {${Object.entries(NEU).map(([s, r]) => `${JSON.stringify(s)}:${json(r)}`).join(',\n')}};
export const LS_INTERN_BEISPIELE = ${json(wahl)};\n`);
