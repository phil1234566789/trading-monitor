// Gegen-FVG (M1) am DOB-Entry: die preislich nächste Gegen-FVG vor der Entry-Nase der OB2-Reaktion (orderBlockReaction.js
// opposingFvgs, nearest). Offen bei der Reaktion lehnt heute schon Route a ab; Philip vermutet sie hinter schwachen b-Entries und will
// auf die FVG selbst sperren statt auf die Route (überlebt künftige Entry-Muster). Deno-tauglich: relative Importe mit Endung.
import {openAt} from './chartTechnik/index.ts';
import {instrumentConfig} from './instrumentConfig.js';

// Größen-Einheit wie „knapp daneben“ in dobLqSweepPoi.js: XAU in USD, US500 in Punkten, Forex in Pips.
export const dobPriceUnit=instrument=>instrumentConfig(instrument).unit?1:instrumentConfig(instrument).pip;
export const dobPriceUnitLabel=instrument=>instrumentConfig(instrument).unit??'Pips';
const round=(x,d=2)=>x==null||!Number.isFinite(x)?null:Math.round(x*10**d)/10**d;

// pair.secondOpposingFvg (doubleOrderBlocks.js) → Merkmal am Entry, null ohne Gegen-FVG. openAtEntry nur aus der ersten Füllung
// bis zum Entry (openAt): eine Füllung danach bleibt im Lauf unsichtbar, sonst wüsste das Merkmal mehr als der Trader am Entry.
export function dobOpposingM1Fvg({fvg,instrument,direction,entryTime,entryPrice,h1Atr}){
 if(!fvg||entryTime==null)return null;
 const sizePrice=fvg.top-fvg.bottom,unit=dobPriceUnit(instrument);
 return {top:fvg.top,bottom:fvg.bottom,recognizedAt:fvg.recognizedAt,openAtReaction:fvg.openAtReaction,openAtEntry:openAt(fvg,entryTime),
  sizePrice:round(sizePrice,6),sizeUnits:round(sizePrice/unit),sizeH1Atr:h1Atr>0?round(sizePrice/h1Atr,3):null,
  // Abstand Entry → nahe Kante in Trade-Richtung; negativ = Entry schon in/hinter der FVG.
  distUnits:round((direction==='long'?fvg.bottom-entryPrice:entryPrice-fvg.top)/unit),ageMin:Math.round((entryTime-fvg.recognizedAt)/60)};
}
