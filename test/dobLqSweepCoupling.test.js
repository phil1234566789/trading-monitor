import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {createLiquiditySweepSelector} from '../src/liquiditySweepSelection.js';
import {lqSweepPoi} from '../src/dobLqSweepPoi.js';
import {dobLsReactionLabel} from '../src/dobPoiLabel.js';

// Spec der kausalen LS-DOB-Kopplung v3 (Philip, Regeln R1–R5, Pseudochart-Tab „POI ↔ DOB Kopplung“): ein DOB gehört zum jüngsten LS vor
// OB1, der R1 (kein DOB-OB über dem LS-Extrem, Extrem bis zum Entry gehalten), R2 (OB1 ≤ 3 h nach der Sweep-Kerze, Q41) und R5 (selber
// Handelstag) erfüllt; R4 hart: kein DOB-OB komplett über dem Umkehr-OB dieses LS. Kerzen aus dem Lauf-Cache (scripts/lsDobCouplingFixture.mjs).
const fixture=JSON.parse(readFileSync(new URL('fixtures/ls-sweep-selection/ls-dob-coupling.json',import.meta.url),'utf8'));
const candles=rows=>rows.map(([time,open,high,low,close])=>({time,open,high,low,close}));
const berlin=t=>new Date(t*1000).toLocaleString('de-DE',{timeZone:'Europe/Berlin',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
// TS1.1 #56748 aus der DB (GBP 20.11.): v2 koppelt ihn geometrisch über OB2 („adjacent“, 2,3 Pip); v3 darf das nicht.
const ts56748={id:56748,direction:'short',top:1.31086,bottom:1.31045,rawTop:1.31075,rawBottom:1.31045,startTime:1795152600,knownAt:1795153500,
 lsPrice:1.31084,lsPivotTime:1795114500,lsTouchedTime:1795150800,lsTimeframe:'5M',lsSourceKind:'liquidity'};
const couple=key=>{
 const c=fixture.cases.find(x=>x.key===key);
 const selector=createLiquiditySweepSelector({instrument:c.instrument,m5Candles:candles(c.m5),h1Candles:candles(c.h1),d1Candles:candles(c.d1),
  sessionConfigs:fixture.sessions[c.instrument]});
 return lqSweepPoi({instrument:c.instrument,poiOptions:{match:'adjacent',coupling:'causal'},tradeSetups:key==='gbp2011'?[ts56748]:[],liquiditySweepSelector:selector})(c.pair,{entryTime:c.entryTime});
};

describe('LS-DOB-Kopplung kausal (v3)',()=>{
 it('Pin 843 (XAU Short 16.11.): DOB gehört zum LS 3.887,65, Sweep 15:45',()=>{
  const {poi,reason}=couple('pin843');
  expect(reason).toBeNull();
  expect(poi).toMatchObject({kind:'ts11',lsSource:'causal',lsPrice:3887.65});
  expect(berlin(poi.lsTouchedTime)).toBe('16.11., 15:45');
  // R2: OB1 16:05 liegt 20 min nach der Sweep-Kerze 15:45.
  expect(poi.coupling).toMatchObject({r1:{passed:true,extreme:3888.89},r2:{passed:true,minutes:20},r5:{passed:true},r4:{passed:true,ob1:'same'}});
  expect(poi.coupling.r3.atr).toBeGreaterThan(0);
 });
 it('XAU 19.11. (OB1 03:40, OB2 07:00): kein LS-Short, der POI ist der 1h-OB der Asia-Session',()=>{
  const {poi,reason}=couple('xau1911');
  expect(poi).toBeNull();
  expect(reason).toBe('noCausalSweep');
 });
 it('GBP 20.11. (OB1 08:55, OB2 10:50): hängt nicht an LS 1,31084, kein DOB-OB über dem Umkehr-OB',()=>{
  const {poi}=couple('gbp2011');
  expect(poi?.lsPrice).not.toBe(1.31084);
  if(poi)for(const ob of ['firstOrderBlock','secondOrderBlock'])
   expect(fixture.cases.find(x=>x.key==='gbp2011').pair[ob].bottom).toBeLessThanOrEqual(poi.zone.top);
 });
 it('Anzeige: v3-POI nennt LS-Preis, Sweep-Zeit (Berlin) und die Zahl der gesweepten Level, ohne Algo-Jargon',()=>{
  expect(dobLsReactionLabel({tradeSetupId:null,match:'causal',gapUsd:6.35,instrument:'XAUUSD',lsPrice:3870.8,lsTouchedTime:1794915900,lsCount:6}))
   .toBe('LS 3.870,80 · Sweep 12:45 · 6 Level gesweept');
  expect(dobLsReactionLabel({tradeSetupId:null,instrument:'XAUUSD',lsPrice:3887.65,lsTouchedTime:1794840300,lsCount:1})).toBe('LS 3.887,65 · Sweep 15:45');
  expect(dobLsReactionLabel({tradeSetupId:50327,match:'edge',lsCount:2})).toBe('LS-Reaktion #50327 · Kante · 2 Level gesweept');
 });
});
