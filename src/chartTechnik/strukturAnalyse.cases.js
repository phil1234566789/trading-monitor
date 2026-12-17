// Fälle M5 Analyse (strukturAnalyse auf M5). Format: test/chartTechnikCases.test.js. Die 4H-Stände prüft die Fall-Reihe „H4 Analyse“.
import { strukturAnalyse, analyzeChain, candlesKnownAt } from './index.ts';
import { XAUUSD_M5_2026_09_14, XAUUSD_M5_2026_06_09 } from './caseCandles/xauusdM5LsTod.js';
import { M5_LS_KERZEN, M5_LS_BEISPIELE } from './caseCandles/m5LsBeispiele.js';
import { M15_KANTEN_KERZEN, M15_KANTEN_BEISPIELE } from './caseCandles/m15KantenBeispiele.js';

const B = (s, tag = '09-14') => Date.parse(`2026-${tag}T${s}+02:00`) / 1000;
// Replay T wie im Chart: nur die bis T geschlossenen M5-Kerzen, asOf = T.
const lsZu = (candles) => {
  const asOf = candles.at(-1).time + 300;
  return strukturAnalyse(analyzeChain({ instrument: 'XAUUSD', '5m': candles }), { tf: 'M5', asOf }).ls
    .filter((l) => l.zeit >= candles.at(-1).time - 12 * 3600).map(({ typ, zeit, preis, sweepZeit }) => ({ typ, zeit, preis, sweepZeit }));
};
const stand = (replay, name, description, expected, alle = XAUUSD_M5_2026_09_14) => ({
  fn: 'strukturAnalyse', name, description, source: { asset: 'XAUUSD', tf: 'M5' }, candles: candlesKnownAt(alle, replay > 1e9 ? replay : B(replay), 300, Infinity), expected,
  // Das Bild zeigt nur den Morgen; die Lib rechnet auf allen Kerzen des Falls.
  chart: { barSpacing: 3 },
  run: lsZu,
  overlay: (r, c) => ({ levels: r.map((l) => ({ dir: l.typ === 'high' ? 1 : -1, price: l.preis, pivotTime: l.zeit, endTime: c.at(-1).time, touched: true })),
    markers: r.map((l) => ({ time: l.sweepZeit, text: 'Sweep' })) }),
});

// Beispiele M5-LS (20 mit LS, 10 ohne): je Stand nur das eine Level, damit der Fall genau eine Aussage prüft.
const kerzen = (alle) => Object.fromEntries(Object.entries(alle).map(([s, rows]) => [s, rows.map(([time, open, high, low, close]) => ({ time, open, high, low, close }))]));
const reihe = kerzen(M5_LS_KERZEN), reiheM15 = kerzen(M15_KANTEN_KERZEN);
const um = (t) => new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(t * 1000);
const GRUND = { offen: 'Der Umkehr-OB ist noch nicht bekannt, die LS-Reaktion offen', tot: 'Nach dem IN schließt eine Kerze jenseits des Levels',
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
      : b.da ? `Sweep ${um(b.sweepZeit)}, Umkehr-OB ${um(b.umkehrOb)} bekannt: LS-Reaktion IN, kein Schluss jenseits des Levels.` : `Sweep ${um(b.sweepZeit)}. ${GRUND[b.grund]}: kein M5-LS.`,
    run: (c) => strukturAnalyse(analyzeChain({ instrument: b.s, '5m': c, ...(m15 && { '15m': candlesKnownAt(reiheM15[b.s], c.at(-1).time + 300, 900, Infinity) }) }), { tf: 'M5', asOf: c.at(-1).time + 300 }).ls
      .filter((l) => l.typ === b.typ && l.zeit === b.zeit && l.sweepZeit === b.sweepZeit).map(({ typ, zeit, preis, sweepZeit }) => ({ typ, zeit, preis, sweepZeit })),
    overlay: (r, c) => ({ levels: [{ dir: b.typ === 'high' ? 1 : -1, price: b.preis, pivotTime: b.zeit, endTime: r.length ? c.at(-1).time : b.sweepZeit, touched: true }],
      markers: [{ time: b.sweepZeit, text: r.length ? 'LS' : 'kein LS' }] }) };
};

export default {
  docs: {
    strukturAnalyse: {
      text: 'H4/H1/M5 Analyse einer Ebene von Struktur 2.0, Stand asOf. Ein LS lebt nur, solange das Level hält: Schließt eine Kerze nach dem Sweep wieder jenseits des Levels, ist der LS tot, außer ein Gegen-OB (Umkehr) nach dem Sweep war da schon bekannt und ist noch nicht gebrochen. Ein toter LS kommt nicht zurück. M5 ist strenger: Ein LS entsteht erst, wenn seine LS-Reaktion IN ist (evaluateLiquiditySweepReaction, Umkehr-OB bekannt; offen oder OUT = kein LS), und lebt bis zum ersten Schluss jenseits des Sweep-Levels. LQ-Level sind dort Zickzack-Pivots; OB-Kanten zählen nicht.',
    },
  },
  cases: [
    stand('07:25', 'XAU 14.09. Replay 07:25: Hoch 06:25 geholt, noch kein LS', 'Die Kerze 07:00 holt das Hoch 06:25 (4331,69) und schließt darunter zurück. Der Umkehr-OB 07:20 ist erst um 07:30 bekannt: LS-Reaktion offen, kein M5-LS.', []),
    stand('07:35', 'XAU 14.09. Replay 07:35: LS 06:25 tot, Hochs 05:20 und 05:50 ohne Reaktion', 'Die Kerze 07:30 schließt über 4331,69, im selben Moment wird der Umkehr-OB 07:20 bekannt: Das Level hat nicht gehalten. Dieselbe Kerze holt die Hochs 05:20 und 05:50, beide noch ohne Umkehr-OB: kein M5-LS.', []),
    stand('07:45', 'XAU 14.09. Replay 07:45: Hoch 05:20 weiter ohne Reaktion', 'Kein Schluss über 4336,42, aber auch kein Umkehr-OB: kein M5-LS.', []),
    stand('08:05', 'XAU 14.09. Replay 08:05: LS 06:25 bleibt tot, Tief 07:30 ohne Reaktion', 'Die Kerze 07:55 schließt über 4336,42. Der schon tote LS 06:25 darf danach nicht wieder erscheinen. Das Tief 07:30 (Sweep 07:50) hat noch keinen Umkehr-OB: kein M5-LS.', []),
    stand(B('19:25', '06-09'), 'XAU 09.06. Replay 19:25: Hoch 18:35 geholt, noch kein LS', 'Die Kerze 19:20 holt das Hoch 18:35 (4267,67) und schließt darunter. Ohne Umkehr-OB ist die LS-Reaktion offen: kein M5-LS.', [], XAUUSD_M5_2026_06_09),
    stand(B('19:45', '06-09'), 'XAU 09.06. Replay 19:45: Docht über dem Sweep-Hoch vor dem Umkehr-OB', 'Die Kerze 19:40 läuft mit 4268,06 über das Sweep-Hoch 4267,88, bevor der Umkehr-OB 19:45 bekannt ist: kein M5-LS, die LS-Reaktion endet OUT (Sweep-Extrem überboten).', [], XAUUSD_M5_2026_06_09),
    stand(B('20:20', '06-09'), 'XAU 09.06. Replay 20:20: LS 18:35 tot', 'Die Kerze 20:15 schließt mit 4269,04 über dem Level 4267,67: Das Level hat nicht gehalten.', [], XAUUSD_M5_2026_06_09),
    stand(B('21:35', '06-09'), 'XAU 09.06. Replay 21:35: LS 18:35 bleibt tot', 'Zum Entry des Gold-Short 21:34 gibt es keinen M5-LS mehr.', [], XAUUSD_M5_2026_06_09),
    ...M5_LS_BEISPIELE.map((b) => beispiel(b)),
    ...M15_KANTEN_BEISPIELE.map((b) => beispiel(b, true)),
  ],
};
