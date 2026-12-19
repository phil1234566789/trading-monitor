// M5-OBs der vorigen Session, die bis zum Beginn der laufenden Session keine Kerze berührt hat. Nur sie dürfen über einen Marktschluss hinweg
// OB1 eines DOB sein (dob-setup.md › Begriffe). Philip, 18.12.2026: „Nur unberührte“; 19.12.2026, ob nur vom Vortag oder beliebig alt: „M5 vortag“.
import {dobM5OrderBlocks} from './doubleOrderBlocks.js';
import {dobPreviousSessionStart} from './dobLiveWindow.js';
import {nextTradingDayChange} from './goldWeekendGap.js';
import {measureReactionContact,reactionBreaksOrderBlock,firstIndex} from './orderBlockReaction.js';

// m5Candles/m1Candles: markierte Gesamtreihen, aufsteigend. Berührung und Bruch wie beim Retest, auf M5; die M1 begrenzen die Sessions.
// bekannt: Listen einer kürzeren Fassung derselben Reihe (Chart live). Eine Liste hängt nur an Kerzen vor dem Session-Beginn und bleibt gültig.
export function untouchedOlderOrderBlocks({instrument,m5Candles,m1Candles,bekannt=new Map()}){
 let alle=null;
 const beruehrt=(c,zone)=>!c.ignored&&(reactionBreaksOrderBlock(c,zone)||measureReactionContact(zone,c)==='touch');
 const firstContact=zone=>{
  for(let i=firstIndex(m5Candles,c=>c.time>=zone.recognizedAt);i<m5Candles.length;i++)
   if(beruehrt(m5Candles[i],zone))return m5Candles[i].time;
  return Infinity;
 };
 // Die Form eines OB steht mit seiner Erkennung fest; darum einmal über die ganze Reihe statt je Session.
 const zonen=()=>(alle??=dobM5OrderBlocks(m5Candles,instrument).filter(z=>Number.isFinite(z.recognizedAt)).map(zone=>({zone,contactAt:firstContact(zone)})));
 // from = liveFrom der laufenden Session; ohne bekannten Beginn dieser und der vorigen Session gibt es keine älteren OBs.
 function zu(from){
  if(!Number.isFinite(from))return [];
  if(bekannt.has(from))return bekannt.get(from);
  const von=dobPreviousSessionStart(m1Candles,instrument,from);
  // Beginnt die Session mitten in einer M5-Kerze, entscheiden die M1 davor, ob deren Berührung noch zur vorigen Session gehört.
  const rand=from-(from%300),davor=m1Candles.slice(firstIndex(m1Candles,c=>c.time>=rand),firstIndex(m1Candles,c=>c.time>=from));
  // recognizedAt genau am Session-Beginn zählt zur laufenden Session (wie dobLiveWindowInput), sonst stünde der OB in beiden Listen.
  bekannt.set(from,von==null?[]:zonen().filter(({zone,contactAt})=>zone.recognizedAt>=von&&zone.recognizedAt<from&&contactAt>=rand&&(contactAt>=from||!davor.some(c=>beruehrt(c,zone))))
   // firstRetestBefore: ohne fehlende Minute um 17:00 New York läuft die Session in den nächsten Handelstag, dort ist der OB nicht mehr vom Vortag.
   // Nur die mit der Erkennung festen Felder: Berührung, Retest und Ende kämen aus Kerzen nach dem Stand.
   .map(({zone:{startTime,recognizedAt,dir,top,bottom,fvg}})=>({startTime,recognizedAt,dir,top,bottom,fvg,touched:false,touchedTime:null,untouchedUntil:from,firstRetestBefore:nextTradingDayChange(from)})));
  return bekannt.get(from);
 }
 return {zu,bekannt};
}
