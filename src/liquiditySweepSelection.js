// LQ-Algo: Welcher Sweep vor einem Zeitpunkt hat die Bewegung ausgelöst? (Philip, Pseudochart „LS-Zuordnung kausal“.) Kandidaten sind alle
// Gegenseiten-LS (M5-Fraktal P5 und OB-Kante), die vor `before` berührt wurden, jüngste Sweep-Kerze zuerst. Eine Sweep-Kerze zählt, wenn
// mindestens ein LS an ihr gültig ist (assessLiquiditySourceValidity) und die LS-Reaktion IN ist, mit gehaltenem Extrem bis `before`.
// Alle gültigen LS dieser Kerze kommen mit (lsCount). Kein Zeitlimit: späte Reaktionen nach NY-Schluss sind normal (Philip).
import {detectLiquidityLevels,detectOrderBlockLiquidityLevels} from './chartTechnik/index.ts';
import {detectSetupObs} from './tradeSetup.js';
import {evaluateLiquiditySweepReaction,LS_REACTION_EXTREME_PERIOD} from './liquiditySweepReaction.js';
import {assessLiquiditySourceValidity} from './liquiditySourceOwnership.js';
import {createM5StructureContextResolver} from './m5StructureContext.js';
import {createCloseReactionCache} from './m5CloseReactionHistory.js';
import {buildHistoricalDailyAnchors} from './tradeSetup2Anchors.js';
import {markIgnoredCandles} from './chartTechnik/index.ts';
import {berlinOffsetMinutes} from './berlinTime.js';
import {obMinimum} from './instrumentConfig.js';
import {TRADE_SETUP_M5_FRACTAL_PERIOD} from './priceChartConstants.js';
import {wilderAtrValues,closedHourAtrResolver} from './chartTechnik/index.ts';
import {lsReactionRowVerdicts,lsReactionM5Start} from './lsReactionRows.js';
import {tradeSetupToRow,tradeSetupFromRow} from './tradeSetupRow.js';
import {lsReactionSourceTimes} from './lsReactionContext.js';

const bar=t=>Math.floor(t/300)*300;
// Schlüssel der im dob-watcher gespeicherten Auswahl (dob_ls_selections): bei jeder fachlichen Änderung am LQ-Algo, der LS-Reaktion oder
// dem Strukturkontext hochzählen, sonst liest der Watcher alte Ergebnisse.
export const LIQUIDITY_SWEEP_SELECTION_VERSION='lq-causal-held-v2';

// m5Candles roh (inkl. Sessions, die markIgnoredCandles ausblendet), H1/D1 für den D1-Anker des Strukturkontexts.
// JSDoc, weil Deno die Defaults (= []) sonst als never[] liest.
/** @param {{instrument:string,m5Candles?:any[],h1Candles?:any[],d1Candles?:any[],sessionConfigs?:any[],settings?:object}} input */
export function createLiquiditySweepSelector({instrument,m5Candles=[],h1Candles=[],d1Candles=[],sessionConfigs=[],settings={}}){
 const configs=sessionConfigs.map(s=>({...s,instrument}));
 const marked=markIgnoredCandles(m5Candles,configs,s=>berlinOffsetMinutes(s*1000)),clean=marked.filter(c=>!c.ignored);
 const obs=detectSetupObs(marked,obMinimum(instrument,'5m')),pivots=detectLiquidityLevels(clean,LS_REACTION_EXTREME_PERIOD);
 const fractals=detectLiquidityLevels(clean,TRADE_SETUP_M5_FRACTAL_PERIOD),end=(clean.at(-1)?.time??0)+300;
 const anchors=buildHistoricalDailyAnchors(d1Candles,h1Candles),resolvers=new Map(),closeReactionCache=createCloseReactionCache();
 // Je Richtung die Sweep-Kerzen absteigend, jede mit ihren LS.
 const groups=Object.fromEntries([1,-1].map(dir=>{
  const levels=[...(dir===1?fractals.highs:fractals.lows),...detectOrderBlockLiquidityLevels(obs,marked,dir,end)]
   .filter(l=>l.touched&&Number.isFinite(l.touchedTime));
  const byBar=Map.groupBy(levels,l=>bar(l.touchedTime));
  return [dir,[...byBar].sort((a,b)=>b[0]-a[0]).map(([touch,list])=>({touch,levels:list}))];
 }));
 // Wie lsReactionRows: M5 nur ab dem Strukturstart des D1-Ankers, der beim Pivot galt (sonst baut jeder Kontext über Jahres-M5).
 const resolverFor=pivotTime=>{
  const anchor=anchors.filter(a=>a.knownAt<=pivotTime).sort((a,b)=>b.pivotTime-a.pivotTime)[0];
  const from=anchor?anchor.structureStartTime-86400:-Infinity;
  if(!resolvers.has(from))resolvers.set(from,createM5StructureContextResolver({instrument,m5Candles:m5Candles.filter(c=>c.time>=from),
   h1Candles,d1Candles,settings,sessionConfigs:configs}));
  return resolvers.get(from);
 };
 const reactions=new Map(),validity=new Map();
 const reactionOf=(dir,group)=>{
  const key=`${dir}:${group.touch}`;
  if(!reactions.has(key))reactions.set(key,evaluateLiquiditySweepReaction({dir,ls:{price:group.levels[0].price,touchedTime:group.touch}},{obs,candles:clean,pivots}));
  return reactions.get(key);
 };
 const validityOf=(dir,level,touch)=>{
  const key=`${dir}:${level.sourceKind??'liquidity'}:${level.pivotTime}:${level.price}:${touch}`;
  if(!validity.has(key)){
   const resolveContext=resolverFor(level.pivotTime),context=resolveContext(touch+300);
   validity.set(key,context.status!=='ready'?{status:'unknown',reason:context.reason}
    :assessLiquiditySourceValidity({setup:{dir,ls:level},context,resolveContext,closeReactionCache}));
  }
  return validity.get(key);
 };
 // dir: 1 = Short (Sweep der Hochs). before: Start von OB1; Umkehr-OB und gehaltenes Extrem müssen davor liegen.
 // candidates: alle zählenden Sweep-Kerzen, jüngste zuerst (Kopplung v3 prüft der Reihe nach ihre Regeln); select: die jüngste (v2).
 function* candidates({dir,before}){
  for(const group of groups[dir]??[]){
   if(group.touch>=before)continue;
   const reaction=reactionOf(dir,group);
   if(reaction.status!=='in'||reaction.reactionOb.startTime>before)continue;
   // Gehalten bis vor OB1 (wie holdUntil in evaluateLiquiditySweepReaction, hier einmal je Sweep-Kerze gerechnet).
   if(reaction.extremeBrokenAt!=null&&reaction.extremeBrokenAt<before)continue;
   // Pivot und OB-Kante am selben Preis sind ein LS (Philip: Zähler 1 in Fall 1 und 4); der Pivot steht vorn.
   const valid=[...new Map(group.levels.filter(l=>validityOf(dir,l,group.touch).status==='passed')
    .sort((a,b)=>(a.sourceKind==='orderBlock')-(b.sourceKind==='orderBlock')).map(l=>[l.price,l])).values()];
   if(!valid.length)continue;
   const primary=valid.reduce((a,b)=>b.pivotTime<a.pivotTime?b:a);
   yield {dir,touchTime:group.touch,reaction,levels:valid,primary,lsCount:valid.length,pivotLevels:group.levels.filter(l=>(l.sourceKind??'liquidity')==='liquidity')};
  }
 }
 const select=query=>candidates(query).next().value??null;
 select.candidates=candidates;
 // M5-ATR(14) nach Schluss der letzten Kerze vor t (Kopplung v3, R3: Abstand LS-Extrem → OB2 in ATR zum Sweep-Zeitpunkt).
// Lazy: der dob-watcher (v2) fragt sie nie.
 let atr=null;
 select.m5AtrBefore=t=>{atr??=wilderAtrValues(clean,14);let lo=0,hi=clean.length;while(lo<hi){const m=(lo+hi)>>1;if(clean[m].time<t)lo=m+1;else hi=m;}return lo>0?atr[lo-1]:null;};
 // H1-ATR(14) der letzten vor t geschlossenen Stunde (R3, Philip: M5-ATR ist in Asia winzig und bläst den Abstand auf).
 let h1Atr=null;
 select.h1AtrBefore=t=>(h1Atr??=closedHourAtrResolver(clean,14))(t);
 // TS1.1-Urteil eines Kandidaten (lsReactionCandidateVerdict, unten), je Sweep-Kerze einmal.
 const verdicts=new Map();
 select.lsReactionVerdict=cand=>{
  const key=`${cand.dir}:${cand.touchTime}`;
  if(!verdicts.has(key))verdicts.set(key,lsReactionCandidateVerdict(cand,{instrument,m5Candles,h1Candles,d1Candles,sessionConfigs}));
  return verdicts.get(key);
 };
 return select;
}

// LS-Reaktion-Urteil eines Kandidaten (Philip: „DOB-Setup = TS1.1 + DOB, TS1.1 hat LS-Reaktion im Bauch“): der Kandidat als TS1.1 aus
// Richtung, LS (M5-Pivots der Sweep-Kerze, ältester vorn) und Umkehr-OB, geurteilt wie eine gespeicherte Zeile (lsReactionRowVerdicts).
// Eine trade_setups-Zeile kennt nur Pivot-LS; OB-Kanten findet die LS-Reaktion selbst über ihre Projektion (natives TS1.1 am Umkehr-OB).
// Ohne Pivot an der Sweep-Kerze dient die OB-Kante nur als Einstieg in die Zeile, das Urteil kommt aus der Projektion.
// sourceKnownAt: ab dann ist das TS1.1 bekannt (Kopplung erst danach). Ohne Selector nutzbar (dob-watcher rechnet es in einem eigenen
// Aufruf aus der gespeicherten Kandidatenliste): cand braucht dir, touchTime, levels, pivotLevels, reaction.reactionOb (mit fvg) und extreme.
const candidateRow=(cand,instrument)=>{
 const pivots=[...(cand.pivotLevels.length?cand.pivotLevels:cand.levels)].sort((a,b)=>a.pivotTime-b.pivotTime),ob=cand.reaction.reactionOb,extreme=cand.reaction.extreme?.price;
 const lvl=l=>({price:l.price,dir:cand.dir,pivotTime:l.pivotTime,touched:true,touchedTime:cand.touchTime,endTime:cand.touchTime});
 // Box bis zum Sweep-Extrem aufgeweitet wie die TS1.1-Erkennung (ob_top/ob_bottom gespeicherter Zeilen).
 const top=cand.dir===1&&Number.isFinite(extreme)?Math.max(ob.top,extreme):ob.top,bottom=cand.dir===-1&&Number.isFinite(extreme)?Math.min(ob.bottom,extreme):ob.bottom;
 const ls=lvl(pivots[0]),known=ob.startTime+600,key=`${cand.dir}:${cand.touchTime}`;
 const row=tradeSetupToRow({dir:cand.dir,fractal:ls,ls,sweeps:pivots.map(l=>({level:lvl(l),timeframe:'5M'})),obTop:top,obBottom:bottom,obFvg:ob.fvg??null,obStartTime:ob.startTime},
  {id:key,instrument,createdAt:known});
 return {row,key,known,top,bottom,ob};
};
// Ab wann das Urteil M5 braucht (D1-Anker); null = keine Historie. Der Watcher lädt damit nur so viele M5 wie nötig.
/** @param {any} cand @param {{instrument:string,h1Candles?:any[],d1Candles?:any[]}} ctx */
export const lsReactionCandidateM5Start=(cand,{instrument,h1Candles=[],d1Candles=[]})=>
 lsReactionM5Start({rows:[candidateRow(cand,instrument).row],h1Candles,d1Candles});
/** @param {any} cand @param {{instrument:string,m5Candles?:any[],h1Candles?:any[],d1Candles?:any[],sessionConfigs?:any[]}} ctx */
export function lsReactionCandidateVerdict(cand,{instrument,m5Candles=[],h1Candles=[],d1Candles=[],sessionConfigs=[]}){
 const {row,key,known,top,bottom,ob}=candidateRow(cand,instrument);
 const from=lsReactionM5Start({rows:[row],h1Candles,d1Candles})??-Infinity,evaluatedAt=known+3600;
 const v=lsReactionRowVerdicts({rows:[row],instrument,m5Candles:m5Candles.filter(c=>c.time>=from&&c.time<evaluatedAt),h1Candles,d1Candles,evaluatedAt,sessionConfigs})
  .get(key)??{status:'unknown',reason:'verdictMissing'};
 return {...v,sourceKnownAt:lsReactionSourceTimes(tradeSetupFromRow(row)).sourceKnownAt,ob:{top,bottom,startTime:ob.startTime}};
}
