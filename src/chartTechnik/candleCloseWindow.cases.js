// Fälle des Kerzen-Cutoffs. Format: test/chartTechnikCases.test.js.
import { candlesKnownAt } from './index.ts';

const T0 = Date.parse('2026-01-08T09:00:00Z') / 1000;
const k = (i) => ({ time: T0 + i * 3600, open: 1.3, high: 1.301, low: 1.299, close: 1.3 });
const H1 = [k(0), k(1), k(2), k(3)];
const zeiten = (rows) => rows.map((c) => c.time);

export default {
  docs: {
    candlesKnownAt: {
      text: 'Kerzen, die zum Zeitpunkt asOf bekannt sind. Im Replay nur geschlossene Kerzen: eine Kerze, die bei asOf öffnet oder '
        + 'davor öffnet und erst danach schließt, fällt weg. Live bleibt die laufende Kerze mit ihrem bisherigen Stand sichtbar.',
    },
  },
  cases: [
    {
      fn: 'candlesKnownAt', name: 'Replay: Kerze an asOf fällt weg', candles: H1,
      description: 'Synthetisch, H1: asOf = Open der dritten Kerze, jetzt liegt später. Sichtbar sind nur die zwei geschlossenen Kerzen.',
      run: (c) => zeiten(candlesKnownAt(c, T0 + 2 * 3600, 3600, T0 + 10 * 3600)), expected: [T0, T0 + 3600],
    },
    {
      fn: 'candlesKnownAt', name: 'Live: laufende Kerze bleibt', candles: H1,
      description: 'Synthetisch, H1: jetzt = mitten in der vierten Kerze, ohne asOf und mit asOf = jetzt. Alle vier Kerzen bleiben.',
      run: (c) => [null, T0 + 3 * 3600 + 900].map((asOf) => zeiten(candlesKnownAt(c, asOf, 3600, T0 + 3 * 3600 + 900))),
      expected: [[T0, T0 + 3600, T0 + 7200, T0 + 10800], [T0, T0 + 3600, T0 + 7200, T0 + 10800]],
    },
  ],
};
