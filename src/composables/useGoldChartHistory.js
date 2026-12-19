import { onMounted, onScopeDispose, ref } from 'vue';
import { fetchInitialCandles } from '../forexCandles.js';
import { isArchiveInstrument } from '../instrumentConfig.js';
import { WATCHED_OB_TIMEFRAMES } from '../../supabase/functions/_shared/obTimeframes.js';

// Native H1/H4/M15 statt aggregierter M5: Replay muss Touch/Invalidierung zum damaligen Stand rechnen.
export function useGoldChartHistory(symbol, refresh) {
  const candles = ref({});
  const error = ref(false);
  let timer, disposed = false, busy = false;
  async function load() {
    if (!isArchiveInstrument(symbol()) || busy) return;
    busy = true;
    error.value = false;
    try {
      const count = candles.value['1H'] ? 24 : 10000;
      const rows = await Promise.all(WATCHED_OB_TIMEFRAMES.map(tf => fetchInitialCandles(symbol(), tf.toLowerCase(), count)));
      if (disposed) return;
      const merge = (tf, rows) => [...new Map([...(candles.value[tf] ?? []), ...rows].map(c=>[c.time,c])).values()].sort((a,b)=>a.time-b.time);
      candles.value = Object.fromEntries(WATCHED_OB_TIMEFRAMES.map((tf, i) => [tf, merge(tf, rows[i])]));
      refresh();
    } catch { if (!disposed) error.value = true; }
    finally { busy = false; }
  }
  onMounted(() => { void load(); if (isArchiveInstrument(symbol())) timer = setInterval(load, 60000); });
  onScopeDispose(() => { disposed = true; clearInterval(timer); });
  return { candles, error, load };
}
