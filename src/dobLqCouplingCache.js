// Live-Cache der kausalen LS-DOB-Kopplung v3 (src/dobLqSweepCoupling.js) für den dob-watcher: je (Richtung, OB1-Start) die Kandidaten des
// LQ-Algos mit TS1.1-Urteil und ATR am Touch, einmal gerechnet und in dob_ls_selections gespeichert. Den LQ-Algo (15000 M5 + Struktur,
// größter CPU-Posten) baut der Watcher nur für fehlende Schlüssel (Edge-CPU ~2 s je Worker). Deno-tauglich: relative Importe mit Endung.
import {LQ_COUPLING_MAX_OB1_SECONDS,DOB_LQ_R3_MAX_H1_ATR} from './dobLqSweepCoupling.js';

// Kopplung des dob-watchers je Instrument: 'v3' = kausale Kopplung wie Lauf v3d, 'v2' = Geometrie + kausaler LS (Rückfall, falls ein
// Instrument das Edge-CPU-Limit reißt). Umschalten = Code-Push.
export const DOB_LQ_LIVE_COUPLING=Object.freeze({XAUUSD:'v3',GBPUSD:'v3',EURUSD:'v3'});
// poiOptions des Watchers für LQ-Sweep v3, gleich dem Lauf v3d (scripts/dobTradeSetupsFill.mjs).
export const DOB_LQ_V3_POI_OPTIONS=Object.freeze({selection:'causal',coupling:'causal',maxR3Atr:DOB_LQ_R3_MAX_H1_ATR});

// Kandidaten älter als R2 (OB1 > 3 h nach der Sweep-Kerze) koppelt couple() nie: dort bricht die Schleife ab, sie zu speichern lohnt nicht.
export function slimCouplingCandidates(select,{dir,before}){
 const out=[];
 for(const c of select.candidates({dir,before})){
  if(before-c.touchTime>LQ_COUPLING_MAX_OB1_SECONDS)break;
  const v=select.lsReactionVerdict(c),ob=c.reaction.reactionOb,lvl=l=>({price:l.price,pivotTime:l.pivotTime,sourceKind:l.sourceKind??null});
  out.push({dir,touchTime:c.touchTime,lsCount:c.lsCount,levels:c.levels.map(lvl),primary:lvl(c.primary),
   reaction:{reactionOb:{startTime:ob.startTime,top:ob.top,bottom:ob.bottom},extreme:c.reaction.extreme&&{price:c.reaction.extreme.price,time:c.reaction.extreme.time},
    extremeBrokenAt:c.reaction.extremeBrokenAt??null},
   verdict:{status:v.status,reason:v.reason??null,witness:v.witness?lvl(v.witness):null,sourceKnownAt:v.sourceKnownAt??null},
   atrM5:select.m5AtrBefore(c.touchTime),atrH1:select.h1AtrBefore(c.touchTime)});
 }
 return out;
}

// Selector-Schnittstelle für causalLqSweepPoi aus gespeicherten Listen. lookup(dir, before) → Liste oder undefined (fehlt → missing, keine
// Kandidaten, also in diesem Durchlauf kein POI; der Watcher baut den LQ-Algo und rechnet neu). Das Bruch-Datum des Sweep-Extrems kann
// nach dem Speichern kommen: fehlt es, wird es aus den aktuellen M5 ohne ignorierte Kerzen nachgerechnet wie liquiditySweepReaction.js.
export function cachedCouplingSelector({lookup,m5Clean}){
 const missing=new Set(),atr=new Map(),brokenOf=new Map();
 const brokenAt=(dir,extreme)=>{
  const key=`${dir}:${extreme.time}:${extreme.price}`;
  if(!brokenOf.has(key))brokenOf.set(key,m5Clean.find(c=>c.time>extreme.time&&(dir===1?c.high>extreme.price:c.low<extreme.price))?.time??null);
  return brokenOf.get(key);
 };
 function* candidates({dir,before}){
  const list=lookup(dir,before);
  if(list===undefined){missing.add(`${dir}:${before}`);return;}
  for(const c of list??[]){
   const broken=c.reaction.extremeBrokenAt??(c.reaction.extreme?brokenAt(dir,c.reaction.extreme):null);
   if(broken!=null&&broken<before)continue;
   atr.set(c.touchTime,c);
   yield {...c,reaction:{...c.reaction,extremeBrokenAt:broken}};
  }
 }
 return {candidates,missing,lsReactionVerdict:c=>c.verdict,m5AtrBefore:t=>atr.get(t)?.atrM5??null,h1AtrBefore:t=>atr.get(t)?.atrH1??null};
}
