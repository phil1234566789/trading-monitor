// Sprung aus der DOB-Statistik (?dob=…): lädt den Trade, fasst den Schalter des DOB-Indikators aber nicht an.
import { expect, it, vi } from 'vitest';
import { effectScope, ref } from 'vue';
import { useDobChartRoute } from '../src/composables/useDobChartRoute.js';

vi.mock('../src/supabaseClient.js', () => {
  const chain = { select: () => chain, eq: () => chain, maybeSingle: async () => ({ data: { id: 'lauf:1', poi_kind: 'ob' }, error: null }) };
  return { supabase: { from: () => chain } };
});

it.each([false, true])('lässt showDoubleOrderBlocks=%s stehen und lädt den Trade', async (an) => {
  // Der Schalter geht bewusst mit hinein: So fällt auf, wenn der Sprung ihn wieder setzt.
  const state = { currentSymbol: ref('GBPUSD'), currentBar: ref('1h'), replayTime: ref(null), replayActive: ref(false), showDoubleOrderBlocks: ref(an) };
  const scope = effectScope();
  const trade = scope.run(() => useDobChartRoute(() => ({ dob: 'lauf:1', instrument: 'XAUUSD', bar: '5m', replay: '1773144000' }), state, ['GBPUSD', 'XAUUSD']));
  await vi.waitFor(() => expect(trade.value?.id).toBe('lauf:1'));
  expect([state.currentSymbol.value, state.currentBar.value, state.replayTime.value, state.replayActive.value]).toEqual(['XAUUSD', '5m', 1773144000, true]);
  expect(state.showDoubleOrderBlocks.value).toBe(an);
  scope.stop();
});
