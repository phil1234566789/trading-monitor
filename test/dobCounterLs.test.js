import {describe,it,expect} from 'vitest';
import {dobCounterLs} from '../src/dobCounterLs.js';

// Selector-Attrappe mit den Werten des Mustertrades XAU Short 22.09. (Entry 04:42): Gegen-Long-LS, Sweep 02:35, Extrem 4.348,41,
// OB1 03:10 mit Unterkante 4.353,12 (Messung Bezug OB1). Kandidaten jüngste zuerst wie liquiditySweepSelection.js.
const t=(hh,mm)=>Date.UTC(2026,8,22,hh-2,mm)/1000;
const cand=(touch,extreme,{brokenAt=null,status='passed',knownAt=touch+900}={})=>({touchTime:touch,primary:{price:extreme+0.5},
 reaction:{extreme:{price:extreme},extremeBrokenAt:brokenAt},verdict:{status,sourceKnownAt:knownAt,witness:null}});
const selector=(cands,atr=16.2)=>({candidates:({dir,before})=>{expect(dir).toBe(-1);return cands.filter(c=>c.touchTime<before);},
 lsReactionVerdict:c=>c.verdict,h1AtrBefore:()=>atr});
const ob1={startTime:t(3,10),recognizedAt:t(3,25),top:4356.4,bottom:4353.12};

describe('dobCounterLs (Gegen-LS, Bezug OB1)',()=>{
 it('XAU Short 22.09.: Gegen-LS 35 min vor OB1, Extrem 4.348,41 knapp unter der OB1-Kante',()=>{
  const r=dobCounterLs({select:selector([cand(t(2,35),4348.41)]),direction:'short',ob1});
  expect(r).toMatchObject({ageH:0.58,distH1Atr:0.29,extremePrice:4348.41,touchTime:t(2,35)});
 });
 it('ohne gültigen Gegen-LS null: gebrochenes Extrem, Urteil nicht passed, TS1.1 erst nach OB1-Erkennung bekannt, älter als 48 h',()=>{
  const cands=[cand(t(3,0),4349,{knownAt:t(3,40)}),cand(t(2,50),4349,{status:'unmet'}),cand(t(2,35),4348.41,{brokenAt:t(3,15)}),
   cand(t(2,35)-49*3600,4300)];
  expect(dobCounterLs({select:selector(cands),direction:'short',ob1})).toBeNull();
 });
 it('Extrem erst nach OB1-Erkennung gebrochen zählt noch (Bezug OB1, nicht Entry)',()=>{
  const r=dobCounterLs({select:selector([cand(t(2,35),4348.41,{brokenAt:t(4,30)})]),direction:'short',ob1});
  expect(r?.touchTime).toBe(t(2,35));
 });
});
