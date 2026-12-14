import {m5ObEngulfingEntry,orderBlockRecognitionTimes} from './chartTechnik/index.ts';
import {formatBerlinTime,formatDatedTime} from './berlinTime.js';
import {fmtPrice,pricePrecisionForInstrument} from './format.js';
import {isM5ObEvidence} from './dobEntrySuggestion.js';

// Entry finden d): je M5-OB-Evidence (Position vor Range, wie bei c) ein Vorschlag aus m5ObEngulfingEntry. Anti-Confluences
// sind Gegen-OBs und fallen raus. Vorauswahl nur, wenn auf der besten Ebene genau ein OB einen Entry liefert.
export function obEngulfingEntrySuggestions({m5,m1,evidence=[],direction,instrument}) {
  const recognition=orderBlockRecognitionTimes(m5,'5m'),price=value=>fmtPrice(value,pricePrecisionForInstrument(instrument));
  const byStart=new Map();
  for(const item of evidence.filter(item=>isM5ObEvidence(item)&&item.category!=='anti_confluence'))
    if(!byStart.has(item.sourceTime)||item.level==='position')byStart.set(item.sourceTime,item);
  if(!byStart.size)return {choices:[],preselectedKey:null,reason:'Keine M5-OB-Evidence an Position oder Dealing Range.'};
  const reasons=[];
  const choices=[...byStart.values()].flatMap(item=>{
    const name=`M5-OB ${formatDatedTime(item.sourceTime)} (${item.level==='position'?'Positions':'Range'}-Evidence)`;
    const recognizedAt=recognition.get(item.sourceTime);
    if(recognizedAt==null){reasons.push(`${name}: nicht in den geladenen M5-Kerzen`);return [];}
    const out=m5ObEngulfingEntry({orderBlock:{top:Number(item.rangeHigh),bottom:Number(item.rangeLow),recognizedAt},direction,m1Candles:m1,instrument});
    if(out.status!=='ready'){reasons.push(`${name}: ${out.reason}`);return [];}
    return [{key:`ob:${item.sourceTime}`,level:item.level,engulfingTime:out.engulfingTime,entryPrice:out.entryPrice,entryTime:out.entryTime,stopLoss:out.stopLoss,
      label:`${name} · Retest ${formatBerlinTime(out.retestTime)} · Engulfing ${formatBerlinTime(out.engulfingTime)} · Entry ${price(out.entryPrice)} @ ${formatDatedTime(out.entryTime)} · SL ${price(out.stopLoss)}`}];
  }).sort((a,b)=>(a.level==='position'?0:1)-(b.level==='position'?0:1)||a.entryTime-b.entryTime);
  const failed=reasons.length?` ${reasons.join(' · ')}.`:'';
  if(!choices.length)return {choices,preselectedKey:null,reason:`Kein Engulfing-Entry.${failed}`};
  const unique=choices.filter(choice=>choice.level===choices[0].level).length===1;
  return {choices,preselectedKey:unique?choices[0].key:null,reason:unique?'':`Mehrere M5-OBs liefern einen Entry. Bitte wählen.${failed}`};
}
