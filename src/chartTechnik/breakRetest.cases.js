// Fälle Break & Retest. Format: test/chartTechnikCases.test.js. Spezifikation: test/breakRetest.test.js (Philips Beispiele).
// Nur Philips Beispiele an BOS-Levels (Philip: „bei B&R sind nur BOS LEvel erlaubt“); weitere Fälle nach seiner Entscheidung Swing/Intern.
import { breakRetests } from './index.ts';
import { EURUSD_M5_2026_11_27 } from './caseCandles/eurusdM5_2026_11_27.js';
import { GBPUSD_H1_2026_12_09, GBPUSD_M5_2026_12_09, GBPUSD_H1_2026_11_12 } from './caseCandles/breakRetestBos.js';

const B = (s) => Date.parse(`${s}+01:00`) / 1000;
const kurz = (x) => x && { richtung: x.richtung, level: x.level.zeit, break: x.break.zeit, retest: x.retest.zeit, target: x.target.zeit, status: x.status, ende: x.ende };
const fall = (name, description, asset, tf, candles, sec, levelZeit, expected) => ({
  fn: 'breakRetests', name, description, source: { asset, tf }, candles, expected,
  run: (c) => kurz(breakRetests(c, { sec, instrument: asset }).find((x) => x.level.zeit === B(levelZeit))),
  overlay: (r) => (r ? { markers: [{ time: r.level, text: 'Level' }, { time: r.break, text: 'Break' }, { time: r.retest, text: 'Retest' }, { time: r.target, text: 'Target' }] } : {}),
});

export default {
  docs: {
    breakRetests: {
      text: 'Break & Retest je Pivot (Fraktal 2/2): Break = erster Schluss jenseits, Retest = erstes Gegen-Pivot danach, dessen Docht das Level '
        + 'erreicht (Toleranz 0 Pip, wie bei hasReactionFromLevel beschrieben) und diesseits schließt; Target = Extrem zwischen Break und Retest. Gehalten, sobald das Target erreicht ist; '
        + 'nicht gehalten bei einem Schluss zurück durchs Level; sonst läuft es.',
      link: 'marktstruktur.md#break--retest',
    },
  },
  cases: [
    fall('EUR M5 27.11.: Tief 08:35 (Swing-BOS 3, Intern-BOS 2), Retest 13:15, gehalten',
      'Philip: „Break des Levels von 08:35, Retest um 13:15“. 09:15 berührt direkt nach dem Bruch, ist aber kein Gegen-Pivot. Target ist das Tief 11:05, erreicht 14:10.',
      'EURUSD', 'M5', EURUSD_M5_2026_11_27, 300, '2026-11-27T08:35',
      { richtung: 'short', level: B('2026-11-27T08:35'), break: B('2026-11-27T09:10'), retest: B('2026-11-27T13:15'), target: B('2026-11-27T11:05'), status: 'gehalten', ende: B('2026-11-27T14:10') }),
    fall('GBP 1H Replay 11.12. 23:00: BOS-1-Level 09.12. 20:00, Retest 11.12. 11:00, läuft',
      'Philip: „Das BOS-1-Level vom 09.12. 20:00 wird nach unten gebrochen, dann retestet, und das Level hält. Nächstes Target ist das Tief vom 11.12. um 05:00.“',
      'GBPUSD', '1H', GBPUSD_H1_2026_12_09, 3600, '2026-12-09T20:00',
      { richtung: 'short', level: B('2026-12-09T20:00'), break: B('2026-12-10T15:00'), retest: B('2026-12-11T11:00'), target: B('2026-12-11T05:00'), status: 'laeuft', ende: null }),
    fall('GBP M5 Replay 11.12. 23:00: dasselbe Level (Pivot 20:15, Swing-BOS 6), läuft',
      'Dasselbe Level wie im 1H-Fall auf M5. Target ist das Tief der 1H-Kerze 11.12. 05:00 (M5 05:10). Retest 11:05 (Hoch 1,29725); '
        + 'das Pivot 10:00 fehlt 0,5 Pip und zählt bei Toleranz 0 nicht.',
      'GBPUSD', 'M5', GBPUSD_M5_2026_12_09, 300, '2026-12-09T20:15',
      { richtung: 'short', level: B('2026-12-09T20:15'), break: B('2026-12-10T15:30'), retest: B('2026-12-11T11:05'), target: B('2026-12-11T05:10'), status: 'laeuft', ende: null }),
    fall('GBP 1H: BOS-4-Level 12.11. 04:00, Retest 13.11. 15:00, gehalten',
      'Philip: „GBP 1h TF · BOS-4 12.11. 04:00 · B&R mit candles 13.11. 14:00, 13.11. 15:00“. 14:00 berührt das Level, 15:00 ist das Gegen-Pivot.',
      'GBPUSD', '1H', GBPUSD_H1_2026_11_12, 3600, '2026-11-12T04:00',
      { richtung: 'short', level: B('2026-11-12T04:00'), break: B('2026-11-12T15:00'), retest: B('2026-11-13T15:00'), target: B('2026-11-13T13:00'), status: 'gehalten', ende: B('2026-11-13T16:00') }),
    {
      fn: 'breakRetests', name: 'EUR M5 27.11.: Tief 11:05 (1,09549), 15:40 knapp verfehlt: 0,1 Pip fehlen, Toleranz 0, kein Retest',
      description: 'Philip nannte „Break des Levels von 11:05, Retest um 15:40“. Das Hoch um 15:40 ist 1,09548, dem Level fehlen 0,1 Pip. '
        + 'Bei Toleranz 0 zählt knapp verfehlt nicht: kein B&R. Die Lib meldet 15:40 nur als verworfenen Kandidaten (retest_knapp_verfehlt).',
      source: { asset: 'EURUSD', tf: 'M5' }, candles: EURUSD_M5_2026_11_27.filter((k) => k.time >= Date.parse('2026-11-27T10:45:00+01:00') / 1000 && k.time <= Date.parse('2026-11-27T16:00:00+01:00') / 1000),
      chart: { barSpacing: 8 },
      run: (c) => {
        const alle = breakRetests(c, { sec: 300, instrument: 'EURUSD', mitVerworfenen: true }).filter((x) => x.level.zeit === B('2026-11-27T11:05'));
        const k = alle.find((x) => x.kandidat?.zeit === B('2026-11-27T15:40'));
        return { br: alle.some((x) => x.status !== 'verworfen'), kandidat: k && { zeit: k.kandidat.zeit, preis: k.kandidat.preis, grund: k.grund, fehltPips: Math.round(k.fehltPreis * 1e5) / 10 } };
      },
      expected: { br: false, kandidat: { zeit: B('2026-11-27T15:40'), preis: 1.09548, grund: 'retest_knapp_verfehlt', fehltPips: 0.1 } },
      overlay: () => ({ levels: [{ dir: 1, price: 1.09549, pivotTime: B('2026-11-27T11:05'), endTime: B('2026-11-27T16:00'), touched: false }],
        markers: [{ time: B('2026-11-27T11:05'), text: 'Level' }, { time: B('2026-11-27T14:10'), text: 'Break' }, { time: B('2026-11-27T15:40'), text: '0,1 Pip fehlen' }] }),
    },
  ],
};
