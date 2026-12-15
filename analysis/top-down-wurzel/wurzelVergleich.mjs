// Messung: Verhält sich die Struktur-2.0-Analyse anders, wenn 1H erst am 4H-Trendstart und M5 erst am neuesten 1H-Swing-Schenkel beginnt?
// Variante a = Chart heute (PANE_LOAD), b/c = gekürzte Kerzen (je periode Kerzen Vorlauf wie STRUKTUR_START). Nur lesen, nichts schreiben.
// Aufruf: node analysis/top-down-wurzel/wurzelVergleich.mjs [XAUUSD] [asOf ISO] [1H-Start ISO] [M5-Start ISO, Komma]
import { performance } from 'node:perf_hooks';
import { ladeTs3 } from '../ts3-jahressuche/ts3Laden.mjs';

const [SYMBOL = 'XAUUSD', AS_OF = '2026-05-12T15:50+02:00', H1_START = '2026-04-17T15:00+02:00', M5_STARTS = '2026-05-11T07:00+02:00,2026-05-11T07:55+02:00'] = process.argv.slice(2);
const sek = s => Date.parse(s) / 1000, asOf = sek(AS_OF);
const ctx = await ladeTs3(SYMBOL), lib = ctx.lib;
const { analyzeChain, strukturAnalyse, swingRanges, internRanges, phaseAt, PANE_LOAD, BAR_SEC, DEFAULT_PERIODEN, markIgnoredCandles, htfObCandles, lsInducementTier } = lib;
// 1H und 4H wie der Chart nachladen (9000 bzw. 2400 Kerzen bis asOf, nur lesend): der Kerzen-Cache der Jahressuche beginnt erst im Januar.
const forex = await ctx.server.ssrLoadModule('/src/forexCandles.js');
for (const [bar, n] of PANE_LOAD.filter(([bar]) => bar === '1h' || bar === '4h')) ctx.candles[bar] = await forex.fetchInitialCandles(SYMBOL, bar, n, asOf * 1000);
const offset = s => ctx.berlin.berlinOffsetMinutes(s * 1000), TF = { '4h': '4H', '1h': '1H', '15m': 'M15', '5m': 'M5' };
const b = t => (t == null ? '–' : new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(t * 1000).replace(',', ''));

// Kerzen wie dobStructure2Chain: je Ebene die letzten PANE_LOAD geschlossenen Kerzen bis asOf; ab[bar] kürzt zusätzlich vorne.
function bars(ab = {}) {
  return Object.fromEntries(PANE_LOAD.map(([bar, n]) => {
    const sec = BAR_SEC[TF[bar]], zu = ctx.candles[bar].filter(c => c.time + sec <= asOf).slice(-n)
      .filter(c => ab[bar] == null || c.time >= ab[bar] - DEFAULT_PERIODEN[TF[bar]] * sec);
    const rows = markIgnoredCandles(zu, ctx.sessions, offset);
    return [bar, bar === '5m' ? rows : htfObCandles(rows, ctx.sessions, offset)];
  }));
}
const zeit = f => { const t = performance.now(); const r = f(); return [r, Math.round(performance.now() - t)]; };

function bild(chain, tf) {
  const L = chain.levels[tf], p = phaseAt(L, asOf, { asOf }), a = strukturAnalyse(chain, { tf, asOf });
  const rng = r => `${r.richtung} ${b(r.start.zeit)}@${r.start.preis} → ${b(r.ende?.zeit)}@${r.ende?.preis ?? '–'}`;
  return {
    kerzenAb: b(L.candles[0]?.time), phase: `${p.phase ?? '–'}/${p.richtung ?? '–'}${p.status ? ' ' + p.status : ''}${p.quelle ? ' via ' + p.quelle : ''}`, trend: a.trend ?? '–',
    swing: swingRanges(chain, { tf, asOf }).slice(-6).map(rng),
    segmente: L.segments.filter(r => r.knownAt <= asOf).slice(-6).map(r => `${r.phase}/${r.richtung} ab ${b(r.von)} (bekannt ${b(r.knownAt)}, Trend ab ${b(r.trendVon)})`),
    intern: L.intern ? internRanges(chain, { tf, asOf }).slice(-4).map(rng) : [],
    ls: a.ls.map(l => `${l.typ} ${b(l.zeit)}@${l.preis} Sweep ${b(l.sweepZeit)}${tf === 'M5' ? '' : ' ' + lsInducementTier(l.zeit, l.sweepZeit)}${l.obKante ? ' OB-Kante' : ''}${l.frueherSchenkel ? ' (früherer Schenkel)' : ''}`),
    targets: a.targets.map(t => `${t.art} ${t.seite} ${t.preis}${t.wahrscheinlichkeit ? ' ' + t.wahrscheinlichkeit : ''}${t.art !== 'target' && t.gold ? ' gold' : ''}`),
    trendPoi: a.trendPoi ? `${a.trendPoi.seite} ${a.trendPoi.preis}${a.trendPoi.gold ? ' gold' : ''} OB ${b(a.trendPoi.ob.startTime)}` : '–',
    retests: a.retests.map(r => `OB ${b(r.startTime)} Retest ${b(r.retestZeit)}`),
    protected: (a.protected ?? []).slice(-6).map(q => `${q.typ} ${b(q.zeit)}@${q.preis}${q.choch ? ' CHoCH ' + b(q.choch.zeit ?? q.choch) : ''}`),
  };
}

const VARIANTEN = { 'a heute': {}, ...Object.fromEntries(M5_STARTS.split(',').map(s => [`b 1H ab ${b(sek(H1_START))}, M5 ab ${b(sek(s))}`, { '1h': sek(H1_START), '5m': sek(s) }])) };
const erg = {}, ms = {};
for (const [name, ab] of Object.entries(VARIANTEN)) {
  const B = bars(ab), bz = { instrument: SYMBOL, ...B };
  analyzeChain(bz); // warm
  const [chain, tKette] = zeit(() => analyzeChain(bz));
  ms[name] = { 'Kerzen 4H/1H/M5': `${B['4h'].length}/${B['1h'].length}/${B['5m'].length}`, 'Kette gesamt (mit Zonen)': tKette };
  // Je Ebene allein, ohne Zonen-Erkennung: reine Strukturrechnung der Ebene.
  for (const tf of ['4H', '1H', 'M5']) ms[name][`Struktur ${tf}`] = Math.min(...[1, 2, 3].map(() => zeit(() => analyzeChain(bz, { chain: [tf], zones: [] }))[1]));
  erg[name] = {};
  for (const tf of ['4H', '1H', 'M5']) { const [r, t] = zeit(() => bild(chain, tf)); erg[name][tf] = r; ms[name][`Analyse ${tf}`] = t; }
}
const [basis, ...rest] = Object.keys(erg);
console.log(`\n# ${SYMBOL} Stand ${b(asOf)} · Variante ${basis}`);
for (const tf of ['4H', '1H', 'M5']) console.log(`\n## ${tf}\n` + JSON.stringify(erg[basis][tf], null, 1));
for (const name of rest) {
  console.log(`\n# Unterschiede: ${name} gegen ${basis}`);
  for (const tf of ['4H', '1H', 'M5']) for (const k of Object.keys(erg[basis][tf])) {
    const x = JSON.stringify(erg[basis][tf][k]), y = JSON.stringify(erg[name][tf][k]);
    if (x !== y) console.log(`- ${tf} ${k}:\n    heute: ${x}\n    spät:  ${y}`);
  }
}
console.log('\n# Laufzeit ms'); console.table(ms);
await ctx.server.close();
