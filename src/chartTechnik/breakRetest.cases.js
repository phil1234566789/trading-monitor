// Fälle Break & Retest. Format: test/chartTechnikCases.test.js. Spezifikation: test/breakRetest.test.js (Philips Beispiele).
import { breakRetests } from './index.ts';
import { EURUSD_M5_2026_11_27 } from './caseCandles/eurusdM5_2026_11_27.js';

const berlin = (hhmm) => Date.parse(`2026-11-27T${hhmm}:00+01:00`) / 1000;
const kurz = (r) => r.map((x) => ({ level: x.level.zeit, break: x.break.zeit, retest: x.retest.zeit, target: x.target.zeit, status: x.status, ende: x.ende }));

export default {
  docs: {
    breakRetests: {
      text: 'Break & Retest je Pivot (Fraktal 2/2): Break = erster Schluss jenseits, Retest = erstes Gegen-Pivot danach, dessen Docht das Level '
        + 'bis 0,5 Pip erreicht und diesseits schließt; Target = Extrem zwischen Break und Retest. Gehalten, sobald das Target erreicht ist; '
        + 'nicht gehalten bei einem Schluss zurück durchs Level; sonst läuft es.',
      link: 'marktstruktur.md#break--retest',
    },
  },
  cases: [
    {
      fn: 'breakRetests', name: 'EUR 27.11.: zwei gehaltene Short-B&R, ein nicht gehaltener', source: { asset: 'EURUSD', tf: 'M5' }, candles: EURUSD_M5_2026_11_27,
      description: 'Philips Beispiele: Tief 08:35 gebrochen 09:10, Retest 13:15 (09:15 berührt ohne Wendepunkt); Tief 11:05 gebrochen 14:10, Retest 15:40 '
        + '(0,1 Pip vor dem Level). Das Hoch 12:30 schließt nach dem Retest 13:15 um 13:50 zurück.',
      run: (c) => kurz(breakRetests(c, { sec: 300, instrument: 'EURUSD' })),
      expected: [
        { level: berlin('08:35'), break: berlin('09:10'), retest: berlin('13:15'), target: berlin('11:05'), status: 'gehalten', ende: berlin('14:10') },
        { level: berlin('11:05'), break: berlin('14:10'), retest: berlin('15:40'), target: berlin('14:35'), status: 'gehalten', ende: berlin('16:00') },
        { level: berlin('12:30'), break: berlin('12:55'), retest: berlin('13:15'), target: berlin('13:10'), status: 'nicht_gehalten', ende: berlin('13:50') },
      ],
      overlay: (r) => ({ markers: r.flatMap((x) => [{ time: x.break, text: 'Break' }, { time: x.retest, text: 'Retest' }]) }),
    },
  ],
};
