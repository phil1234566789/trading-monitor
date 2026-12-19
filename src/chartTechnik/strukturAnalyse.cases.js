// Fälle M5 Analyse (strukturAnalyse auf M5). Format: test/chartTechnikCases.test.js. Die 4H-Stände prüft die Fall-Reihe „H4 Analyse“.
import { strukturAnalyse, analyzeChain, candlesKnownAt } from './index.ts';
import { XAUUSD_M5_2026_09_14, XAUUSD_M5_2026_06_09 } from './caseCandles/xauusdM5LsTod.js';
import { XAUUSD_M5_2026_02_11, XAUUSD_M5_2026_02_25 } from './caseCandles/xauusdM5LsExtrem.js';
import { XAUUSD_M5_2026_02_04, XAUUSD_M5_2026_02_06 } from './caseCandles/xauusdM5PoiLs.js';
import { M5_LS_KERZEN, M5_LS_BEISPIELE } from './caseCandles/m5LsBeispiele.js';
import { LS_INTERN_KERZEN, LS_INTERN_BEISPIELE } from './caseCandles/lsInternBeispiele.js';
import { M15_KANTEN_KERZEN, M15_KANTEN_BEISPIELE } from './caseCandles/m15KantenBeispiele.js';

const B = (s, tag = '09-14') => Date.parse(`2026-${tag}T${s}+02:00`) / 1000;
const W = (s) => Date.parse(`2026-02-${s}:00+01:00`) / 1000;
// Replay T wie im Chart: nur die bis T geschlossenen M5-Kerzen, asOf = T. Ohne nur: alle LS der letzten 12 Stunden; nur = Pivot-Zeit des
// einen LS, um den es geht.
const lsZu = (candles, nur) => {
  const asOf = candles.at(-1).time + 300;
  return strukturAnalyse(analyzeChain({ instrument: 'XAUUSD', '5m': candles }), { tf: 'M5', asOf }).ls
    .filter((l) => (nur ? l.zeit === nur : l.zeit >= candles.at(-1).time - 12 * 3600)).map(({ typ, zeit, preis, sweepZeit }) => ({ typ, zeit, preis, sweepZeit }));
};
const stand = (replay, name, description, expected, alle = XAUUSD_M5_2026_09_14, nur = null) => ({
  fn: 'strukturAnalyse', name, description, source: { asset: 'XAUUSD', tf: 'M5' }, candles: candlesKnownAt(alle, replay > 1e9 ? replay : B(replay), 300, Infinity), expected,
  // Das Bild zeigt nur den Morgen; die Lib rechnet auf allen Kerzen des Falls.
  chart: { barSpacing: 3 },
  run: (c) => lsZu(c, nur),
  overlay: (r, c) => ({ levels: r.map((l) => ({ dir: l.typ === 'high' ? 1 : -1, price: l.preis, pivotTime: l.zeit, endTime: c.at(-1).time, touched: true })),
    markers: r.map((l) => ({ time: l.sweepZeit, text: 'Sweep' })) }),
});

const LS_0350 = { typ: 'low', zeit: W('25T03:50'), preis: 5166.16, sweepZeit: W('25T12:10') };
const LS_0655 = { typ: 'low', zeit: W('11T06:55'), preis: 5046, sweepZeit: W('11T09:30') };

// Trend-POI auf M5: flacher OB nach einem LS zählt ohne Fib 0,382, solange der LS in der Liste ls steht (h4Poi.js).
const trendPoi = (t, alle, name, description, [start, bottom, top]) => ({
  fn: 'strukturAnalyse', name, description, source: { asset: 'XAUUSD', tf: 'M5' }, candles: candlesKnownAt(alle, W(t), 300, Infinity), chart: { barSpacing: 3 },
  expected: { startTime: W(start), bottom, top },
  run: (c) => { const { startTime, bottom, top } = strukturAnalyse(analyzeChain({ instrument: 'XAUUSD', '5m': c }), { tf: 'M5', asOf: W(t) }).trendPoi.ob; return { startTime, bottom, top }; },
  overlay: (r, c) => ({ zones: [{ dir: 1, top: r.top, bottom: r.bottom, startTime: r.startTime, endTime: c.at(-1).time }] }),
});

// Beispiele M5-LS (20 mit LS, 10 ohne): je Stand nur das eine Level, damit der Fall genau eine Aussage prüft.
const kerzen = (alle) => Object.fromEntries(Object.entries(alle).map(([s, rows]) => [s, rows.map(([time, open, high, low, close]) => ({ time, open, high, low, close }))]));
const reihe = kerzen(M5_LS_KERZEN), reiheM15 = kerzen(M15_KANTEN_KERZEN);
const um = (t) => new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(t * 1000);
const GRUND = { offen: 'Der Umkehr-OB ist noch nicht bekannt, die LS-Reaktion offen', tot: 'Nach dem IN bricht das Sweep-Extrem',
  sweepReactionInterrupted: 'LS-Reaktion OUT: Gegen-FVG vor dem Umkehr-OB', sweepExtremeBroken: 'LS-Reaktion OUT: Sweep-Extrem vor dem Umkehr-OB überboten' };
// m15: Beispiel einer M15-OB-Kante; die Kette bekommt dann auch die bis zum Stand geschlossenen M15-Kerzen. M15-Kanten sind vorerst
// ausgesetzt (Philip, 16.12.: „lass M15 zeug erst mal weg“): die früheren Ja-Fälle erwarten keinen LS. M5-OB-Kanten ebenso
// (dob-setup.md › LQ-Quellen): die früheren Ja-Fälle mit kante erwarten keinen LS.
const beispiel = (b, m15 = false) => {
  const level = { typ: b.typ, zeit: b.zeit, preis: b.preis, sweepZeit: b.sweepZeit }, wo = `${b.s.slice(0, 3)} ${m15 ? 'M15-OB-Kante' : b.kante ? 'OB-Kante' : 'Pivot'} ${b.typ === 'high' ? 'Hoch' : 'Tief'} ${um(b.zeit)}`;
  const da = b.da && !m15 && !b.kante;
  return { fn: 'strukturAnalyse', source: { asset: b.s, tf: 'M5' }, candles: candlesKnownAt(reihe[b.s], b.stand, 300, Infinity), chart: { barSpacing: 3 }, expected: da ? [level] : [],
    name: `M5-LS ${da ? 'ja' : 'nein'} · ${wo}, Replay ${um(b.stand)}`,
    description: m15 || b.kante ? `Sweep ${um(b.sweepZeit)}. ${m15 ? 'M15-OB-Kanten zählen vorerst' : 'OB-Kanten zählen'} nicht als LQ-Level: kein M5-LS.`
      : b.da ? `Sweep ${um(b.sweepZeit)}, Umkehr-OB ${um(b.umkehrOb)} bekannt: LS-Reaktion IN, das Sweep-Extrem hält.` : `Sweep ${um(b.sweepZeit)}. ${GRUND[b.grund]}: kein M5-LS.`,
    run: (c) => strukturAnalyse(analyzeChain({ instrument: b.s, '5m': c, ...(m15 && { '15m': candlesKnownAt(reiheM15[b.s], c.at(-1).time + 300, 900, Infinity) }) }), { tf: 'M5', asOf: c.at(-1).time + 300 }).ls
      .filter((l) => l.typ === b.typ && l.zeit === b.zeit && l.sweepZeit === b.sweepZeit).map(({ typ, zeit, preis, sweepZeit }) => ({ typ, zeit, preis, sweepZeit })),
    overlay: (r, c) => ({ levels: [{ dir: b.typ === 'high' ? 1 : -1, price: b.preis, pivotTime: b.zeit, endTime: r.length ? c.at(-1).time : b.sweepZeit, touched: true }],
      markers: [{ time: b.sweepZeit, text: r.length ? 'LS' : 'kein LS' }] }) };
};

// Interne LQ-Sweeps (lsIntern): Ist der Sweep des Levels mit Stand des Falls intern, extern oder gar kein LS (null)?
const internArt = (c, { s, tf, typ, zeit, sweepZeit }) => {
  const sec = tf === 'M5' ? 300 : 3600, a = strukturAnalyse(analyzeChain({ instrument: s, [tf === 'M5' ? '5m' : '1h']: c }), { tf, asOf: c.at(-1).time + sec, mitIntern: true });
  const da = (l) => l.typ === typ && l.zeit === zeit && l.sweepZeit === sweepZeit;
  return a.lsIntern.some(da) ? 'intern' : a.ls.some(da) ? 'extern' : null;
};
const internFall = (b, candles, name, description) => ({
  fn: 'strukturAnalyse', name, description, source: { asset: b.s, tf: b.tf }, candles, chart: { barSpacing: 3 }, expected: b.soll, run: (c) => internArt(c, b),
  overlay: (r, c) => ({ levels: [{ dir: b.typ === 'high' ? 1 : -1, price: b.preis, pivotTime: b.zeit, endTime: r ? c.at(-1).time : b.sweepZeit, touched: true }],
    markers: [{ time: b.sweepZeit, text: r ? `LS ${r}` : 'kein LS' }] }),
});
const internReihen = { 'XAUUSD|M5': reihe.XAUUSD, 'GBPUSD|M5': reihe.GBPUSD, ...Object.fromEntries(Object.entries(LS_INTERN_KERZEN)
  .map(([s, rows]) => [s, rows.map(([time, open, high, low, close, ignored]) => ({ time, open, high, low, close, ...(ignored && { ignored: true }) }))])) };
const INTERN_GRUND = { in: 'Das Level steht beim Sweep nicht im Swing-ZigZag, sonst gilt jede LS-Regel: LS-Reaktion IN, das Sweep-Extrem hält.',
  haelt: 'Das Level steht beim Sweep nicht im Swing-ZigZag, ist sonst gültig und hält.', extern: 'Das Level steht beim Sweep im Swing-ZigZag: extern, nicht intern.',
  offen: 'Level nicht im Swing-ZigZag, aber der Umkehr-OB ist noch nicht bekannt, die LS-Reaktion offen.', tot: 'Level nicht im Swing-ZigZag; nach dem IN bricht das Sweep-Extrem.',
  sweepReactionInterrupted: 'Level nicht im Swing-ZigZag, LS-Reaktion OUT: Gegen-FVG vor dem Umkehr-OB.', sweepExtremeBroken: 'Level nicht im Swing-ZigZag, LS-Reaktion OUT: Sweep-Extrem vor dem Umkehr-OB überboten.',
  levelTot: 'Level nicht im Swing-ZigZag; nach dem Sweep schließt eine 1H-Kerze jenseits des Levels.', spreadHour: 'Das Pivot liegt in der Spread Hour und ist kein LQ-Level.',
  ungueltig: 'Das geholte Pivot ist schon nach den LQ-Regeln kein gültiges Level, auch kein internes.' };
const internBeispiel = (b) => internFall(b, candlesKnownAt(internReihen[`${b.s}|${b.tf}`], b.stand, b.tf === 'M5' ? 300 : 3600, Infinity),
  `${b.tf}-LS intern ${b.soll === 'intern' ? 'ja' : 'nein'} · ${b.s.slice(0, 3)} Pivot ${b.typ === 'high' ? 'Hoch' : 'Tief'} ${um(b.zeit)}, Replay ${um(b.stand)}`, `Sweep ${um(b.sweepZeit)}. ${INTERN_GRUND[b.grund]}`);
const GOLD_2502 = candlesKnownAt(XAUUSD_M5_2026_02_25, W('25T16:00'), 300, Infinity), low2502 = (zeit, preis, sweep, soll) => ({ s: 'XAUUSD', tf: 'M5', typ: 'low', zeit: W(zeit), preis, sweepZeit: W(sweep), soll });

export default {
  docs: {
    strukturAnalyse: {
      text: 'H4/H1/M5 Analyse einer Ebene von Struktur 2.0, Stand asOf. Ein LS lebt nur, solange das Level hält: Schließt eine Kerze nach dem Sweep wieder jenseits des Levels, ist der LS tot, außer ein Gegen-OB (Umkehr) nach dem Sweep war da schon bekannt und ist noch nicht gebrochen. Ein toter LS kommt nicht zurück. M5 ist strenger: Ein LS entsteht erst, wenn seine LS-Reaktion IN ist (evaluateLiquiditySweepReaction, Umkehr-OB bekannt; offen oder OUT = kein LS), und lebt, bis ein Docht sein Sweep-Extrem bricht; ein Schluss jenseits des Levels allein beendet ihn nicht. LQ-Level sind dort Zickzack-Pivots; OB-Kanten zählen nicht. Mit mitIntern kommt auf M5 und 1H lsIntern dazu, die internen LQ-Sweeps: Das Level steht beim Sweep nicht im Swing-ZigZag, alle anderen LS-Regeln gelten gleich. Kraft, Targets und POI lesen nur ls, die externen.',
    },
  },
  cases: [
    stand('07:25', 'XAU 14.09. Replay 07:25: Hoch 06:25 geholt, noch kein LS', 'Die Kerze 07:00 holt das Hoch 06:25 (4331,69) und schließt darunter zurück. Der Umkehr-OB 07:20 ist erst um 07:30 bekannt: LS-Reaktion offen, kein M5-LS.', []),
    stand('07:35', 'XAU 14.09. Replay 07:35: LS 06:25 tot, Hochs 05:20 und 05:50 ohne Reaktion', 'Die Kerze 07:30 läuft über das Sweep-Extrem 4332,70, im selben Moment wird der Umkehr-OB 07:20 bekannt: Das Extrem hat nicht gehalten. Dieselbe Kerze holt die Hochs 05:20 und 05:50, beide noch ohne Umkehr-OB: kein M5-LS.', []),
    stand('07:45', 'XAU 14.09. Replay 07:45: Hoch 05:20 weiter ohne Reaktion', 'Kein Schluss über 4336,42, aber auch kein Umkehr-OB: kein M5-LS.', []),
    stand('08:05', 'XAU 14.09. Replay 08:05: LS 06:25 bleibt tot, Tief 07:30 ohne Reaktion', 'Die Kerze 07:55 schließt über 4336,42. Der schon tote LS 06:25 darf danach nicht wieder erscheinen. Das Tief 07:30 (Sweep 07:50) hat noch keinen Umkehr-OB: kein M5-LS.', []),
    stand(B('19:25', '06-09'), 'XAU 09.06. Replay 19:25: Hoch 18:35 geholt, noch kein LS', 'Die Kerze 19:20 holt das Hoch 18:35 (4267,67) und schließt darunter. Ohne Umkehr-OB ist die LS-Reaktion offen: kein M5-LS.', [], XAUUSD_M5_2026_06_09),
    stand(B('19:45', '06-09'), 'XAU 09.06. Replay 19:45: Docht über dem Sweep-Hoch vor dem Umkehr-OB', 'Die Kerze 19:40 läuft mit 4268,06 über das Sweep-Hoch 4267,88, bevor der Umkehr-OB 19:45 bekannt ist: kein M5-LS, die LS-Reaktion endet OUT (Sweep-Extrem überboten).', [], XAUUSD_M5_2026_06_09),
    stand(B('20:20', '06-09'), 'XAU 09.06. Replay 20:20: LS 18:35 tot', 'Das Sweep-Extrem 4267,88 ist seit der Kerze 19:40 überboten, vor dem Umkehr-OB: LS-Reaktion OUT.', [], XAUUSD_M5_2026_06_09),
    stand(B('21:35', '06-09'), 'XAU 09.06. Replay 21:35: LS 18:35 bleibt tot', 'Zum Entry des Gold-Short 21:34 gibt es keinen M5-LS mehr.', [], XAUUSD_M5_2026_06_09),
    // Der Anlass für interne LQ-Sweeps, danach 20 Ja- und 10 Nein-Beispiele.
    internFall(low2502('25T12:40', 5166.3, '25T15:35', 'intern'), GOLD_2502, 'XAU 25.02. Replay 16:00: Tief 12:40 ist ein interner LQ-Sweep', 'Das Tief 12:40 (5166,30) steht beim Sweep 15:35 nicht im Swing-ZigZag, erfüllt sonst aber jede LS-Regel.'),
    internFall(low2502('25T13:35', 5177.23, '25T15:25', 'extern'), GOLD_2502, 'XAU 25.02. Replay 16:00: Tief 13:35 bleibt extern', 'Das Tief 13:35 (5177,23, Sweep 15:25) steht im Swing-ZigZag.'),
    ...LS_INTERN_BEISPIELE.map(internBeispiel),
    ...[
      ['25T15:40', true, 'Die Kerze 15:35 schließt mit 5159,72 unter dem Level, ihr Tief 5158,31 hält aber über dem Sweep-Extrem 5154,68. Philip: „das sweep extrem.“'],
      ['25T15:45', true, 'Das Sweep-Extrem 5154,68 (12:15) hält weiter.'],
      ['25T21:55', true, 'Letzter Stand vor dem Bruch des Sweep-Extrems.'],
      ['25T22:00', false, 'Die Kerze 21:55 läuft bis 5144,68 unter das Sweep-Extrem 5154,68: der LS endet.'],
    ].map(([t, da, text]) => stand(W(t), `XAU ${t.slice(0, 2)}.02. Replay ${t.slice(3)}: LS 03:50 ${da ? 'lebt' : 'tot'}`, `Tief 03:50 (5166,16), Sweep 12:10. ${text}`, da ? [LS_0350] : [], XAUUSD_M5_2026_02_25, LS_0350.zeit)),
    ...[['11T14:30', true, 'Das Sweep-Extrem 5045,40 (09:30) hält.'],
      ['11T14:35', false, 'Die Kerze 14:30 läuft bis 5018,41 unter das Sweep-Extrem 5045,40. Dass sie mit 5049,28 wieder über dem Level schließt, rettet den LS nicht: Der Docht genügt (sweepExtremeBrokenAt).'],
    ].map(([t, da, text]) => stand(W(t), `XAU 11.02. Replay ${t.slice(3)}: LS 06:55 ${da ? 'lebt' : 'tot'}`, `Tief 06:55 (5046,00), Sweep 09:30. ${text}`, da ? [LS_0655] : [], XAUUSD_M5_2026_02_11, LS_0655.zeit)),
    trendPoi('04T07:55', XAUUSD_M5_2026_02_04, 'XAU 04.02. Replay 07:55: flacher OB nach dem LS ist Trend-POI', 'LS-Reaktion IN mit dem Umkehr-OB 07:45. Kerzen haben unter beiden Levels geschlossen (07:10 und 07:25), das Sweep-Extrem 5050,68 hält: Die LS leben, der OB 07:45 zählt ohne Fib 0,382.', ['04T07:45', 5060.2, 5070.9]),
    trendPoi('10T18:25', XAUUSD_M5_2026_02_06, 'XAU 10.02. Replay 18:25: ersetzter LS trägt keinen flachen Trend-POI', 'Das Tief 01:45 (5008,63) ist um 16:35 geholt, ein tieferes, selbst geholtes Tief ersetzt diesen LS. Der flache OB 18:15 zählt deshalb nicht, Trend-POI bleibt der OB 06.02. 15:30.', ['06T15:30', 4894.2, 4907.8]),
    trendPoi('11T16:00', XAUUSD_M5_2026_02_06, 'XAU 11.02. Replay 16:00: Sweep mit Reaktion OUT trägt keinen flachen Trend-POI', 'Die Kerze 14:30 bricht das Sweep-Extrem des LS 06:55 und holt mehrere Tiefs, deren LS-Reaktion OUT ist, auch solche, deren Level im Schluss hält (10.02. 22:45, 5019,74). Aus diesen Sweeps entsteht kein M5-LS, und die Ausnahme der älteren LS endete am Target 5076,09: Der flache OB 15:50 zählt nicht, Trend-POI bleibt der OB 06.02. 21:50.', ['06T21:50', 4939.87, 4945.56]),
    ...M5_LS_BEISPIELE.map((b) => beispiel(b)),
    ...M15_KANTEN_BEISPIELE.map((b) => beispiel(b, true)),
  ],
};
