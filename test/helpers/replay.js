// „Replay T“ im Test = was der Chart bei Replay T zeigt (Philip: „die tests sollen dieselben candles sehen wie ich“): nur die bis T
// geschlossenen Kerzen (clipReplay → candlesKnownAt), gerechnet mit asOf = T, dem Schluss der letzten gezeigten Kerze.
// Kein Test rechnet sich das selbst aus.
import { candlesKnownAt } from '../../src/chartTechnik/index.ts';
import { barSecondsFor } from '../../src/timeframes.js';

const BARS = new Set(['1m', '3m', '5m', '15m', '1h', '4h', '1D']);

export const replayKerzen = (rows, T, bar) => candlesKnownAt(rows, T, barSecondsFor(bar), Infinity);

// Fixture { instrument, sessions, '5m': [...], '1h': [...], ... } → dieselbe Form, jede Kerzenliste auf Replay T geschnitten.
export const replayDaten = (daten, T) => Object.fromEntries(Object.entries(daten)
  .map(([k, v]) => [k, BARS.has(k) && Array.isArray(v) ? replayKerzen(v, T, k) : v]));
