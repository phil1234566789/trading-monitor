import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {createLiquiditySweepSelector} from '../src/liquiditySweepSelection.js';
import {lqSweepPoi} from '../src/dobLqSweepPoi.js';
import {tradeSetupRowIndex} from '../src/dobLqSweepCoupling.js';
import {TRADE_SETUP_DETECTOR_VERSION} from '../src/tradeSetup.js';
import {dobLsReactionLabel} from '../src/dobPoiLabel.js';
import {createM5StructureContextResolver,currentM5StructureRange} from '../src/m5StructureContext.js';
import {assessLiquiditySourceValidity} from '../src/liquiditySourceOwnership.js';

// Spec der kausalen LS-DOB-Kopplung v3 (Philip, Regeln R1–R5, Pseudochart-Tab „POI ↔ DOB Kopplung“): ein DOB gehört zum jüngsten LS vor
// OB1, der R1 (kein DOB-OB über dem LS-Extrem, Extrem bis zum Entry gehalten), R2 (OB1 ≤ 3 h nach der Sweep-Kerze, Q41) und R5 (selber
// Handelstag) erfüllt; R4 hart: kein DOB-OB komplett über dem Umkehr-OB dieses LS. Kerzen aus dem Lauf-Cache (scripts/lsDobCouplingFixture.mjs).
const fixture=JSON.parse(readFileSync(new URL('fixtures/ls-sweep-selection/ls-dob-coupling.json',import.meta.url),'utf8'));
const candles=rows=>rows.map(([time,open,high,low,close])=>({time,open,high,low,close}));
const berlin=t=>new Date(t*1000).toLocaleString('de-DE',{timeZone:'Europe/Berlin',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
// TS1.1 #56748 aus der DB (GBP 20.11.): v2 koppelt ihn geometrisch über OB2 („adjacent“, 2,3 Pip); v3 darf das nicht.
const ts56748={id:56748,direction:'short',top:1.31086,bottom:1.31045,rawTop:1.31075,rawBottom:1.31045,startTime:1795152600,knownAt:1795153500,
 lsPrice:1.31084,lsPivotTime:1795114500,lsTouchedTime:1795150800,lsTimeframe:'5M',lsSourceKind:'liquidity'};
// Gespeicherte TS1.1-Zeilen (nur die Felder der ID-Zuordnung); je eine Zeile alter Detektorversion mit demselben LS als Köder.
const tsRow=(id,direction,ls,pivot,touch,ob,version=TRADE_SETUP_DETECTOR_VERSION)=>({id,direction,detector_version:version,ls_price:ls,
 ls_pivot_time:new Date(pivot*1000).toISOString(),ls_touched_time:new Date(touch*1000).toISOString(),ob_start_time:new Date(ob*1000).toISOString()});
const tsRows={pin843:[tsRow(47047,'short',3887.65,1794796800,1794840300,1794841500),tsRow(1,'short',3887.65,1794796800,1794840300,1794841500,'setup1-old')],
 pin844:[tsRow(55608,'long',3719.76,1795030500,1795056900,1795058400),tsRow(2,'long',3719.76,1795030500,1795056900,1795058400,'setup1-old')]};
const couple=key=>{
 const c=fixture.cases.find(x=>x.key===key);
 const selector=createLiquiditySweepSelector({instrument:c.instrument,m5Candles:candles(c.m5),h1Candles:candles(c.h1),d1Candles:candles(c.d1),
  sessionConfigs:fixture.sessions[c.instrument]});
 return lqSweepPoi({instrument:c.instrument,poiOptions:{match:'adjacent',coupling:'causal'},tradeSetups:key==='gbp2011'?[ts56748]:[],tradeSetupRows:tsRows[key]??[],liquiditySweepSelector:selector})(c.pair,{entryTime:c.entryTime});
};

describe('LS-DOB-Kopplung kausal (v3)',()=>{
 it('Pin 843 (XAU Short 16.11.): DOB gehört zum LS 3.887,65, Sweep 15:45',()=>{
  const {poi,reason}=couple('pin843');
  expect(reason).toBeNull();
  expect(poi).toMatchObject({kind:'ts11',tradeSetupId:47047,lsSource:'causal',lsPrice:3887.65,lsReaction:{status:'passed'}});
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
 it('Pin 844 (XAU Long 19.11., TS1.1 #55608): LS-Reaktion nicht „passed“, also kein LQ-Sweep-DOB OB1 05:00 / OB2 06:05',()=>{
  const {poi,reason,lsReaction}=couple('pin844');
  expect(poi).toBeNull();
  expect(reason).toBe('lsReactionNotPassed');
  expect(lsReaction).toEqual({status:'unknown',reason:'innerTrendUnknown'});
  // Die gespeicherte Zeile zu diesem LS ist #55608 (aktuelle Detektorversion), nicht der Köder alter Version.
  expect(tradeSetupRowIndex(tsRows.pin844)(-1,1795056900,{price:3719.76,pivotTime:1795030500},1795058400)).toBe(55608);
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

// Invariante (Philip: „DOB-Setup = TS1.1 + DOB, TS1.1 hat LS-Reaktion im Bauch“): kein LQ-Sweep-DOB ohne LS-Reaktion „passed“; jeder
// gekoppelte POI trägt sein Urteil. Kandidat und Paar sind konstruiert, damit R1–R5 bestehen und nur das Urteil entscheidet.
describe('Invariante TS1.1 + DOB',()=>{
 const touch=1794840300,reaction={status:'in',reactionOb:{top:10,bottom:9,startTime:touch+1200},extreme:{price:11},extremeBrokenAt:null};
 const cand={dir:1,touchTime:touch,reaction,levels:[{price:10.5,pivotTime:touch-7200}],primary:{price:10.5,pivotTime:touch-7200},lsCount:1,pivotLevels:[]};
 const pair={direction:'short',firstOrderBlock:{startTime:touch+1200,top:10,bottom:9},secondOrderBlock:{startTime:touch+2100,top:9.5,bottom:8.8,recognizedAt:touch+2700},recognizedAt:touch+5000};
 const selector=(status,known=touch+1800)=>Object.assign(()=>null,{candidates:function*(){yield cand;},m5AtrBefore:()=>1,
  lsReactionVerdict:()=>({status,reason:status==='passed'?'currentTrendDirection':'innerTrendUnknown',sourceKnownAt:known})});
 const couple=(status,known)=>lqSweepPoi({instrument:'XAUUSD',poiOptions:{coupling:'causal'},liquiditySweepSelector:selector(status,known)})(pair,{entryTime:touch+5000});
 it.each(['unknown','unmet'])('LS-Reaktion %s koppelt nicht',status=>{
  expect(couple(status)).toMatchObject({poi:null,reason:'lsReactionNotPassed'});
 });
 it('„passed“, aber erst nach OB2 bekannt: kein POI, eigener Grund statt lsReactionNotPassed',()=>{
  expect(couple('passed',touch+9999)).toMatchObject({poi:null,reason:'ts11NotKnownAtOb2',lsReaction:{status:'passed'}});
 });
 it('nur „passed“ koppelt, und der POI trägt das Urteil',()=>{
  expect(couple('passed').poi).toMatchObject({kind:'ts11',lsReaction:{status:'passed'}});
 });
});

// R6 (Philip): nur Higher Lows im Uptrend bzw. Lower Highs im Downtrend; das Extrem, an dem die aktuelle Range startet, ist kein LS.
describe('R6: LS ist nicht das range.low/range.high der aktuellen Range',()=>{
 it('Pin 844: um 04:00 ist LS 3.719,76 das Low des Uptrends 18.11. 20:35 → 19.11. 01:45 und damit ungültig',()=>{
  const c=fixture.cases.find(x=>x.key==='pin844');
  const resolve=createM5StructureContextResolver({instrument:'XAUUSD',m5Candles:candles(c.m5),h1Candles:candles(c.h1),d1Candles:candles(c.d1),
   sessionConfigs:fixture.sessions.XAUUSD.map(s=>({...s,instrument:'XAUUSD'}))});
  const context=resolve(1795057200); // 19.11. 04:00, nach Schluss der Sweep-Kerze 03:55
  const current=currentM5StructureRange(context);
  expect([current.trend,current.low.price,berlin(current.low.pivotTime)]).toEqual(['uptrend',3719.76,'18.11., 20:35']);
  const v=assessLiquiditySourceValidity({setup:{dir:-1,ls:{price:3719.76,pivotTime:1795030500,touchedTime:1795056900,dir:-1}},context,resolveContext:resolve});
  expect(v).toMatchObject({status:'unmet',reason:'sourceIsCurrentRangeExtreme'});
 });
});

// OB-Kanten-LS (Philip, Skizze zu Pin 632): eine OB-Kante ohne Ursprungsfraktal gehört zur Range in Setup-Richtung, in der ihr OB vor
// dem Range-Extrem entstand; sie ist so gültig wie ein Pivot-LS.
describe('OB-Kante als LS ohne Ursprungsfraktal',()=>{
 it('Pin 632: Sweep 30.10. 06:25 der OB-Kante 4.004,92 (OB 03:45) ist als TS1.1 „passed“',()=>{
  const c=fixture.cases.find(x=>x.key==='pin632');
  const selector=createLiquiditySweepSelector({instrument:'XAUUSD',m5Candles:candles(c.m5),h1Candles:candles(c.h1),d1Candles:candles(c.d1),sessionConfigs:fixture.sessions.XAUUSD});
  const cand=[...selector.candidates({dir:1,before:c.ob1})].find(x=>berlin(x.touchTime)==='30.10., 06:25');
  expect(cand.levels.map(l=>[l.price,l.sourceKind])).toEqual([[4004.92,'orderBlock']]);
  expect(selector.lsReactionVerdict(cand)).toMatchObject({status:'passed',reason:'sourceRangeDirection',witness:{price:4004.92}});
 });
});

// Regel A (Philip 29.11.): eine Gegen-FVG zwischen Touch und Sweep-Extrem bricht den Sweep; Pin 636 fällt damit bewusst raus
// („passt, gibt noch andere kriterien um 636 zu erwischen“).
describe('Regel A: Gegen-FVG ab der Touch-Kerze',()=>{
 it('Pin 636: Sweep 14.10. 04:55 (LS 4.166,41) ist OUT, also kein LQ-Sweep-DOB an diesem LS',()=>{
  const c=fixture.cases.find(x=>x.key==='pin636');
  const selector=createLiquiditySweepSelector({instrument:'XAUUSD',m5Candles:candles(c.m5),h1Candles:candles(c.h1),d1Candles:candles(c.d1),sessionConfigs:fixture.sessions.XAUUSD});
  expect([...selector.candidates({dir:1,before:c.ob1})].map(x=>berlin(x.touchTime))).not.toContain('14.10., 04:55');
  const {poi}=lqSweepPoi({instrument:'XAUUSD',poiOptions:{coupling:'causal'},liquiditySweepSelector:selector})(c.pair,{entryTime:c.entryTime});
  expect(poi?.lsPrice).not.toBe(4166.41);
 });
});

// R3 als harter Filter (Philip, Lauf v3c): Abstand LS-Extrem → nächste OB2-Kante in H1-ATR(14), XAU höchstens 1,5. Die M5-ATR bläst Asia-Fälle
// auf (637: 4,79 M5 gegen 1,21 H1). Geprüft gegen die Grenze, nicht auf die zweite Stelle: die Wilder-ATR hängt etwas vom Fixture-Fenster ab.
const tieferesPaar=(pair,s)=>{
 const ob=o=>({...o,top:o.top-s,bottom:o.bottom-s});
 return {...pair,firstOrderBlock:ob(pair.firstOrderBlock),secondOrderBlock:ob(pair.secondOrderBlock)};
};

describe('R3-Filter in H1-ATR',()=>{
 // tiefer: Paar künstlich um so viele $ nach unten verschoben, das vergrößert nur den Abstand zum LS.
 const coupleR3=(key,maxR3Atr={XAUUSD:1.5},tiefer=0)=>{
  const c=fixture.cases.find(x=>x.key===key);
  const selector=createLiquiditySweepSelector({instrument:'XAUUSD',m5Candles:candles(c.m5),h1Candles:candles(c.h1),d1Candles:candles(c.d1),sessionConfigs:fixture.sessions.XAUUSD});
  return lqSweepPoi({instrument:'XAUUSD',poiOptions:{coupling:'causal',maxR3Atr},liquiditySweepSelector:selector})(tieferesPaar(c.pair,tiefer),{entryTime:c.entryTime});
 };
 it('XAU Short 16.10., Paar 20 $ tiefer als bei Pin 633: LS 4.190,77 liegt über 1,5 H1-ATR und koppelt nicht',()=>{
  expect(coupleR3('pin633',undefined,20)).toMatchObject({poi:null,reason:'r3TooFar'});
  expect(coupleR3('pin633',{},20).poi.coupling.r3.multipleH1).toBeGreaterThan(2);
 });
 // Der Umkehr-OB dieses LS (13.10. 07:40, FVG 2,12 % der ATR) ist zu klein, damit trägt der LS nicht mehr (minFvgAnKerze).
 it('XAU Short 16.10. 19:03: LS 4.196,75 koppelt auch ohne R3-Grenze nicht',()=>{
  expect(coupleR3('r3far1610',{})).toMatchObject({poi:null,reason:'noCausalSweep'});
 });
 it.each([['pin843',3887.65],['pin632',4004.92],['pin633',4190.77],['pin638',4313.2],['pin637',4370.93]])('Mustertrade %s bleibt mit LS %f',(key,ls)=>{
  const {poi}=coupleR3(key);
  expect(poi).toMatchObject({lsPrice:ls,coupling:{r3:{passed:true}}});
  expect(poi.coupling.r3.multipleH1).toBeLessThanOrEqual(1.5);
 });
 it('Pin 637: in M5-ATR weit (über 4), in H1-ATR nah (unter 1,5)',()=>{
  const {r3}=coupleR3('pin637').poi.coupling;
  expect(r3.multiple).toBeGreaterThan(4);
  expect(r3.multipleH1).toBeLessThan(1.5);
 });
});

describe('R3-Grenze je Instrument',()=>{
 it('ohne Grenze für das Instrument wird nur gemessen: das 20 $ tiefere Paar koppelt an 4.190,77',()=>{
  const c=fixture.cases.find(x=>x.key==='pin633');
  const selector=createLiquiditySweepSelector({instrument:'XAUUSD',m5Candles:candles(c.m5),h1Candles:candles(c.h1),d1Candles:candles(c.d1),sessionConfigs:fixture.sessions.XAUUSD});
  const {poi}=lqSweepPoi({instrument:'XAUUSD',poiOptions:{coupling:'causal',maxR3Atr:{GBPUSD:1}},liquiditySweepSelector:selector})(tieferesPaar(c.pair,20),{entryTime:c.entryTime});
  expect(poi).toMatchObject({lsPrice:4190.77,coupling:{r3:{passed:true}}});
 });
});
