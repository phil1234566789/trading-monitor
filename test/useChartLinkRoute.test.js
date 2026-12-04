// Replay-Links (?instrument=…&bar=…&replay=…): der Timeframe aus der URL gewinnt gegen den gespeicherten.
import { expect, it } from 'vitest';
import { effectScope, ref } from 'vue';
import { useChartLinkRoute } from '../src/composables/useChartLinkRoute.js';

function harness(q) {
  const state = { currentSymbol: ref('GBPUSD'), currentBar: ref('5m'), replayTime: ref(null), replayActive: ref(false) };
  const scope = effectScope();
  scope.run(() => useChartLinkRoute(() => q, state, ['GBPUSD', 'EURUSD', 'XAUUSD']));
  scope.stop();
  return state;
}

it('übernimmt Instrument, Timeframe 4h und Replay aus dem Link', () => {
  const s = harness({ instrument: 'XAUUSD', bar: '4h', replay: '1773144000' });
  expect([s.currentSymbol.value, s.currentBar.value, s.replayTime.value, s.replayActive.value]).toEqual(['XAUUSD', '4h', 1773144000, true]);
});

it('unbekannter Timeframe bleibt beim gespeicherten, DOB-Links laufen über ihre eigene Route', () => {
  expect(harness({ instrument: 'XAUUSD', bar: '7h' }).currentBar.value).toBe('5m');
  expect(harness({ dob: 'x', instrument: 'XAUUSD', bar: '4h' }).currentSymbol.value).toBe('GBPUSD');
});
