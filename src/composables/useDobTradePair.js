import {shallowRef,watch} from 'vue';
import {loadDoubleOrderBlockCandles,runDoubleOrderBlockWorker} from '../doubleOrderBlockData.js';
import {dobGuardrailsQuery,dobGuardrailsFromRow} from '../dobGuardrails.js';
import {supabase} from '../supabaseClient.js';
import {dobPairIdOf} from '../dobSetupChecklist.js';

// DOB Setup Checklist: zur Lauf-Zeile (useDobChartRoute) das Paar aus detectDoubleOrderBlocks am Entry (OB-Grenzen, Retests,
// Bestätigungskerze; die Zeile speichert nur die OB-Startzeiten) und die Konfig ihrer POI-Art mit blocked_stats wie im Alarm.
export function useDobTradePair(row){
 const pair=shallowRef(null),config=shallowRef(null),blockStats=shallowRef(null),status=shallowRef('idle');
 let ticket=0,worker=null;
 watch(row,async r=>{
  const current=++ticket;worker?.terminate();worker=null;
  pair.value=null;config.value=null;blockStats.value=null;
  if(!r){status.value='idle';return;}
  status.value='loading';
  const run=await supabase.from('dob_trade_setup_runs').select('poi_type').eq('id',r.run_id).maybeSingle();
  if(current!==ticket)return;
  if(run.data){const g=await dobGuardrailsQuery(supabase,r.instrument,run.data.poi_type);
   if(current!==ticket)return;
   if(!g.error&&g.data){config.value=dobGuardrailsFromRow(g.data);blockStats.value=g.data.blocked_stats??null;}}
  try{
   const evaluatedAt=r.entry_time+60,{m5,m1}=await loadDoubleOrderBlockCandles(r.instrument,evaluatedAt);
   if(current!==ticket)return;
   worker=runDoubleOrderBlockWorker({m5,m1,symbol:r.instrument,evaluatedAt},{
    onResult:result=>{if(current!==ticket)return;worker=null;pair.value=result.pairs?.find(p=>p.id===dobPairIdOf(r))??null;status.value=pair.value?'ready':'missing';},
    onError:()=>{if(current===ticket){worker=null;status.value='error';}}});
  }catch{if(current===ticket)status.value='error';}
 },{immediate:true});
 return {pair,config,blockStats,status};
}
