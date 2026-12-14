import {describe,it,expect} from 'vitest';
import {ref,nextTick} from 'vue';
import {dobStatisticsLink,dobJournalRangeLink,dobTradePinKey} from '../src/dobTradeStatistics.js';
import {useJournalRoute} from '../src/composables/useJournalRoute.js';

// Gold-Short 12.11.2026, Entry 14:09 Berlin: Dealing Range und Statistik-Trade (Lauf dob-setup-v4) hängen über den Mustertrade-Pin zusammen.
const trade={id:'dob-setup-v4:dob:XAUUSD:-1:1794482100:1794486300:d',run_id:'dob-setup-v4',instrument:'XAUUSD',direction:'short',entry_time:1794488940,entry_price:3938,stop_price:3948.35};

describe('Dealing Range ↔ Statistik-Trade',()=>{
 it('Sprung von der Dealing Range zum Trade nennt Lauf, Jahr und den laufunabhängigen Schlüssel',()=>{
  expect(dobTradePinKey(trade)).toBe('XAUUSD:short:1794488940:3938:3948.35');
  expect(dobStatisticsLink(trade)).toEqual({path:'/dob-statistik',query:{instrument:'XAUUSD',run:'dob-setup-v4',year:'2026',trade:'XAUUSD:short:1794488940:3938:3948.35'}});
 });
 it('Sprung vom Trade ins Journal öffnet die Ausführung der Dealing Range',async()=>{
  const link=dobJournalRangeLink('XAUUSD',152);
  expect(link).toEqual({path:'/',query:{instrument:'XAUUSD',journalRange:'152'}});
  const position={id:181,dealingRangeId:152,instrument:'XAUUSD',entryTime:1794488940,exitTime:1794495000};
  const state={trades:ref([]),currentSymbol:ref('GBPUSD'),selectedTradingAccountId:ref(1),showTrades:ref(false),replayActive:ref(false),replayTime:ref(null)},opened=[];
  useJournalRoute(()=>link.query,{...state,open:t=>opened.push(t),select:async()=>{}});
  expect(state.currentSymbol.value).toBe('XAUUSD');expect(state.showTrades.value).toBe(true);
  state.trades.value=[{id:7,dealingRangeId:9,instrument:'XAUUSD'},position];await nextTick();
  expect(opened).toEqual([position]);expect(state.replayTime.value).toBe(1794495000);
  state.trades.value=[position];await nextTick();
  expect(opened).toHaveLength(1);
 });
});
