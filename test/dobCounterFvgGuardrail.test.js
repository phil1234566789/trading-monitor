import {describe,expect,it} from 'vitest';
import {DOB_GUARDRAILS_DEFAULT,dobCounterFvgBlocked,dobGuardrailsFromRow,dobGuardrailsToRow,dobRowGuardrailReason} from '../src/dobGuardrails.js';
import {dobOpposingM1Fvg} from '../src/dobOpposingM1Fvg.js';

describe('dobOpposingM1Fvg',()=>{
 // Long: Gegen-FVG (bärisch) über dem Entry bei 1.2500, 2 Pips groß, 5 Pips entfernt.
 const fvg={top:1.2557,bottom:1.2555,recognizedAt:1000,openAtReaction:true,filledAt:null,gapAt:null};
 const base={fvg,instrument:'GBPUSD',direction:'long',entryTime:4000,entryPrice:1.2505,h1Atr:0.002};
 it('Größe/Abstand in Pips, H1-ATR, Alter',()=>{
  const f=dobOpposingM1Fvg(base);
  expect(f).toMatchObject({openAtReaction:true,openAtEntry:true,sizeUnits:2,distUnits:50,sizeH1Atr:0.1,ageMin:50});
 });
 it('XAU in USD, Short-Abstand zur oberen Kante',()=>{
  const f=dobOpposingM1Fvg({...base,instrument:'XAUUSD',direction:'short',fvg:{...fvg,top:3990,bottom:3987.5},entryPrice:4000,h1Atr:null});
  expect(f).toMatchObject({sizeUnits:2.5,distUnits:10,sizeH1Atr:null});
 });
 it('kausal: Füllung nach dem Entry lässt openAtEntry offen, davor nicht',()=>{
  expect(dobOpposingM1Fvg({...base,fvg:{...fvg,filledAt:4060}}).openAtEntry).toBe(true);
  expect(dobOpposingM1Fvg({...base,fvg:{...fvg,filledAt:4000}}).openAtEntry).toBe(false);
  expect(dobOpposingM1Fvg({...base,fvg:{...fvg,gapAt:3000}}).openAtEntry).toBeNull();
 });
 it('ohne Gegen-FVG oder Entry kein Merkmal',()=>{
  expect(dobOpposingM1Fvg({...base,fvg:null})).toBeNull();
  expect(dobOpposingM1Fvg({...base,entryTime:null})).toBeNull();
 });
});

const feat=(openAtReaction,openAtEntry,sizeUnits)=>({opposing_m1_fvg:{openAtReaction,openAtEntry,sizeUnits}});
const on=(when,minSize=0)=>({...DOB_GUARDRAILS_DEFAULT,counterFvg:{enabled:true,when,minSize}});
describe('Gegen-FVG-Sperre',()=>{
 it('Default aus: sperrt nie',()=>expect(dobCounterFvgBlocked(DOB_GUARDRAILS_DEFAULT,feat(true,true,9))).toBe(false));
 it('reaction vs. entry',()=>{
  expect(dobCounterFvgBlocked(on('reaction'),feat(true,false,1))).toBe(true);
  expect(dobCounterFvgBlocked(on('entry'),feat(true,false,1))).toBe(false);
  expect(dobCounterFvgBlocked(on('entry'),feat(false,true,1))).toBe(true);
  expect(dobCounterFvgBlocked(on('entry'),feat(true,null,1))).toBe(false);
 });
 it('Mindestgröße inklusive',()=>{
  expect(dobCounterFvgBlocked(on('reaction',2),feat(true,true,2))).toBe(true);
  expect(dobCounterFvgBlocked(on('reaction',2),feat(true,true,1.9))).toBe(false);
 });
 it('fehlendes Merkmal oder keine Gegen-FVG sperren nicht',()=>{
  expect(dobCounterFvgBlocked(on('reaction'),{})).toBe(false);
  expect(dobCounterFvgBlocked(on('reaction'),{opposing_m1_fvg:null})).toBe(false);
 });
 it('Grund im Gesamturteil',()=>expect(dobRowGuardrailReason(on('reaction'),{entry_time:1792158420,features:feat(true,true,1)})).toBe('counterFvg'));
 it('DB-Rundweg, null-Spalte = Default aus',()=>{
  expect(dobGuardrailsFromRow({counter_fvg:null}).counterFvg).toEqual({enabled:false,when:'reaction',minSize:0});
  expect(dobGuardrailsFromRow(dobGuardrailsToRow('XAUUSD',on('entry',1.5),'lq_sweep')).counterFvg).toEqual({enabled:true,when:'entry',minSize:1.5});
 });
});
