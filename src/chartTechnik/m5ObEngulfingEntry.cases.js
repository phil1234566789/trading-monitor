// Fälle Engulfing am zweiten OB eines DOB (DOB-Route d, Trade-Setup 3.0). Format: test/chartTechnikCases.test.js.
// Spezifikation: test/m5ObEngulfingEntry.test.js (Finder), test/doubleOrderBlockEngulfingRoute.test.js (Paar-Gates der Route).
import { m5ObEngulfingEntry } from './index.ts';
import { ENGULFING_ROUTE_JA, ENGULFING_ROUTE_NEIN } from './caseCandles/m5ObEngulfingExamples.js';

const um = (t) => new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(t * 1000);
const uhr = (t) => um(t).slice(-5);
const px = (p) => p.toFixed(2);
const source = { asset: 'XAUUSD', tf: '1M' };
const kopf = (b) => `XAU ${b.dir === 'short' ? 'Short' : 'Long'} ${um(b.ob2.startTime)}: OB2 ${px(b.ob2.bottom)}–${px(b.ob2.top)}`;
// OB1 beginnt oft vor dem Ausschnitt; beide Zonen laufen bis zum Ende des Ausschnitts.
const zonen = (b, c) => [b.ob1, b.ob2].map((o) => ({ top: o.top, bottom: o.bottom, startTime: Math.max(o.startTime, c[0].time), endTime: c.at(-1).time, dir: b.dir === 'short' ? -1 : 1 }));
const fall = (b) => ({ fn: 'm5ObEngulfingEntry', source, candles: b.candles, expected: b.expected,
  ...(b.candles.length > 60 ? { chart: { barSpacing: Math.max(3, Math.floor(1100 / b.candles.length)) } } : {}),
  run: (c) => m5ObEngulfingEntry({ orderBlock: b.ob2, direction: b.dir, m1Candles: c, instrument: 'XAUUSD' }),
  overlay: (r, c) => ({ zones: zonen(b, c), markers: r.status === 'ready'
    ? [...(r.retestTime === r.engulfingTime ? [] : [{ time: r.retestTime, text: 'Retest' }]), { time: r.engulfingTime, text: 'Engulfing' }]
    : (b.retest ? [{ time: b.retest, text: 'Retest' }] : []) }) });

export default {
  docs: {
    m5ObEngulfingEntry: { text: 'Entry d) Engulfing ab M5-OB-Retest: ab dem ersten M1-Retest eines M5-OB die erste M1-Engulfing in Trade-Richtung. '
      + 'Entry ist der Schluss der Engulfing, SL die ferne Kante des M5-OB. Bricht der OB vorher (Docht an der fernen Kante), gibt es keinen Entry. '
      + 'Im DOB ist das die Route d: Die Engulfing am zweiten OB ist der Entry und bestätigt den zweiten OB, das Paar entsteht an ihrem Schluss, '
      + 'ohne M1-FVG am zweiten OB. Die Beispiele zeigen den zweiten OB (unten bei Short die nähere Zone) und den ersten OB des Paars.' },
  },
  cases: [
    ...ENGULFING_ROUTE_JA.map((b) => ({ ...fall(b), name: `${kopf(b)}, Engulfing ${uhr(b.expected.engulfingTime)}, Entry ${uhr(b.expected.entryTime)}`,
      description: `DOB aus OB1 ${um(b.ob1.startTime)} und OB2 ${um(b.ob2.startTime)} (erkannt ${uhr(b.ob2.recognizedAt)}). M1-Retest von OB2 ${uhr(b.expected.retestTime)}, `
        + `Engulfing ${uhr(b.expected.engulfingTime)}: Entry ${uhr(b.expected.entryTime)} bei ${px(b.expected.entryPrice)}, SL ${px(b.expected.stopLoss)}.` })),
    ...ENGULFING_ROUTE_NEIN.map((b) => ({ ...fall(b), name: `${kopf(b)}, Retest ${uhr(b.retest)}, gebrochen ${uhr(b.bruch)}, kein Entry`,
      description: `DOB aus OB1 ${um(b.ob1.startTime)} und OB2 ${um(b.ob2.startTime)} (erkannt ${uhr(b.ob2.recognizedAt)}). M1-Retest von OB2 ${uhr(b.retest)}; `
        + `${uhr(b.bruch)} erreicht der Docht die ferne Kante ${px(b.dir === 'short' ? b.ob2.top : b.ob2.bottom)}, bevor eine Engulfing kommt.` })),
  ],
};
