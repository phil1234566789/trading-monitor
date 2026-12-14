import {dobRowGuardrailReason,dobRowConfigTpR,dobPartialPlan} from './dobGuardrails.js';
import {dobRunPoiType,dobSlAlgoActive,dobHasSwingStopVariant} from './dobRowStop.js';
import {dobTargetOutcome} from './dobTargetOutcome.js';
import {dobFeaturesOf,DOB_POSITION_END_KEY,DOB_BREAKEVEN_AT_R_LEVELS,dobPositionEndVariant} from './dobTradeFeatures.js';
import {dobStepTimes,DOB_MAX_R_STEPS} from './dobMaxR.js';

// Eine Position gleichzeitig: solange eine Position desselben Instruments und derselben POI-Familie läuft (weder TP noch SL erreicht),
// zählt kein neuer Entry und kommt kein neues Signal, egal in welcher Richtung. Kausal: am neuen Entry ist ihr Ausgang noch unbekannt.
// Ein gesperrter Entry (hier oder von der Konfig) öffnet selbst keine Position. Statistik und dob-watcher rufen beide diese Funktion.
export const DOB_OPEN_POSITION_REASON='openPosition';
// entries: [{entryTime, endTime (null = läuft noch), key (Instrument + Familie), direction, blocked (schon anders gesperrt)}].
// sameDirection nur für die Messung der Variante „nur gleiche Richtung sperrt“.
export function dobOpenPositionBlocked(entries,{sameDirection=false}={}){
 const blocked=new Set(),ends=new Map();
 for(const e of [...entries].sort((a,b)=>a.entryTime-b.entryTime)){
  if(e.blocked)continue;
  const key=sameDirection?`${e.key}:${e.direction}`:e.key;
  if(e.entryTime<(ends.get(key)??-Infinity))blocked.add(e);else ends.set(key,e.endTime??Infinity);
 }
 return blocked;
}
// Ende der Position eines Lauf-Trades nach der Konfig, denn gehalten wird die Position bis zu deren TP (den nennt auch der Alarm):
// Ziel erreicht → dessen Zeit, sonst der Stopp (SL, nach Teilprofit mit BE der Entry). null = läuft noch.
// Ausgang „unknown“ (Kerzenlücke) ist keine laufende Position: ihr Ende ist nicht messbar, sie sperrt deshalb nichts.
// ponytail: Zeilen ohne pos_end (Lauf vor dieser Regel befüllt) kennen nur den 2R-Ausgang (exit_time); bei höherem TP ist das eine
// Untergrenze, die Sperre greift dort zu selten, bis der Lauf neu befüllt ist.
export function dobRowPositionEnd(config,row){
 if(row.outcome==='unknown')return row.entry_time;
 const tp=dobRowConfigTpR(config,row),swing=dobSlAlgoActive(config,row)&&dobHasSwingStopVariant(row),plan=swing?null:dobPartialPlan(config,tp);
 const restBe=plan?.be&&dobTargetOutcome(row,plan.atR)==='success';
 const v=dobFeaturesOf(row)[DOB_POSITION_END_KEY]?.[swing?'swing':dobPositionEndVariant(restBe?plan.atR:null)];
 return v?v.times[DOB_MAX_R_STEPS.findIndex(s=>s>=tp)]??v.stop??null:row.exit_time??null;
}
// Fill: pos_end eines Trades {direction, entryTime, entryPrice, stopPrice, swingStopPrice?}; die Stufen der (c)-Variante in R des DOB-Risikos.
export function dobPositionEnds({swingStopPrice=null,...t},options){
 return {dob:dobStepTimes(t,options),
  ...Object.fromEntries(DOB_BREAKEVEN_AT_R_LEVELS.map(atR=>[dobPositionEndVariant(atR),dobStepTimes(t,{...options,breakevenAtR:atR})])),
  ...(swingStopPrice==null?{}:{swing:dobStepTimes({...t,stopPrice:swingStopPrice},{...options,rScale:Math.abs(t.entryPrice-t.stopPrice)/Math.abs(t.entryPrice-swingStopPrice)})})};
}
// Ende der Position eines Entry-Alarms (dobAlarmEvents: position) auf M1, gleiche Regel wie dobRowPositionEnd: Konfig-TP, sonst der Stopp.
// ponytail: liegt der Entry vor dem M1-Fenster des Watchers (~2 Tage), gilt die Position als beendet; ein gespeicherter Positionsstand
// erst, wenn so lange gehaltene Positionen vorkommen.
export function dobAlarmPositionEnd(p,{candles,dataEnd,instrument}){
 if(!candles.length||p.entryTime<candles[0].time)return p.entryTime;
 const swing=p.swingStopPrice!=null;
 const v=dobStepTimes(swing?{...p,stopPrice:p.swingStopPrice}:p,{candles,dataEnd,instrument,
  ...(swing?{rScale:Math.abs(p.entryPrice-p.stopPrice)/Math.abs(p.entryPrice-p.swingStopPrice)}:{breakevenAtR:p.breakevenAtR??null})});
 return v.times[DOB_MAX_R_STEPS.findIndex(s=>s>=p.tpR)]??v.stop??null;
}
// dob-watcher: last = Position des letzten gesendeten Entry-Alarms derselben POI-Familie ({id, ...position}) oder null.
// blocks(position) fragt nur; opened(position) erst, wenn der Alarm wirklich ins Protokoll ging (ein gesperrter öffnet keine Position).
export function createDobAlarmPositionGate(last,options){
 const entry=p=>({id:p.id,entryTime:p.entryTime,endTime:dobAlarmPositionEnd(p,options),key:''});
 let open=last?entry(last):null;
 return {blocks(position){const e=entry(position);return open!=null&&open.id!==e.id&&dobOpenPositionBlocked([open,e]).has(e);},
  opened(position){open=entry(position);}};
}
// Sperrgrund je Lauf-Zeile inklusive „Position läuft noch“: Map Zeile → Grund oder null. Listen (Statistik, Chart) nehmen diese
// Funktion statt dobRowGuardrailReason, das eine Zeile ohne ihre Vorgänger nicht beurteilen kann.
export function dobRowsGuardrailReasons(config,rows,options={}){
 const reasons=new Map(rows.map(r=>[r,dobRowGuardrailReason(config,r)]));
 const entries=rows.map(row=>({row,entryTime:row.entry_time,endTime:(options.endOf??dobRowPositionEnd)(config,row),direction:row.direction,
  key:`${row.instrument}:${dobRunPoiType(row.run_id??'')}`,blocked:reasons.get(row)!=null}));
 for(const e of dobOpenPositionBlocked(entries,options))reasons.set(e.row,DOB_OPEN_POSITION_REASON);
 return reasons;
}
export const dobAllowedRows=(config,rows)=>{const reasons=dobRowsGuardrailReasons(config,rows);return rows.filter(r=>!reasons.get(r));};
