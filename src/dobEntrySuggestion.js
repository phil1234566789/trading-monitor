import {berlinDateStrFor,berlinDayRangeUtcMs,formatBerlinTime,formatDatedTime} from './berlinTime.js';
import {fmtPrice,pricePrecisionForInstrument} from './format.js';

export const isM5ObEvidence=item=>item.kind==='ob'&&item.timeframe==='5M'&&Number.isFinite(item.sourceTime);

// Ohne Entry-Zeit im Formular verankert die jüngste M5-OB-Evidence den Tag; beide Retests liegen laut Indikator am selben Berliner Tag.
export function dobAnchorTime(trade) {
  if(Number.isFinite(trade?.entryTime))return trade.entryTime;
  const times=(trade?.confirmations??[]).filter(isM5ObEvidence).map(item=>item.sourceTime);
  return times.length?Math.max(...times):null;
}

// Zeitpunkt, dessen Session die älteren OB1 bestimmt. Der Anker einer OB-Evidence ist der Beginn ihrer M5-Kerze; bei der ersten Kerze der Session
// liegt er noch in der Pause, darum zählt ihr Schluss.
export const dobSessionTime=trade=>Number.isFinite(trade?.entryTime)?trade.entryTime:dobAnchorTime(trade)+300;

// Auswertung bis Ende des Berliner Tags (oder jetzt): später bekannte Entries anderer Tage spielen keine Rolle.
export function dobEvaluationTime(anchorTime,nowSec) {
  return Math.min(nowSec,berlinDayRangeUtcMs(berlinDateStrFor(anchorTime)).endUtcMs/1000);
}

function statsReason(stats) {
  const second=stats.reactions.second;
  return `Indikator: ${stats.orderBlocks} M5-OBs · OB-Reaktionen true ${second.true} / false ${second.false} / unknown ${second.unknown}`+
    ` · Paare ohne Entry ${stats.pairsWithoutEntry} · OB1-Hold verworfen ${stats.firstHoldRejected} (unknown ${stats.firstHoldUnknown})`+
    ` · Preislücke ${stats.priceGapRejected} · verschiedene Retest-Tage ${stats.differentRetestDays}.`;
}

// Liefert je fertiger Route (a/b) einen Vorschlag; Vorauswahl nur bei eindeutig bester Übereinstimmung mit der M5-OB-Evidence.
// Positions-Evidence zählt vor Range-Evidence: die M5-OBs eines Re-Entrys hängen an seiner Position (Q10).
export function dobEntrySuggestions(result,{direction,anchorTime,evidence=[],instrument}) {
  const day=berlinDateStrFor(anchorTime),dirLabel=direction==='short'?'Short':'Long';
  if(result.status!=='ready')return {choices:[],preselectedKey:null,reason:'DOB-Indikator: M5-/M1-Daten unvollständig.'};
  const timesAt=level=>new Set(evidence.filter(item=>isM5ObEvidence(item)&&item.level===level).map(item=>item.sourceTime));
  const positionTimes=timesAt('position'),rangeTimes=timesAt('range');
  const pairs=result.pairs.filter(pair=>pair.direction===direction&&berlinDateStrFor(pair.recognizedAt)===day);
  const price=value=>fmtPrice(value,pricePrecisionForInstrument(instrument));
  // OB1 kann aus einer früheren Session stammen, dann gehört das Datum dazu.
  const ob1=({startTime})=>berlinDateStrFor(startTime)===day?formatBerlinTime(startTime):formatDatedTime(startTime);
  const obs=pair=>`OB1 ${ob1(pair.firstOrderBlock)} / OB2 ${formatBerlinTime(pair.secondOrderBlock.startTime)}`;
  const choices=pairs.flatMap(pair=>{
    const count=times=>[pair.firstOrderBlock,pair.secondOrderBlock].filter(ob=>times.has(ob.startTime)).length;
    const positionMatches=count(positionTimes),rangeMatches=count(rangeTimes);
    return Object.values(pair.entries).filter(entry=>entry.status==='ready').map(entry=>({
      key:`${pair.id}:${entry.variant}`,pair,variant:entry.variant,positionMatches,rangeMatches,
      entryPrice:entry.entryPrice,entryTime:entry.entryTime,stopLoss:entry.stopPrice,
      label:`Route ${entry.variant} · ${obs(pair)} · Entry ${price(entry.entryPrice)} @ ${formatDatedTime(entry.entryTime)} · SL ${price(entry.stopPrice)}`+
        (positionMatches?` · ★ Positions-Evidence ${positionMatches}/2`:'')+(rangeMatches?` · ★ Range-Evidence ${rangeMatches}/2`:''),
    }));
  }).sort((a,b)=>b.positionMatches-a.positionMatches||b.rangeMatches-a.rangeMatches||a.entryTime-b.entryTime);
  if(!choices.length){
    const routes=pairs.flatMap(pair=>Object.values(pair.entries).map(entry=>`${obs(pair)} Route ${entry.variant}: ${entry.status}${entry.reason?` (${entry.reason})`:''}`));
    return {choices,preselectedKey:null,reason:routes.length?`Kein fertiger DOB-Entry ${dirLabel} am ${day}. ${routes.join(' · ')}.`:
      `Kein DOB-Paar ${dirLabel} am ${day} (Entries nur 02:00–22:00 Berlin). ${statsReason(result.stats)}`};
  }
  const [best]=choices,matched=best.positionMatches+best.rangeMatches>0;
  const unique=matched&&choices.filter(choice=>choice.positionMatches===best.positionMatches&&choice.rangeMatches===best.rangeMatches).length===1;
  return {choices,preselectedKey:unique?choices[0].key:null,
    reason:unique?'':matched?'Mehrere Vorschläge passen gleich gut zur M5-OB-Evidence. Bitte wählen.':'Kein Vorschlag passt zur M5-OB-Evidence der Dealing Range. Bitte wählen.'};
}
