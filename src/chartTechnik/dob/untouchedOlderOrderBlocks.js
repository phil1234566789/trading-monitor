// M5-OBs früherer Sessions, die bis zum Beginn der laufenden Session keine Kerze berührt hat. Nur sie dürfen über einen Marktschluss hinweg
// OB1 eines DOB sein (dob-setup.md › Begriffe). Philip, 18.12.2026: „Nur unberührte“.
import {dobM5OrderBlocks} from './doubleOrderBlocks.js';
import {measureReactionContact,reactionBreaksOrderBlock,firstIndex} from './orderBlockReaction.js';

// m5Candles: markierte Gesamtreihe, aufsteigend. Auf M5 geprüft, weil der Chart so weit zurück keine M1 lädt; Berührung und Bruch wie beim Retest.
// bekannt: Listen einer kürzeren Fassung derselben Reihe (Chart live). Eine Liste hängt nur an Kerzen vor dem Session-Beginn und bleibt gültig.
export function untouchedOlderOrderBlocks({instrument,m5Candles,bekannt=new Map()}){
 let alle=null;
 const beruehrt=(c,zone)=>!c.ignored&&(reactionBreaksOrderBlock(c,zone)||measureReactionContact(zone,c)==='touch');
 const firstContact=zone=>{
  for(let i=firstIndex(m5Candles,c=>c.time>=zone.recognizedAt);i<m5Candles.length;i++)
   if(beruehrt(m5Candles[i],zone))return m5Candles[i].time;
  return Infinity;
 };
 // Die Form eines OB steht mit seiner Erkennung fest; darum einmal über die ganze Reihe statt je Session.
 const zonen=()=>(alle??=dobM5OrderBlocks(m5Candles,instrument).filter(z=>Number.isFinite(z.recognizedAt)).map(zone=>({zone,contactAt:firstContact(zone)})));
 // from = liveFrom der laufenden Session; ohne bekannten Session-Beginn gibt es keine frühere Session. m1Candles (mit Vorlauf vor from): beginnt
 // die Session mitten in einer M5-Kerze, entscheiden sie, ob die Berührung dieser Kerze noch zur früheren Session gehört.
 function zu(from,m1Candles=[]){
  if(!Number.isFinite(from))return [];
  const rand=from-(from%300),davor=m1Candles.filter(c=>c.time>=rand&&c.time<from);
  // recognizedAt genau am Session-Beginn zählt zur laufenden Session (wie dobLiveWindowInput), sonst stünde der OB in beiden Listen.
  if(!bekannt.has(from))bekannt.set(from,zonen().filter(({zone,contactAt})=>zone.recognizedAt<from&&contactAt>=rand&&(contactAt>=from||!davor.some(c=>beruehrt(c,zone))))
   // Nur die mit der Erkennung festen Felder: Berührung, Retest und Ende kämen aus Kerzen nach dem Stand.
   .map(({zone:{startTime,recognizedAt,dir,top,bottom,fvg}})=>({startTime,recognizedAt,dir,top,bottom,fvg,touched:false,touchedTime:null,untouchedUntil:from})));
  return bekannt.get(from);
 }
 return {zu,bekannt};
}
