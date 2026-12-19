// Fälle M5-OB der vorigen Session als OB1 eines DOB. Format: test/chartTechnikCases.test.js. Spezifikation: test/dobOlderFirstOrderBlock.test.js.
import { untouchedOlderOrderBlocks } from './index.ts';
import { UNBERUEHRT_JA, UNBERUEHRT_NEIN, UNBERUEHRT_ZU_ALT } from './caseCandles/olderOrderBlockExamples.js';

const um = (t) => new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(t * 1000);
const px = (b, p) => p.toFixed(b.asset === 'XAUUSD' ? 2 : 5);
const kopf = (b) => `${b.asset.slice(0, 3)} ${b.dir === -1 ? 'Short' : 'Long'}, OB ${um(b.ob.startTime)}: ${px(b, b.ob.bottom)}–${px(b, b.ob.top)}`;
// Die Funktion liest aus den M1 nur Marktschlüsse und Minuten; darum genügt eine lückenlose Reihe mit den zwei echten Pausen.
const minuten = ({ pausen: [[zu, vorige], [ende, session]] }) => { const out = [];
  for (let t = zu - 7200; t < session + 60; t += 60) if (t < zu || (t >= vorige && t < ende) || t >= session) out.push({ time: t });
  return out; };
const fall = (b, unberuehrt) => ({ fn: 'untouchedOlderOrderBlocks', source: { asset: b.asset, tf: '5M' }, candles: b.candles, expected: unberuehrt,
  chart: { barSpacing: Math.max(3, Math.floor(1100 / b.candles.length)) },
  run: (c) => untouchedOlderOrderBlocks({ instrument: b.asset, m5Candles: c, m1Candles: minuten(b) }).zu(b.session).some((o) => o.startTime === b.ob.startTime && o.dir === b.dir),
  overlay: (_, c) => ({ zones: [{ top: b.ob.top, bottom: b.ob.bottom, startTime: b.ob.startTime, endTime: c.at(-1).time, dir: b.dir }],
    markers: [...(b.beruehrt ? [{ time: b.beruehrt, text: 'berührt' }] : []), { time: c.find((k) => k.time + 300 > b.retest).time, text: unberuehrt ? 'OB1-Retest' : 'zu spät' }] }) });

export default {
  docs: {
    untouchedOlderOrderBlocks: { text: 'Ein M5-OB aus der vorigen Session (montags: Freitag) darf OB1 eines DOB sein, wenn ihn bis zum Beginn der laufenden Session keine Kerze berührt hat. '
      + 'Seine erste Berührung danach ist der OB1-Retest. Der zweite OB stammt immer aus der laufenden Session.' },
  },
  cases: [
    ...UNBERUEHRT_JA.map((b) => ({ ...fall(b, true), name: `${kopf(b)}, unberührt bis zum Retest ${um(b.retest)}`,
      description: `Erkannt ${um(b.ob.recognizedAt)}, laufende Session ab ${um(b.session)}. Der Retest ${um(b.retest)} ist die erste Berührung. OB2 des DOB: ${um(b.ob2)}.` })),
    ...UNBERUEHRT_ZU_ALT.map((b) => ({ ...fall(b, false), name: `${kopf(b)}, unberührt, aber älter als die vorige Session, kein OB1`,
      description: `Erkannt ${um(b.ob.recognizedAt)}, die vorige Session begann erst ${um(b.pausen[0][1])}. Ohne die Grenze gäbe es einen DOB mit Retest ${um(b.retest)} und OB2 ${um(b.ob2)}.` })),
    ...UNBERUEHRT_NEIN.map((b) => ({ ...fall(b, false), name: `${kopf(b)}, schon ${um(b.beruehrt)} berührt, kein OB1`,
      description: `Erkannt ${um(b.ob.recognizedAt)}, aber schon ${um(b.beruehrt)} berührt, vor der laufenden Session ab ${um(b.session)}. Ohne die Regel gäbe es einen DOB mit Retest ${um(b.retest)} und OB2 ${um(b.ob2)}.` })),
  ],
};
