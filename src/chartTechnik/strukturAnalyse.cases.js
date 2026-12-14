// Fälle M5 Analyse (strukturAnalyse auf M5). Format: test/chartTechnikCases.test.js. Die 4H-Stände prüft die Fall-Reihe „H4 Analyse“.
import { strukturAnalyse, analyzeChain, candlesKnownAt } from './index.ts';
import { XAUUSD_M5_2026_09_14 } from './caseCandles/xauusdM5_2026_09_14.js';

const B = (s) => Date.parse(`2026-09-14T${s}+02:00`) / 1000;
// Replay T wie im Chart: nur die bis T geschlossenen M5-Kerzen, asOf = T.
const lsZu = (candles) => {
  const asOf = candles.at(-1).time + 300;
  return strukturAnalyse(analyzeChain({ instrument: 'XAUUSD', '5m': candles }), { tf: 'M5', asOf }).ls
    .filter((l) => l.zeit >= B('00:00')).map(({ typ, zeit, preis, sweepZeit }) => ({ typ, zeit, preis, sweepZeit }));
};
const hoch = (zeit, preis, sweep) => ({ typ: 'high', zeit: B(zeit), preis, sweepZeit: B(sweep) });
const stand = (replay, name, description, expected) => ({
  fn: 'strukturAnalyse', name, description, source: { asset: 'XAUUSD', tf: 'M5' }, candles: candlesKnownAt(XAUUSD_M5_2026_09_14, B(replay), 300, Infinity), expected,
  // Das Bild zeigt nur den Morgen; die Lib rechnet auf allen Kerzen des Falls.
  chart: { barSpacing: 3 },
  run: lsZu,
  overlay: (r, c) => ({ levels: r.map((l) => ({ dir: l.typ === 'high' ? 1 : -1, price: l.preis, pivotTime: l.zeit, endTime: c.at(-1).time, touched: true })),
    markers: r.map((l) => ({ time: l.sweepZeit, text: 'Sweep' })) }),
});

export default {
  docs: {
    strukturAnalyse: {
      text: 'H4/H1/M5 Analyse einer Ebene von Struktur 2.0, Stand asOf. Ein LS lebt nur, solange das Level hält: Schließt eine Kerze nach dem Sweep wieder jenseits des Levels, ist der LS tot, außer ein Gegen-OB (Umkehr) nach dem Sweep war da schon bekannt und ist noch nicht gebrochen. Ein toter LS kommt nicht zurück.',
    },
  },
  cases: [
    stand('07:25', 'XAU 14.09. Replay 07:25: Sweep des Hochs 06:25', 'Die Kerze 07:00 holt das Hoch 06:25 (4331,69) und schließt darunter zurück: M5-LS.', [hoch('06:25', 4331.69, '07:00')]),
    stand('07:35', 'XAU 14.09. Replay 07:35: LS 06:25 tot, neue LS 05:20 und 05:50', 'Die Kerze 07:30 schließt über 4331,69 und bricht dabei den bärischen OB 07:20: Das Level hat nicht gehalten. Dieselbe Kerze holt die Hochs 05:20 und 05:50.', [hoch('05:20', 4336.42, '07:30'), hoch('05:50', 4333.69, '07:30')]),
    stand('07:45', 'XAU 14.09. Replay 07:45: LS 05:20 lebt', 'Kein Schluss über 4336,42. Der LS 05:50 ist mit dem Schluss der Kerze 07:35 gestorben.', [hoch('05:20', 4336.42, '07:30')]),
    stand('08:05', 'XAU 14.09. Replay 08:05: LS 05:20 tot, LS 06:25 bleibt tot', 'Die Kerze 07:55 schließt über 4336,42. Der schon tote LS 06:25 darf danach nicht wieder erscheinen.', [{ typ: 'low', zeit: B('07:30'), preis: 4325.17, sweepZeit: B('07:50') }]),
  ],
};
