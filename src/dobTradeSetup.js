import {detectDoubleOrderBlocks} from './chartTechnik/index.ts';
import {dobPoiContext,nearestHtfPoi,poiPassed,poiMaxDistanceAtr,dobPoiZoneAgeSeconds} from './dobHtfObPoi.js';
import {dobZoneAgeBlocked,dobEntryRule,dobCounterDobBlocked,dobCounterDobTpR,dobCounterCandlesBlocked,dobCounterPaBlocked,dobCounterImpulseBlocked,dobCounterFvgBlocked,dobPartialPlan,DOB_DEFAULT_TP_R,dobMonthBlocked} from './dobGuardrails.js';
import {dobTradeFeatures,dobPoiFeatures,dobCounterFeatures,DOB_OPPOSING_M1_FVG_KEY} from './dobTradeFeatures.js';
import {dobOpposingM1Fvg} from './dobOpposingM1Fvg.js';
import {evaluateDoubleOrderBlockOutcome} from './chartTechnik/index.ts';
import {dobPoiTypeOf} from './dobPoiType.js';
import {lqSweepPoi} from './dobLqSweepPoi.js';

// v2 = POI (aktive H1/H4-OB-Zone ≤ k H1-ATR von OB1, k je Instrument, vor OB1 retestet; dobHtfObPoi.js)
// + DOB + TP 2R. Den Retest verlangt Philip fachlich (Q17), auch wenn er die Winrate nicht hebt; poiOptions.requireRetest=false
// rechnet nur den historischen v1-Lauf nach. Einziger Guardrail bleibt das Entry-Verbot 22:00–02:00 im Indikator; LQ-Sweep-POI kommt später.
export const DOB_TRADE_SETUP_VERSION='dob-setup-v2';
// v3 = v2 + Gegen-DOB-Gate (input.counterDobGate, src/dobCounterDob.js).
export const DOB_TRADE_SETUP_V3_VERSION='dob-setup-v3';

// Phasen für Alarm-Zeitpunkt und Dedup (pairId+phase): ob2Retest = OB2 berührt, Reaktion steht aus (Alarm, Q3);
// ob2Recognized = OB2-Reaktion da, Route b wartet auf den Entry; entry = Trade läuft, danach der Ausgang.
// invalid/skipped/unknown-Routen tragen keinen Trade.
const OUTCOME_PHASE={success:'win',loss:'loss',open:'entry',ambiguous:'ambiguous',unknown:'unknown'};
function phaseOf(pair,entry){
 if(entry.status!=='ready')return {phase:'ob2Recognized',phaseSince:entry.knownAt??pair.recognizedAt};
 const phase=OUTCOME_PHASE[entry.outcome?.status]??'unknown';
 return {phase,phaseSince:phase==='entry'?entry.entryTime:entry.outcome.recognizedAt??entry.outcome.unavailableAt??entry.entryTime};
}

const zoneOf=ob=>({top:ob.top,bottom:ob.bottom});
const chartOf=(pair,time)=>({firstOrderBlockStart:pair.firstOrderBlock.startTime,secondOrderBlockStart:pair.secondOrderBlock.startTime,
 firstRetestTime:pair.firstRetest.candleTime,secondRetestTime:pair.secondRetest.candleTime,time,
 firstOrderBlock:zoneOf(pair.firstOrderBlock),firstOrderBlockKnown:pair.firstOrderBlock.recognizedAt??null,secondOrderBlock:zoneOf(pair.secondOrderBlock)});
function setupOf(pair,route,entry){
 const ready=entry.status==='ready';
 return {id:`${pair.id}:${route}`,pairId:pair.id,instrument:pair.instrument,direction:pair.direction,route,...phaseOf(pair,entry),
  recognizedAt:pair.recognizedAt,
  entryTime:ready?entry.entryTime:null,entryPrice:ready?entry.entryPrice:null,stopPrice:ready?entry.stopPrice:null,
  stopAnchor:ready?entry.stopAnchor:null,targetPrice:ready?entry.targetPrice:null,
  outcome:ready?{status:entry.outcome.status,recognizedAt:entry.outcome.recognizedAt,exitPrice:entry.outcome.exitPrice,reason:entry.outcome.reason}:null,
  chart:chartOf(pair,ready?entry.entryTime:pair.recognizedAt)};
}
const retestOf=pair=>({id:`${pair.id}:retest`,pairId:pair.id,instrument:pair.instrument,direction:pair.direction,route:null,
 phase:'ob2Retest',phaseSince:pair.recognizedAt,recognizedAt:pair.recognizedAt,entryTime:null,entryPrice:null,stopPrice:null,
 stopAnchor:null,targetPrice:null,outcome:null,chart:chartOf(pair,pair.recognizedAt)});

// Eingabe wie detectDoubleOrderBlocks (über doubleOrderBlockInput gebaut) plus htfCandles {'1h','4h'} (markHtfObCandles) oder ein
// vorberechneter poiContext (Statistik: einmal über die ganze Historie). Ausgang und 2R kommen aus evaluateDoubleOrderBlockOutcome.
// poiOptions: {requireRetest} (Standard true). trendGate (optional, v3-Experiment): Funktion setup → {trend, verdict, rejectReason}
// aus createDobM5TrendGate; wird vom Aufrufer hereingereicht, damit der Trend-Algo nicht im Watcher-Bundle landet.
// guardrails (optional, dobGuardrailsFromRow): Zonenalter und Entry-Stunde → rejected 'blockedZoneAge'/'blockedEntryHour'; den Monat
// prüft der Watcher vorab. Ein Entry außerhalb der Sperre bekommt tpRule {tpR, window} und Ziel/Ausgang zu diesem R.
// swingStopGate (optional): (setup, slAlgo, poiType) → {hits, stop} aus createDobSwingStopGate, am Setup als swingStop.
// counterDobGate (optional, v3): setup → {count, liveCount, status} aus createDobCounterDobGate; ohne guardrails nur am Setup
// vermerkt (Statistik speichert alle Status), mit guardrails entscheidet counterDobMode über Sperre bzw. TP 5R. setups = mit POI; rejected = dieselben DOB-Setups mit Grund, damit nichts still verschwindet.
// Der Indikator rechnet Ziel und Ausgang mit 2R; ein anderes R aus der Fensterregel rechnet dieselbe Ausgangslogik nach.
function withTarget(pair,setup,rule,{m1Candles,evaluatedAt}){
 const tpRule={tpR:rule.tpR,window:rule.window,...(rule.source?{source:rule.source}:{})};
 if(rule.tpR===DOB_DEFAULT_TP_R)return {tpRule};
 const outcome=evaluateDoubleOrderBlockOutcome({direction:setup.direction,entryTime:setup.entryTime,entryPrice:setup.entryPrice,stopPrice:setup.stopPrice,
  candles:m1Candles,evaluatedAt,instrument:setup.instrument,rMultiple:rule.tpR});
 return {tpRule,targetPrice:outcome.targetPrice,...phaseOf(pair,{status:'ready',entryTime:setup.entryTime,outcome}),
  outcome:{status:outcome.status,recognizedAt:outcome.recognizedAt,exitPrice:outcome.exitPrice,reason:outcome.reason}};
}

// Ausgang mit Teilprofit fürs Panel („TP1 3R … Rest SL auf Entry …“): erst TP1, danach der Rest bis zum Konfig-TP, bei be mit SL auf
// Entry ab TP1. null, solange TP1 nicht getroffen ist; der Setup-Ausgang selbst bleibt beim Konfig-TP ohne Teilprofit.
function partialOutcome(setup,{atR,be},tpR,{m1Candles,evaluatedAt}){
 const run=(rMultiple,breakevenAtR=null)=>evaluateDoubleOrderBlockOutcome({direction:setup.direction,entryTime:setup.entryTime,entryPrice:setup.entryPrice,
  stopPrice:setup.stopPrice,candles:m1Candles,evaluatedAt,instrument:setup.instrument,rMultiple,breakevenAtR});
 const tp1=run(atR);
 if(tp1.status!=='success')return null;
 const rest=run(tpR,be?atR:null);
 return {atR,tpR,tp1:{price:tp1.exitPrice,at:tp1.recognizedAt},rest:{status:rest.status,price:rest.exitPrice,at:rest.recognizedAt}};
}

// POI-Erkennung je POI-Art (src/dobPoiType.js): input → (pair, setup) → {poi, reason}; reason null = POI trägt. setup nur für LQ-Sweep v3
// (LS-Extrem gehalten bis zum Entry).
// Alles danach (Sperren, Gegen-DOB, Entry, Ziel) ist für alle POI-Arten derselbe Ablauf.
function htfObPoi(input){
 const context=input.poiContext??(input.htfCandles?dobPoiContext({htfCandles:input.htfCandles,m5Candles:input.m5Candles,instrument:input.instrument}):null);
 const sources=new Map(),maxAtr=poiMaxDistanceAtr(input.instrument);
 return pair=>{
  const key=`${pair.direction}:${pair.firstOrderBlock.startTime}`;
  if(!sources.has(key))sources.set(key,context&&nearestHtfPoi(context,{firstOrderBlock:pair.firstOrderBlock,direction:pair.direction,m5Candles:input.m5Candles},
   {requireRetest:input.poiOptions?.requireRetest??true}));
  const poi=sources.get(key);
  return {poi,reason:poiPassed(poi,maxAtr)?null:maxAtr==null?'noPoiConfig':context?'noPoi':'missingHtfCandles'};
 };
}
export const DOB_POI_DETECTORS={htf_ob:htfObPoi,lq_sweep:lqSweepPoi};

export function checkDobTradeSetup(input){
 const poiType=dobPoiTypeOf(input.poiType);
 const dob=detectDoubleOrderBlocks({...input,options:{...input.options,retests:true}});
 const poiOf=DOB_POI_DETECTORS[poiType](input);
 // liveFrom (dobLiveWindowInput): Paare aus dem Vorlauf vor dem Schluss gehören zur Vorsession.
 const live=pair=>pair.recognizedAt>=(input.liveFrom??-Infinity);
 const candidates=[
  ...(dob.retests??[]).filter(live).map(pair=>[pair,retestOf(pair)]),
  ...dob.pairs.filter(live).flatMap(pair=>Object.entries(pair.entries)
   .filter(([,entry])=>entry.status==='ready'||entry.status==='pending').map(([route,entry])=>[pair,setupOf(pair,route,entry)]))];
 const setups=[],rejected=[];
 const guardrails=input.guardrails;
 for(const [pair,setup] of candidates){
  const {poi,reason:poiReason}=poiOf(pair,setup);
  if(poiReason){rejected.push({...setup,poi,reason:poiReason});continue;}
  // Gesperrter Monat (Konfig): gerechnet, aber verworfen, damit der Watcher ⛔ meldet statt zu schweigen (Q23).
  if(guardrails&&dobMonthBlocked(guardrails,setup.entryTime??setup.phaseSince)){rejected.push({...setup,poi,reason:'blockedMonth'});continue;}
  // Zonenalter sperrt schon den Retest (kein Alarm); die Entry-Stunde erst den Entry, der Retest-Alarm ist da schon raus (Q23).
  if(guardrails&&dobZoneAgeBlocked(guardrails,dobPoiZoneAgeSeconds(poi,pair.firstOrderBlock.startTime))){
   rejected.push({...setup,poi,reason:'blockedZoneAge'});continue;
  }
  const rule=guardrails&&setup.entryTime!=null?dobEntryRule(guardrails,setup.entryTime):null;
  if(rule?.action==='block'){rejected.push({...setup,poi,reason:'blockedEntryHour'});continue;}
  const counterDob=input.counterDobGate?.({...setup,poi})??null;
  if(counterDob)setup.counterDob=counterDob;
  if(guardrails&&counterDob&&dobCounterDobBlocked(guardrails,counterDob.status)){rejected.push({...setup,poi,reason:'counterDob'});continue;}
  // Konfig-Merkmale am Entry (src/dobTradeFeatures.js), die letzten M5 vor dem Entry liegen im Live-Fenster (Vorlauf 12 M5).
  if(setup.entryTime!=null)setup.features={...dobTradeFeatures({m5Candles:input.m5Candles,entryTime:setup.entryTime,direction:setup.direction}),...dobPoiFeatures(poi)};
  if(guardrails&&setup.features&&dobCounterCandlesBlocked(guardrails,setup.features)){rejected.push({...setup,poi,reason:'counterCandles'});continue;}
  if(guardrails&&setup.features&&dobCounterPaBlocked(guardrails,setup.features)){rejected.push({...setup,poi,reason:'counterPa'});continue;}
  // Gegenimpuls (input.counterImpulseGate, src/dobCounterImpulse.js): Merkmal wie im Lauf, Sperre nach guardrails.counterImpulse.
  if(input.counterImpulseGate&&setup.features)setup.features={...setup.features,...dobCounterFeatures({counterImpulse:input.counterImpulseGate({...setup,ob2Start:pair.secondOrderBlock.startTime})})};
  if(guardrails&&setup.features&&dobCounterImpulseBlocked(guardrails,setup.features)){rejected.push({...setup,poi,reason:'counterImpulse'});continue;}
  // Gegen-FVG M1 der OB2-Reaktion (src/dobOpposingM1Fvg.js), Größe in H1-ATR über input.h1AtrBefore (Lauf: LQ-Algo, Watcher: M5).
  if(setup.features)setup.features={...setup.features,[DOB_OPPOSING_M1_FVG_KEY]:dobOpposingM1Fvg({...setup,fvg:pair.secondOpposingFvg,h1Atr:input.h1AtrBefore?.(setup.entryTime)})};
  if(guardrails&&setup.features&&dobCounterFvgBlocked(guardrails,setup.features)){rejected.push({...setup,poi,reason:'counterFvg'});continue;}
  const deadTpR=guardrails&&counterDob?dobCounterDobTpR(guardrails,counterDob.status):null;
  if(rule)Object.assign(setup,withTarget(pair,setup,deadTpR?{tpR:deadTpR,window:null,source:'deadCounterDob'}:rule,input));
  // Teilprofit nur für den Alarmtext (TP1/TP2); Ziel und Ausgang des Setups bleiben beim Konfig-TP.
  const partial=setup.tpRule&&dobPartialPlan(guardrails,setup.tpRule.tpR);
  if(partial)setup.tpRule={...setup.tpRule,partial};
  if(partial&&setup.entryTime!=null)setup.partialOutcome=partialOutcome(setup,partial,setup.tpRule.tpR,input);
  // SL-Algo (input.swingStopGate, src/dobSwingStop.js): Methode und POI-Familien aus guardrails.slAlgo, im Lauf ohne Konfig input.slAlgo.
  if(input.swingStopGate&&setup.entryTime!=null){const swingStop=input.swingStopGate(setup,guardrails?.slAlgo??input.slAlgo,poiType);if(swingStop)setup.swingStop=swingStop;}
  // Anti-Gate erst nach des POI: Trend nur für die wenigen Kandidaten, Grund bleibt im rejected sichtbar.
  const m5Trend=input.trendGate?.({...setup,poi});
  if(m5Trend?.rejectReason)rejected.push({...setup,poi,m5Trend,reason:m5Trend.rejectReason});
  else setups.push({...setup,poi,...(m5Trend?{m5Trend}:{})});
 }
 // pairs: DOB-Paar je pairId (das fertige Paar überschreibt den Retest-Kandidaten), damit der Watcher es beim ersten Alarm anpinnen kann.
 return {version:input.counterDobGate?DOB_TRADE_SETUP_V3_VERSION:DOB_TRADE_SETUP_VERSION,poiType,dobVersion:dob.version,status:dob.status,evaluatedAt:input.evaluatedAt,setups,rejected,stats:dob.stats,
  pairs:new Map(candidates.map(([pair])=>[pair.id,pair]))};
}
