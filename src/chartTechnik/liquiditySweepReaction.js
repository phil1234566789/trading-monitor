// LS-Reaktion (Gruppe POI): Ist die Preisreaktion an einem LQ-Level gut? Welche Level in Frage kommen, entscheidet der LQ-Algo,
// welche Range gilt, der Struktur-Algo. Gegenstück zu evaluateOrderBlockReaction() (orderBlockReaction.js).
import {liquidityTouch} from './liquidityDetection.js';

// Sweep-Extrem = erster M5-Pivot ab dem Touch, mit der inneren Strukturperiode (P2) des LQ-Algos.
export const LS_REACTION_EXTREME_PERIOD=2;

// H1-Touch ist nur der Stundenanfang: die erste M5-Kerze, die das Level kreuzt, ist der Touch.
function touchTime(setup,m5Candles){
 const touch=setup.ls?.touchedTime;
 if(!Number.isFinite(touch)||setup.sweeps?.[0]?.timeframe!=='1H')return touch;
 return m5Candles.find(c=>c.time>=touch&&c.time<touch+3600&&liquidityTouch(c,setup.ls.price,setup.dir))?.time??null;
}

// Eine bestätigte Gegen-FVG zwischen Sweep und Umkehr-OB belegt Fortsetzung statt Sweep-Reaktion.
// Beide Impulszeiten haben denselben M5-Bestätigungsvorlauf; spätere FVGs ändern die Historie nicht.
export function hasUninterruptedSweepReaction(setup, setupObs, m5Candles = []) {
  const touch = touchTime(setup, m5Candles);
  if (!Number.isFinite(touch)) return true;
  return !setupObs.some(ob => ob.dir === setup.dir && ob.startTime > touch && ob.startTime < setup.obStartTime);
}

// Drei Ereignisse nach dem Touch, das erste entscheidet (Short; Long gespiegelt): bullische M5-FVG → OUT, Kerze über dem Sweep-Extrem
// → OUT, bärischer M5-OB → IN (Umkehr-OB). Sweep-Extrem = erster M5-Pivot (Periode 2) ab der Touch-Kerze; „gehalten“ = keine Kerze
// darüber bis vor den Umkehr-OB, mit holdUntil (DOB: OB1) bis vor diesen. setup: {dir, ls:{price,touchedTime}, sweeps?, obStartTime?};
// obStartTime = eigener OB einer Setup-Zeile, sonst der erste Umkehr-OB ab dem Touch. m5: obs (detectSetupObs), candles (ohne
// ignorierte), pivots (detectLiquidityLevels(candles, 2)).
export function evaluateLiquiditySweepReaction(setup,{obs=[],candles=[],pivots={highs:[],lows:[]}}={},{holdUntil}={}){
 const touch=touchTime(setup,candles);
 if(!Number.isFinite(touch))return {status:'in',reason:'touchUnknown'};
 const reaction=Number.isFinite(setup.obStartTime)?{startTime:setup.obStartTime}:firstFrom(obs,touch,'startTime',ob=>ob.dir===-setup.dir);
 if(!reaction)return {status:'pending',touchTime:touch};
 const extreme=firstFrom(setup.dir===1?pivots.highs:pivots.lows,touch,'pivotTime',()=>true);
 // Regel A (Philip 29.11., Pin 636): eine Gegen-FVG ab der Kerze nach dem Touch bricht den Sweep, auch zwischen Touch und Sweep-Extrem; nur
 // so ist die Sweep-Price-Action sauber. Ersetzt die Auslegung „erst ab dem Extrem“ (Pin 641); LQ-Auswahl und TS1.1-Urteil prüfen damit gleich.
 // Die Touch-Kerze selbst zählt nicht (Pin 479: Extrem auf der Touch-Kerze).
 const counter=firstFrom(obs,touch+1,'startTime',ob=>ob.dir===setup.dir);
 if(counter&&counter.startTime<reaction.startTime)return {status:'out',reason:'sweepReactionInterrupted',touchTime:touch};
 const brokenAt=extreme?sweepExtremeBrokenAt(candles,setup.dir,{price:extreme.price,time:extreme.pivotTime}):null;
 const base={touchTime:touch,reactionOb:reaction,extreme:extreme&&{price:extreme.price,time:extreme.pivotTime},extremeBrokenAt:brokenAt};
 // Vorläufige Auslegung (Philip prüft später): OB-Kerze exklusiv, sie macht oft selbst das Extrem (Mustertrade 49404, #143 Long).
 if(brokenAt!=null&&brokenAt<reaction.startTime)return {...base,status:'out',reason:'sweepExtremeBroken'};
 if(brokenAt!=null&&brokenAt<holdUntil)return {...base,status:'out',reason:'sweepExtremeBrokenBeforeHoldEnd'};
 return {...base,status:'in'};
}

// Erstes Element ab Zeit t (Arrays aufsteigend nach key sortiert, wie detectOrderBlocks/detectLiquidityLevels liefern): Binärsuche statt
// Vollscan, weil der LQ-Algo das für jede Sweep-Kerze des Jahres fragt.
function indexFrom(rows,t,key){
 let lo=0,hi=rows.length;
 while(lo<hi){const mid=(lo+hi)>>1;if(rows[mid][key]<t)lo=mid+1;else hi=mid;}
 return lo;
}
// Erste Kerze nach dem Sweep-Extrem, die es bricht (Short: Hoch darüber); candles ohne ignorierte. Auch der dob-watcher rechnet so nach
// (src/dobLqCouplingCache.js), wenn das Extrem nach dem Speichern der Kandidatenliste bricht.
export const sweepExtremeBrokenAt=(candles,dir,extreme)=>
 firstFrom(candles,extreme.time+1,'time',c=>dir===1?c.high>extreme.price:c.low<extreme.price)?.time??null;

function firstFrom(rows,t,key,match){
 for(let i=indexFrom(rows,t,key);i<rows.length;i++)if(match(rows[i]))return rows[i];
 return null;
}
