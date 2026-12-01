import { watch } from 'vue';
import { applyChartQuery } from './useChartLinkRoute.js';

export function useTradeSetup2Route(query, state, symbols) {
  watch(query, q => {
    if (typeof q.setup2 !== 'string' || !q.setup2 || typeof q.run !== 'string' || !q.run) return;
    if (q.variant === 'wide' || q.variant === 'narrow' || q.variant === 'both') state.tradeSetup2Variant.value = q.variant==='both'?'':q.variant;
    applyChartQuery(q, state, symbols, q.bar === '1m' ? '1m' : '5m');
  }, { immediate: true });
}
