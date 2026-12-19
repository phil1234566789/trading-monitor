// Live-Fenster der DOB-Erkennung: Stand = M5-Schluss, Kerzen seit dem letzten Marktschluss (plus Vorgänger-Kerzen). Teil der
// DOB-Definition, weil ein OB am ersten Schluss nach seiner Erkennung verfällt; Watcher, Läufe und dobVerlauf schneiden gleich. Als OB1 überlebt
// ein unberührter OB den Schluss (untouchedOlderOrderBlocks.js), er kommt als eigene Liste dazu, das Fenster bleibt kurz.
import {closedChecklistCandles} from './closedCandleTimeBasis.js';
import {isMarketClose,m1GapCovered,nextTradingDayChange} from './goldWeekendGap.js';

const lowerBound=(rows,t)=>{let lo=0,hi=rows.length;while(lo<hi){const m=(lo+hi)>>1;if(rows[m].time<t)lo=m+1;else hi=m;}return lo;};
const slice=(rows,from,to)=>rows.slice(lowerBound(rows,from),lowerBound(rows,to));
// Kerzen vor dem Schluss, die ein M5-OB/M1-FVG direkt nach dem Reopen als Vorgänger braucht: ohne sie fehlten
// über 2026 13 Setups, die das Chart-Fenster zeigt. ponytail: fest 1 h, mehr nur, falls die Gegenprobe wieder abweicht.
const LIVE_LOOKBACK_BARS={m5:12,m1:60};
// Kerzen vor dem Stand, aus denen das Live-Fenster schneidet, mindestens aber ab dem Session-Beginn samt Vorgänger-Kerzen. Vorgänger zählen als
// Kerzen, nicht als Uhrzeit: montags liegt davor das Wochenende, und ohne Freitagskerze gilt die erste dünne Sonntagslücke als Marktschluss.
export const DOB_LIVE_LOOKBACK_SEC=2*86400;
const SESSION_START_LOOKBACK_SEC=4*86400;
// Eingabe eines Stands at aus markierten Gesamtreihen: die letzten lookbackSec vor at (Raster der Läufe: DOB_LIVE_LOOKBACK_SEC).
export const dobGridInputAt=({symbol,m5Marked,m1Marked},at,lookbackSec)=>{
 const liveFrom=dobLiveWindowStart(slice(m1Marked,at-SESSION_START_LOOKBACK_SEC,at),symbol,at);
 const rows=(all,bars,sec)=>all.slice(Math.max(0,Math.min(lowerBound(all,at-lookbackSec),Number.isFinite(liveFrom)?lowerBound(all,liveFrom-sec+1)-bars:Infinity)),lowerBound(all,at));
 return {instrument:symbol,evaluatedAt:at,liveFrom,m5Candles:rows(m5Marked,LIVE_LOOKBACK_BARS.m5,300),m1Candles:rows(m1Marked,LIVE_LOOKBACK_BARS.m1,60)};
};

// Erste M1-Zeit nach dem letzten XAU-Marktschluss vor evaluatedAt (evaluatedAt selbst, solange der Markt zu ist).
// Retests müssen am selben Berliner Tag liegen und OB2 stammt aus der laufenden Session, deshalb ändern ältere Kerzen kein Setup, dessen
// Entry noch kommen kann (ältere OB1: untouchedOlderOrderBlocks.js). Ohne Schluss im Input: -Infinity.
export function dobLiveWindowStart(m1Candles,instrument,evaluatedAt){
 const rows=closedChecklistCandles(m1Candles,'1m',evaluatedAt);
 let next=Math.floor(evaluatedAt/60)*60;
 for(let i=rows.length-1;i>=0;i--){
  const end=rows[i].time+60;
  if(end<next&&isMarketClose(rows,i,instrument,next))return next;
  next=rows[i].time;
 }
 return -Infinity;
}

// Beginn der Session vor der laufenden (from = deren Beginn): der Vortag, montags der Freitag. null, wenn die M1 nicht so weit zurückreichen.
// ponytail: 7 Tage Rückblick, reicht über jedes Feiertagswochenende.
const PREVIOUS_SESSION_LOOKBACK_SEC=7*86400;
export function dobPreviousSessionStart(m1Candles,instrument,from){
 for(let rows=slice(m1Candles,from-PREVIOUS_SESSION_LOOKBACK_SEC,from);rows.length;){
  const end=rows.at(-1).time+60;
  let start=dobLiveWindowStart(rows,instrument,end);
  if(start===-Infinity)return null;
  // Läuft der Forex-Feed ohne fehlende Minute über 17:00 New York, beginnt dort trotzdem ein neuer Handelstag.
  for(let t=nextTradingDayChange(start);t+3600<=end;t=nextTradingDayChange(t))start=t;
  // Verirrte Minuten innerhalb der Pause (Gold 23:02) sind keine Session.
  if(!m1GapCovered(instrument,start,end))return start;
  rows=slice(rows,-Infinity,start);
 }
 return null;
}

// Datenstand des Live-Laufs: der M1-Feed liefert die letzte Kerze 1–2 min nach ihrem Schluss. Gegen die Uhrzeit gerechnet endet jeder
// Reaktions-Walk sonst in einer Lücke (missingHistory statt awaitingFvg), und der OB2-Retest-Alarm kam nie. Bis maxLag gilt der Schluss der
// letzten M1 als Stand; längere Lücken bleiben Lücken (Stale-Alarm, Marktschluss).
export function dobDataAsOf(m1Candles,evaluatedAt,maxLag=180){
 const last=closedChecklistCandles(m1Candles,'1m',evaluatedAt).at(-1);
 const asOf=last?last.time+60:null;
 return asOf!=null&&evaluatedAt-asOf<=maxLag?Math.min(evaluatedAt,asOf):evaluatedAt;
}

const fromIndex=(rows,isLive)=>{const i=rows.findIndex(isLive);return i<0?rows.length:i;};

// Live-Schnitt (~290 M5 / ~1450 M1): laufende Trades von vor dem Schluss fallen heraus, ihr Ausgang braucht das volle Fenster.
export function dobLiveWindowInput(input){
 const {evaluatedAt}=input,start=input.liveFrom??dobLiveWindowStart(input.m1Candles,input.instrument,evaluatedAt);
 const m1=closedChecklistCandles(input.m1Candles,'1m',evaluatedAt),m5=closedChecklistCandles(input.m5Candles,'5m',evaluatedAt);
 if(start===Math.floor(evaluatedAt/60)*60)return {...input,liveFrom:start,m1Candles:[],m5Candles:[]};
 return {...input,liveFrom:start,m1Candles:m1.slice(Math.max(0,fromIndex(m1,c=>c.time>=start)-LIVE_LOOKBACK_BARS.m1)),
  m5Candles:m5.slice(Math.max(0,fromIndex(m5,c=>c.time+300>start)-LIVE_LOOKBACK_BARS.m5))};
}
