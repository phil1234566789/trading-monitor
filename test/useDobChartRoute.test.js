// Sprung ?dob=…: Gibt es den Trade, bleibt der Schalter des DOB-Indikators, wie er ist. Ohne Trade (DOB-Watcher, Telegram)
// wäre nichts markiert, dann geht der Indikator an.
import { beforeEach, expect, it, vi } from 'vitest';
import { effectScope, nextTick, ref } from 'vue';
import { useDobChartRoute } from '../src/composables/useDobChartRoute.js';

const antworten = vi.hoisted(() => ({}));
vi.mock('../src/supabaseClient.js', () => ({ supabase: { from: () => {
  let id;
  const chain = { select: () => chain, eq: (_, v) => { id = v; return chain; }, maybeSingle: () => antworten[id] };
  return chain;
} } }));

const zeile = (id) => Promise.resolve({ data: { id, poi_kind: 'ob' }, error: null });
const link = (dob) => ({ dob, instrument: 'XAUUSD', bar: '5m', replay: '1773144000' });

function sprung(an, dob) {
  const state = { currentSymbol: ref('GBPUSD'), currentBar: ref('1h'), replayTime: ref(null), replayActive: ref(false), showDoubleOrderBlocks: ref(an) };
  const query = ref(link(dob));
  const trade = effectScope().run(() => useDobChartRoute(() => query.value, state, ['GBPUSD', 'XAUUSD']));
  return { state, query, trade };
}

beforeEach(() => { for (const k of Object.keys(antworten)) delete antworten[k]; });

it.each([false, true])('mit Trade-Zeile bleibt der Schalter auf %s', async (an) => {
  antworten['lauf:1'] = zeile('lauf:1');
  const { state, trade } = sprung(an, 'lauf:1');
  await vi.waitFor(() => expect(trade.value?.id).toBe('lauf:1'));
  expect([state.currentSymbol.value, state.currentBar.value, state.replayTime.value, state.replayActive.value]).toEqual(['XAUUSD', '5m', 1773144000, true]);
  expect(state.showDoubleOrderBlocks.value).toBe(an);
});

it.each([
  ['ohne Trade-Zeile', { data: null, error: null }],
  ['bei einem Ladefehler', { data: null, error: new Error('offline') }],
])('%s geht der Schalter an', async (_, antwort) => {
  antworten.paar = Promise.resolve(antwort);
  const { state, trade } = sprung(false, 'paar');
  await vi.waitFor(() => expect(state.showDoubleOrderBlocks.value).toBe(true));
  expect(trade.value).toBeNull();
});

it('ein überholter Sprung ohne Trade-Zeile schaltet nichts mehr ein', async () => {
  let antworte;
  antworten.paar = new Promise((r) => { antworte = r; });
  antworten['lauf:1'] = zeile('lauf:1');
  const { state, query, trade } = sprung(false, 'paar');
  query.value = link('lauf:1');
  await vi.waitFor(() => expect(trade.value?.id).toBe('lauf:1'));
  antworte({ data: null, error: null });
  await nextTick(); await nextTick();
  expect(state.showDoubleOrderBlocks.value).toBe(false);
});
