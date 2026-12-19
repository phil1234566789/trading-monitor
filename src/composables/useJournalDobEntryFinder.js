import {computed,ref,watch} from 'vue';
import {loadDoubleOrderBlockCandles,runDoubleOrderBlockWorker} from '../doubleOrderBlockData.js';
import {dobAnchorTime,dobSessionTime,dobEntrySuggestions,dobEvaluationTime} from '../dobEntrySuggestion.js';
import {obEngulfingEntrySuggestions} from '../obEngulfingEntrySuggestion.js';

// Entry finden c) und d): Entry, Zeit und SL kommen unverändert aus detectDoubleOrderBlocks() bzw. m5ObEngulfingEntry(); beide teilen
// Anker, Kerzenvorlauf und Auswahl. Gespeichert wird erst im Formular.
export function useJournalDobEntryFinder({modal,editing,symbol,message,disarm}) {
  const choices=ref([]),cardKey=ref(null),chosen=ref(null);
  let token=0,worker=null,evaluatedAt=null;
  function clear(){token++;worker?.terminate();worker=null;choices.value=[];cardKey.value=null;chosen.value=null;}
  // Der gewählte Vorschlag erscheint im Chart wie ein gehoverter DOB-Pin, auch bei ausgeschalteter DOB-Ebene.
  const preview=computed(()=>chosen.value?.pair?{pair:chosen.value.pair,evaluatedAt}:null);
  function apply(choice){
    const prefill={entryPrice:choice.entryPrice,entryTime:choice.entryTime,stopLoss:choice.stopLoss};
    if(!modal.value?.applyExecutionPrefill(prefill,cardKey.value)){message.value='Ausführung ist nicht mehr bearbeitbar.';return false;}
    chosen.value=choice;
    return true;
  }
  function show(out,source){
    choices.value=out.choices;
    const pre=out.choices.find(choice=>choice.key===out.preselectedKey);
    message.value=pre&&apply(pre)?`Vorausgewählt (${source}): ${pre.label}`:out.reason;
  }
  async function request({cardKey:key,variant='dob'}){
    const trade=modal.value?.resolveExecutionTarget(key);
    if(!trade||trade.dealingRangeId!==editing.value?.dealingRangeId||trade.instrument!==symbol.value)return;
    disarm();clear();
    const anchor=dobAnchorTime(trade);
    if(anchor==null){message.value='Zuerst Entry-Zeit angeben oder eine M5-OB-Evidence an der Dealing Range hinterlegen.';return;}
    const request=++token;cardKey.value=key;
    evaluatedAt=dobEvaluationTime(anchor,Math.floor(Date.now()/1000));
    const name=variant==='engulfing'?'Engulfing-Suche':'DOB-Indikator';
    message.value=`${name} rechnet …`;
    try{
      const {m5,m1,olderM5}=await loadDoubleOrderBlockCandles(trade.instrument,evaluatedAt);
      if(request!==token)return;
      if(!m5.length){message.value=`${name}: M5-Daten fehlen.`;return;}
      if(variant==='engulfing'){
        show(obEngulfingEntrySuggestions({m5,m1,evidence:trade.confirmations,direction:trade.direction,instrument:trade.instrument}),'Evidence-OB');
        return;
      }
      worker=runDoubleOrderBlockWorker({m5,m1,olderM5,symbol:trade.instrument,evaluatedAt,sessionAt:Math.min(dobSessionTime(trade),evaluatedAt)},{
        onResult:result=>{
          if(request!==token)return;
          worker=null;
          show(dobEntrySuggestions(result,{direction:trade.direction,anchorTime:anchor,evidence:trade.confirmations,instrument:trade.instrument}),'passt zur M5-OB-Evidence');
        },
        onError:error=>{if(request===token){worker=null;message.value=`DOB-Indikator: ${error??'Auswertung fehlgeschlagen.'}`;}}});
    }catch(error){if(request===token)message.value=`${name}: ${error.message||'Daten konnten nicht geladen werden.'}`;}
  }
  function choose(key){
    const choice=choices.value.find(item=>item.key===key);
    if(choice&&apply(choice))message.value=`Übernommen: ${choice.label}`;
  }
  watch([symbol,()=>editing.value?.dealingRangeId],clear,{flush:'sync'});
  // d) markiert seine M1-Engulfing wie a/b ihre Bestätigungskerze in der Positionsfarbe.
  const confirmationTimes=computed(()=>chosen.value?.engulfingTime!=null?[chosen.value.engulfingTime]:[]);
  return {choices,cardKey,chosenKey:computed(()=>chosen.value?.key??null),preview,confirmationTimes,request,choose,clear};
}
