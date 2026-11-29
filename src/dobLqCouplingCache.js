// Live-Cache der kausalen LS-DOB-Kopplung v3 (src/dobLqSweepCoupling.js) für den dob-watcher: je (Richtung, OB1-Start) die Kandidaten des
// LQ-Algos mit TS1.1-Urteil und ATR am Touch, gespeichert in dob_ls_selections. Den LQ-Algo (15000 M5 + Struktur, größter CPU-Posten)
// baut der Watcher nur für fehlende oder fällige Listen, höchstens einmal je Tick (Edge-CPU ~2 s je Worker). Deno-tauglich: relative Importe.
import {LQ_COUPLING_MAX_OB1_SECONDS,DOB_LQ_R3_MAX_H1_ATR} from './dobLqSweepCoupling.js';
import {sweepExtremeBrokenAt} from './liquiditySweepReaction.js';

// poiOptions des Watchers für LQ-Sweep v3, gleich dem Lauf v3d (scripts/dobTradeSetupsFill.mjs).
export const DOB_LQ_V3_POI_OPTIONS=Object.freeze({selection:'causal',coupling:'causal',maxR3Atr:DOB_LQ_R3_MAX_H1_ATR});
// Gespeicherte Form (result = {schema, builtAt, candidates}); geht in den Versionsschlüssel des Watchers ein, mit der R2-Grenze, ab der
// slimCouplingCandidates abschneidet.
export const DOB_LQ_COUPLING_CACHE_SCHEMA=3;
// Liste endgültig, wenn mit Daten bis 30 min nach OB1-Start gebaut: mit Kerzen bis OB1 + 10/30/120 min abgeschnitten stimmten alle
// Spec-Fälle mit dem Lauf überein (test/dobLqCouplingCache.test.js). Davor gilt sie vorläufig und wird alle 10 min neu gebaut.
export const DOB_LQ_COUPLING_FINAL_SECONDS=1800,DOB_LQ_COUPLING_REBUILD_SECONDS=600;

// Kandidaten älter als R2 (OB1 > 3 h nach der Sweep-Kerze) koppelt couple() nie: dort bricht die Schleife ab, sie zu speichern lohnt nicht.
// verdicts:false speichert die Kandidaten ohne TS1.1-Urteil (verdict null); der Watcher rechnet es danach je Kandidat in einem eigenen
// Aufruf (lsReactionCandidateVerdict), weil Bau + Urteile zusammen auf der Edge das CPU-Limit erreichten. pivotLevels und fvg braucht das Urteil.
export function slimCouplingCandidates(select,{dir,before},{verdicts=true}={}){
 const out=[];
 for(const c of select.candidates({dir,before})){
  if(before-c.touchTime>LQ_COUPLING_MAX_OB1_SECONDS)break;
  const ob=c.reaction.reactionOb,lvl=l=>({price:l.price,pivotTime:l.pivotTime,sourceKind:l.sourceKind??null});
  out.push({dir,touchTime:c.touchTime,lsCount:c.lsCount,levels:c.levels.map(lvl),primary:lvl(c.primary),pivotLevels:c.pivotLevels.map(lvl),
   reaction:{reactionOb:{startTime:ob.startTime,top:ob.top,bottom:ob.bottom,fvg:ob.fvg??null},extreme:c.reaction.extreme&&{price:c.reaction.extreme.price,time:c.reaction.extreme.time},
    extremeBrokenAt:c.reaction.extremeBrokenAt??null},
   verdict:verdicts?slimVerdict(select.lsReactionVerdict(c)):null,
   atrM5:select.m5AtrBefore(c.touchTime),atrH1:select.h1AtrBefore(c.touchTime)});
 }
 return out;
}

const slimLevel=l=>l&&({price:l.price,pivotTime:l.pivotTime,sourceKind:l.sourceKind??null});
export const slimVerdict=v=>({status:v.status,reason:v.reason??null,witness:slimLevel(v.witness)??null,sourceKnownAt:v.sourceKnownAt??null});
// Offene Urteile der gefragten Listen, je Sweep-Kerze einmal (derselbe Kandidat steht in den Listen mehrerer OB1).
export function pendingCouplingVerdicts(lists){
 const out=new Map();
 for(const list of lists)for(const c of list??[])if(!c.verdict&&!out.has(`${c.dir}:${c.touchTime}`))out.set(`${c.dir}:${c.touchTime}`,c);
 return [...out.values()];
}
// Urteil in jede Liste eintragen, die diesen Kandidaten führt; Rückgabe: ob sich die Liste geändert hat.
export const applyCouplingVerdict=(list,cand,verdict)=>{let hit=false;for(const c of list??[])if(c.dir===cand.dir&&c.touchTime===cand.touchTime&&!c.verdict){c.verdict=verdict;hit=true;}return hit;};

// Neu bauen: fehlt, oder vorläufig und (jetzt endgültig baubar oder seit dem letzten Bau 10 min vergangen).
export function couplingListDue(entry,before,evaluatedAt){
 if(!entry)return true;
 const final=before+DOB_LQ_COUPLING_FINAL_SECONDS;
 return entry.builtAt<final&&(evaluatedAt>=final||evaluatedAt-entry.builtAt>=DOB_LQ_COUPLING_REBUILD_SECONDS);
}

// Selector-Schnittstelle für causalLqSweepPoi aus gespeicherten Listen. lookup(dir, before) → Liste oder undefined (fehlt: keine Kandidaten,
// also in diesem Durchlauf kein POI; asked sammelt die Schlüssel für den Neubau). Das Bruch-Datum des Sweep-Extrems kann nach dem Speichern
// kommen: fehlt es, wird es aus den aktuellen M5 ohne ignorierte Kerzen nachgerechnet, gleiche Regel wie liquiditySweepReaction.js.
export function cachedCouplingSelector({lookup,m5Clean}){
 const asked=new Set(),atr=new Map(),brokenOf=new Map();
 const brokenAt=(dir,extreme)=>{
  const key=`${dir}:${extreme.time}:${extreme.price}`;
  if(!brokenOf.has(key))brokenOf.set(key,sweepExtremeBrokenAt(m5Clean,dir,extreme));
  return brokenOf.get(key);
 };
 function* candidates({dir,before}){
  asked.add(`${dir}:${before}`);
  for(const c of lookup(dir,before)??[]){
   const broken=c.reaction.extremeBrokenAt??(c.reaction.extreme?brokenAt(dir,c.reaction.extreme):null);
   if(broken!=null&&broken<before)continue;
   atr.set(c.touchTime,c);
   yield {...c,reaction:{...c.reaction,extremeBrokenAt:broken}};
  }
 }
 // Ohne Urteil (noch offen) koppelt der Kandidat nicht, wie ein TS1.1 „unknown“.
 return {candidates,asked,lsReactionVerdict:c=>c.verdict??{status:'unknown',reason:'verdictPending',witness:null,sourceKnownAt:null},m5AtrBefore:t=>atr.get(t)?.atrM5??null,h1AtrBefore:t=>atr.get(t)?.atrH1??null};
}
