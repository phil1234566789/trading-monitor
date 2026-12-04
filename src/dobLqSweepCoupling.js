import {instrumentConfig} from './instrumentConfig.js';
import {berlinDateStrFor} from './berlinTime.js';
import {TRADE_SETUP_DETECTOR_VERSION} from './tradeSetup.js';

// Kausale LS-DOB-Kopplung v3 (Philip, Pseudochart „POI ↔ DOB Kopplung“): ein DOB gehört zum LS, dessen Reaktion ihn erzeugt hat = der
// jüngste Kandidat des LQ-Algos vor OB1 (liquiditySweepSelection.js candidates), der R1, R2 und R5 erfüllt und als TS1.1 ein LS-Reaktion-
// Urteil „passed“ hat (Philip: „DOB-Setup = TS1.1 + DOB, TS1.1 hat LS-Reaktion im Bauch“; ohne das koppelte v3 einen Long im Abwärtstrend,
// Pin 844). R4 ist danach hart, R3 nur gemessen. Ersetzt die Kanten-Geometrie zu einer LS-Reaktion-Zeile (v0–v2): die hing DOBs an LS, die 29 h oder 120 $ entfernt lagen.
// Short: dir 1; Long spiegelbildlich.
// R2 (Philip, Q41): OB1 spätestens 3 h nach der Sweep-Kerze; OB2, Retest und Entry dürfen länger dauern (die alte 2-h-Grenze auf die
// OB2-Erkennung verlor 5 von 7 XAU-Mustertrades).
export const LQ_COUPLING_MAX_OB1_SECONDS=3*3600;
// R3-Grenze (Philip, zum Einstellen): Abstand LS-Extrem → nächste OB2-Kante in H1-ATR(14), pro Instrument, fehlend = nur gemessen.
// Eine Stelle für Lauf (scripts/dobTradeSetupsFill.mjs) und Watcher.
export const DOB_LQ_R3_MAX_H1_ATR=Object.freeze({XAUUSD:1.5});

// Lage eines DOB-OB zum Umkehr-OB des LS (R4): tradeSide = Short darunter (erlaubt), against = komplett auf der LS-Seite (verboten).
function sideOf(ob,ref,dir,tick){
 if(Math.abs(ob.top-ref.top)<=tick+1e-9&&Math.abs(ob.bottom-ref.bottom)<=tick+1e-9)return 'same';
 if(dir===1?ob.bottom>ref.top:ob.top<ref.bottom)return 'against';
 if(dir===1?ob.top<ref.bottom:ob.bottom>ref.top)return 'tradeSide';
 return 'overlap';
}

function rulesFor(cand,pair,dir,holdEnd,{tick,atrBefore,h1AtrBefore,maxOb1Seconds,maxR3Atr}){
 const ob1=pair.firstOrderBlock,ob2=pair.secondOrderBlock,touch=cand.touchTime,extreme=cand.reaction.extreme?.price;
 const ob2Known=ob2.recognizedAt??pair.recognizedAt;
 // R5 Berliner Kalendertag wie der DOB selbst (Retests am selben Tag, doubleOrderBlockRetestDay.js); XAU/Forex öffnen um Mitternacht Berlin.
 const r5={passed:berlinDateStrFor(touch)===berlinDateStrFor(ob2Known),touchDay:berlinDateStrFor(touch),dobDay:berlinDateStrFor(ob2Known)};
 const r2={passed:ob1.startTime-touch<=maxOb1Seconds,minutes:Math.round((ob1.startTime-touch)/60)};
 // R1: das LS-Extrem hält, sonst ist der Short vergessen (Philip). Kein DOB-OB darüber, keine Kerze darüber bis zum Entry.
 const edge=dir===1?Math.max(ob1.top,ob2.top):Math.min(ob1.bottom,ob2.bottom),brokenAt=cand.reaction.extremeBrokenAt;
 const r1={passed:Number.isFinite(extreme)&&(dir===1?edge<=extreme+1e-9:edge>=extreme-1e-9)&&!(brokenAt!=null&&brokenAt<holdEnd),
  extreme,obEdge:edge,brokenAt};
 // R3: LS-Extrem bis zur nächsten Kante von OB2. Gefiltert wird in H1-ATR(14) der letzten vor dem Sweep geschlossenen Stunde (Philip: die
 // M5-ATR ist in Asia winzig, Mustertrade 637 kam so auf 4,79, der Loss 16.10. 19:03 auf 5,5; in H1-ATR 1,21 gegen 2,16). M5 nur zur Info.
 const distance=Number.isFinite(extreme)?Math.max(0,dir===1?extreme-ob2.top:ob2.bottom-extreme):null,atr=atrBefore(touch),atrH1=h1AtrBefore(touch);
 const ratio=a=>distance!=null&&a?Math.round(distance/a*100)/100:null,multipleH1=ratio(atrH1);
 const r3={distance:distance==null?null:Math.round(distance/tick)*tick,atr,multiple:ratio(atr),atrH1,multipleH1,
  passed:!Number.isFinite(maxR3Atr)||multipleH1==null||multipleH1<=maxR3Atr};
 const ref=cand.reaction.reactionOb,r4side=[sideOf(ob1,ref,dir,tick),sideOf(ob2,ref,dir,tick)];
 const r4={passed:!r4side.includes('against'),ob1:r4side[0],ob2:r4side[1]};
 return {r1,r2,r3,r4,r5};
}

// input.liquiditySweepSelector (createLiquiditySweepSelector, mit lsReactionVerdict) → (pair, setup) → {poi, reason}. poiOptions.maxR3Atr:
// R3 als harter Filter (Abstand LS-Extrem → OB2 in H1-ATR), sonst nur gemessen. input.tradeSetupRows
// (optional, trade_setups mit trade_setup_sweeps): gibt es zum LS eine gespeicherte TS1.1-Zeile der aktuellen Detektorversion, trägt der POI ihre ID. poiOptions.maxOb1Seconds nur für die
// Diagnose (Infinity = R2 nur messen), Standard Philips 3 h. setup.entryTime ist das Ende von R1
// („gehalten bis zum Entry“); ohne Entry (Retest-Kandidat) gilt der Stand bei Erkennung des Paars.
export function causalLqSweepPoi(input){
 const select=input.liquiditySweepSelector,tick=instrumentConfig(input.instrument).tick,memo=new Map();
 // maxR3Atr: Grenze in H1-ATR, Zahl oder je Instrument ({XAUUSD:…}); fehlt das Instrument, wird nur gemessen.
 const r3Max=input.poiOptions?.maxR3Atr,maxR3Atr=typeof r3Max==='object'&&r3Max?r3Max[input.instrument]:r3Max;
 const ctx={tick,atrBefore:t=>select.m5AtrBefore?.(t)??null,h1AtrBefore:t=>select.h1AtrBefore?.(t)??null,maxOb1Seconds:input.poiOptions?.maxOb1Seconds??LQ_COUPLING_MAX_OB1_SECONDS,maxR3Atr};
 const rowIdOf=tradeSetupRowIndex(input.tradeSetupRows);
 return (pair,setup)=>{
  const dir=pair.direction==='short'?1:-1,holdEnd=setup?.entryTime??pair.recognizedAt;
  const key=`${dir}:${pair.firstOrderBlock.startTime}:${pair.secondOrderBlock.startTime}:${holdEnd}`;
  if(!memo.has(key))memo.set(key,couple(pair,dir,holdEnd));
  return memo.get(key);
 };
 function couple(pair,dir,holdEnd){
  let failed=null; // Grund des jüngsten gescheiterten Kandidaten, für die Diagnose
  for(const cand of select.candidates({dir,before:pair.firstOrderBlock.startTime})){
   const rules=rulesFor(cand,pair,dir,holdEnd,ctx);
   // Jüngste zuerst: verfehlt dieser R2 oder R5, verfehlen ihn alle älteren auch.
   if(!rules.r2.passed||!rules.r5.passed)break;
   if(!rules.r1.passed)continue;
   if(!rules.r3.passed){failed??={reason:'r3TooFar'};continue;}
   // TS1.1-Pflicht: nur „passed“ koppelt, „unknown“ und „unmet“ nicht. Das TS1.1 muss beim Erkennen von OB2 schon bekannt sein, sonst
   // sähe der Lauf ein Setup, das es live zu diesem Zeitpunkt noch nicht gab (Lookahead).
   const verdict=select.lsReactionVerdict(cand),ob2Known=pair.secondOrderBlock.recognizedAt??pair.recognizedAt;
   const lsReaction={status:verdict.status,reason:verdict.reason};
   if(verdict.status!=='passed'){failed??={reason:'lsReactionNotPassed',lsReaction};continue;}
   if(!(verdict.sourceKnownAt<=ob2Known)){failed??={reason:'ts11NotKnownAtOb2',lsReaction};continue;}
   const ref=cand.reaction.reactionOb,witness=verdict.witness;
   // kind 'ts11' (= dob_trade_setups.poi_kind): Persistierter Wert aus der TS1.1-Zeit, bewusst nicht umbenannt; zone = Umkehr-OB des LS.
   // LS des DOB = Witness des Urteils (älteste bestandene Quelle, wie v0–v2 über lsReactionRowVerdicts), sonst der älteste LS der Kerze.
   const ls=witness??cand.primary;
   const poi={kind:'ts11',tradeSetupId:rowIdOf(dir,cand.touchTime,ls,ref.startTime),zone:{top:ref.top,bottom:ref.bottom},zoneStartTime:ref.startTime,match:'causal',
    matchedOb:null,matchedEdge:null,gapUsd:rules.r3.distance,lsSource:'causal',lsPrice:ls.price,lsPivotTime:ls.pivotTime,
    lsTouchedTime:cand.touchTime,lsTimeframe:'5M',lsSourceKind:ls.sourceKind??'liquidity',lsCount:cand.lsCount,
    lsReaction,
    reactionObStart:ref.startTime,lsLevels:cand.levels.map(l=>({price:l.price,pivotTime:l.pivotTime,sourceKind:l.sourceKind??'liquidity'})),
    coupling:rules};
   return {poi:rules.r4.passed?poi:null,reason:rules.r4.passed?null:'dobBeyondLsReactionOb',...(rules.r4.passed?{}:{rejectedPoi:poi})};
  }
  return failed?{poi:null,...failed}:{poi:null,reason:'noCausalSweep'};
 }
}

// Gespeicherte TS1.1-Zeile zum LS: aktuelle Detektorversion, gleiche Richtung, Witness = Primär-LS oder einer ihrer Sweeps (Preis, Pivot und
// Touch gleich, nicht nur dieselbe Touch-Zeit); bei mehreren die mit
// dem Umkehr-OB als eigenem OB. Sonst zeichnete der Chart die Box einer fremden Zeile. Fehlt sie, ist das nur eine Persistenzlücke.
export function tradeSetupRowIndex(rows=[]){
 const sec=iso=>Math.floor(Date.parse(iso)/1000);
 const current=rows.filter(r=>r.detector_version===TRADE_SETUP_DETECTOR_VERSION);
 return (dir,touch,ls,obStart)=>{
  const same=(price,pivot,touched)=>Number(price)===ls.price&&sec(pivot)===ls.pivotTime&&sec(touched)===touch;
  const hits=current.filter(r=>(r.direction==='short'?1:-1)===dir
   &&(same(r.ls_price,r.ls_pivot_time,r.ls_touched_time)||(r.trade_setup_sweeps??[]).some(w=>same(w.price,w.pivot_time,w.touched_time))));
  return (hits.find(r=>sec(r.ob_start_time)===obStart)??hits[0])?.id??null;
 };
}
