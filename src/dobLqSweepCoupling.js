import {instrumentConfig} from './instrumentConfig.js';
import {berlinDateStrFor} from './berlinTime.js';

// Kausale LS-DOB-Kopplung v3 (Philip, Pseudochart „POI ↔ DOB Kopplung“): ein DOB gehört zum LS, dessen Reaktion ihn erzeugt hat = der
// jüngste Kandidat des LQ-Algos vor OB1 (liquiditySweepSelection.js candidates), der R1, R2 und R5 erfüllt und als TS1.1 ein LS-Reaktion-
// Urteil „passed“ hat (Philip: „DOB-Setup = TS1.1 + DOB, TS1.1 hat LS-Reaktion im Bauch“; ohne das koppelte v3 einen Long im Abwärtstrend,
// Pin 844). R4 ist danach hart, R3 nur gemessen. Ersetzt die Kanten-Geometrie zu einer LS-Reaktion-Zeile (v0–v2): die hing DOBs an LS, die 29 h oder 120 $ entfernt lagen.
// Short: dir 1; Long spiegelbildlich.
// R2 (Philip, Q41): OB1 spätestens 3 h nach der Sweep-Kerze; OB2, Retest und Entry dürfen länger dauern (die alte 2-h-Grenze auf die
// OB2-Erkennung verlor 5 von 7 XAU-Mustertrades).
export const LQ_COUPLING_MAX_OB1_SECONDS=3*3600;

// Lage eines DOB-OB zum Umkehr-OB des LS (R4): tradeSide = Short darunter (erlaubt), against = komplett auf der LS-Seite (verboten).
function sideOf(ob,ref,dir,tick){
 if(Math.abs(ob.top-ref.top)<=tick+1e-9&&Math.abs(ob.bottom-ref.bottom)<=tick+1e-9)return 'same';
 if(dir===1?ob.bottom>ref.top:ob.top<ref.bottom)return 'against';
 if(dir===1?ob.top<ref.bottom:ob.bottom>ref.top)return 'tradeSide';
 return 'overlap';
}

function rulesFor(cand,pair,dir,holdEnd,{tick,atrBefore,maxOb1Seconds}){
 const ob1=pair.firstOrderBlock,ob2=pair.secondOrderBlock,touch=cand.touchTime,extreme=cand.reaction.extreme?.price;
 const ob2Known=ob2.recognizedAt??pair.recognizedAt;
 // R5 Berliner Kalendertag wie der DOB selbst (Retests am selben Tag, doubleOrderBlockRetestDay.js); XAU/Forex öffnen um Mitternacht Berlin.
 const r5={passed:berlinDateStrFor(touch)===berlinDateStrFor(ob2Known),touchDay:berlinDateStrFor(touch),dobDay:berlinDateStrFor(ob2Known)};
 const r2={passed:ob1.startTime-touch<=maxOb1Seconds,minutes:Math.round((ob1.startTime-touch)/60)};
 // R1: das LS-Extrem hält, sonst ist der Short vergessen (Philip). Kein DOB-OB darüber, keine Kerze darüber bis zum Entry.
 const edge=dir===1?Math.max(ob1.top,ob2.top):Math.min(ob1.bottom,ob2.bottom),brokenAt=cand.reaction.extremeBrokenAt;
 const r1={passed:Number.isFinite(extreme)&&(dir===1?edge<=extreme+1e-9:edge>=extreme-1e-9)&&!(brokenAt!=null&&brokenAt<holdEnd),
  extreme,obEdge:edge,brokenAt};
 // R3 nur Messung: LS-Extrem bis zur nächsten Kante von OB2, in M5-ATR(14) vor der Sweep-Kerze.
 const distance=Number.isFinite(extreme)?Math.max(0,dir===1?extreme-ob2.top:ob2.bottom-extreme):null,atr=atrBefore(touch);
 const r3={distance:distance==null?null:Math.round(distance/tick)*tick,atr,multiple:distance!=null&&atr?Math.round(distance/atr*100)/100:null};
 const ref=cand.reaction.reactionOb,r4side=[sideOf(ob1,ref,dir,tick),sideOf(ob2,ref,dir,tick)];
 const r4={passed:!r4side.includes('against'),ob1:r4side[0],ob2:r4side[1]};
 return {r1,r2,r3,r4,r5};
}

// input.liquiditySweepSelector (createLiquiditySweepSelector, mit lsReactionVerdict) → (pair, setup) → {poi, reason}. input.tradeSetupRows
// (optional, trade_setups mit trade_setup_sweeps): gibt es zur Sweep-Kerze eine gespeicherte TS1.1-Zeile, trägt der POI ihre ID. poiOptions.maxOb1Seconds nur für die
// Diagnose (Infinity = R2 nur messen), Standard Philips 3 h. setup.entryTime ist das Ende von R1
// („gehalten bis zum Entry“); ohne Entry (Retest-Kandidat) gilt der Stand bei Erkennung des Paars.
export function causalLqSweepPoi(input){
 const select=input.liquiditySweepSelector,tick=instrumentConfig(input.instrument).tick,memo=new Map();
 const ctx={tick,atrBefore:t=>select.m5AtrBefore?.(t)??null,maxOb1Seconds:input.poiOptions?.maxOb1Seconds??LQ_COUPLING_MAX_OB1_SECONDS};
 const rowIdOf=tradeSetupRowIndex(input.tradeSetupRows);
 return (pair,setup)=>{
  const dir=pair.direction==='short'?1:-1,holdEnd=setup?.entryTime??pair.recognizedAt;
  const key=`${dir}:${pair.firstOrderBlock.startTime}:${pair.secondOrderBlock.startTime}:${holdEnd}`;
  if(!memo.has(key))memo.set(key,couple(pair,dir,holdEnd));
  return memo.get(key);
 };
 function couple(pair,dir,holdEnd){
  let lastVerdict=null; // Urteil des jüngsten gescheiterten Kandidaten, für die Diagnose
  for(const cand of select.candidates({dir,before:pair.firstOrderBlock.startTime})){
   const rules=rulesFor(cand,pair,dir,holdEnd,ctx);
   // Jüngste zuerst: verfehlt dieser R2 oder R5, verfehlen ihn alle älteren auch.
   if(!rules.r2.passed||!rules.r5.passed)break;
   if(!rules.r1.passed)continue;
   // TS1.1-Pflicht: nur „passed“ koppelt, „unknown“ und „unmet“ nicht; das TS1.1 muss beim Erkennen von OB2 schon bekannt sein.
   const verdict=select.lsReactionVerdict(cand),ob2Known=pair.secondOrderBlock.recognizedAt??pair.recognizedAt;
   if(verdict.status!=='passed'||!(verdict.sourceKnownAt<=ob2Known)){lastVerdict??=verdict;continue;}
   const ref=cand.reaction.reactionOb,witness=verdict.witness;
   // kind 'ts11' (= dob_trade_setups.poi_kind): Persistierter Wert aus der TS1.1-Zeit, bewusst nicht umbenannt; zone = Umkehr-OB des LS.
   // LS des DOB = LS des TS1.1 (bestandene Quelle des Urteils), sonst der älteste LS der Sweep-Kerze.
   const ls=witness??cand.primary;
   const poi={kind:'ts11',tradeSetupId:rowIdOf(dir,cand.touchTime),zone:{top:ref.top,bottom:ref.bottom},zoneStartTime:ref.startTime,match:'causal',
    matchedOb:null,matchedEdge:null,gapUsd:rules.r3.distance,lsSource:'causal',lsPrice:ls.price,lsPivotTime:ls.pivotTime,
    lsTouchedTime:cand.touchTime,lsTimeframe:'5M',lsSourceKind:ls.sourceKind??'liquidity',lsCount:cand.lsCount,
    lsReaction:{status:verdict.status,reason:verdict.reason},
    reactionObStart:ref.startTime,lsLevels:cand.levels.map(l=>({price:l.price,pivotTime:l.pivotTime,sourceKind:l.sourceKind??'liquidity'})),
    coupling:rules};
   return {poi:rules.r4.passed?poi:null,reason:rules.r4.passed?null:'dobBeyondLsReactionOb',...(rules.r4.passed?{}:{rejectedPoi:poi})};
  }
  return {poi:null,reason:lastVerdict?'lsReactionNotPassed':'noCausalSweep',...(lastVerdict?{lsReaction:{status:lastVerdict.status,reason:lastVerdict.reason}}:{})};
 }
}

// Gespeicherte TS1.1-Zeile zur Sweep-Kerze (Richtung + Touch-Zeit eines ihrer Sweeps); fehlt sie, ist das nur eine Persistenzlücke.
function tradeSetupRowIndex(rows=[]){
 const index=new Map(),sec=iso=>Math.floor(Date.parse(iso)/1000);
 for(const r of rows){const dir=r.direction==='short'?1:-1;
  for(const t of [r.ls_touched_time,...(r.trade_setup_sweeps??[]).map(s=>s.touched_time)].filter(Boolean)){const k=`${dir}:${sec(t)}`;if(!index.has(k))index.set(k,r.id);}}
 return (dir,touch)=>index.get(`${dir}:${touch}`)??null;
}
