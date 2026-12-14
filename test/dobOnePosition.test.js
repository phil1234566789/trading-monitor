import {describe,it,expect} from 'vitest';
import {createDobAlarmPositionGate,dobAlarmPositionEnd,dobRowsGuardrailReasons,dobOpenPositionBlocked,dobRowPositionEnd,dobPositionEnds,DOB_OPEN_POSITION_REASON} from '../src/dobOnePosition.js';
import {DOB_RAW_CONFIG} from '../src/dobChartPositions.js';
import {dobGuardrailsFromRow} from '../src/dobGuardrails.js';

// Spec (Philip): Lauf dob-setup-v4, Gold-Short 12.11.2026. Der Entry 06:41 zählt nicht, weil die Position vom Entry 06:08 noch läuft
// (Win erst 07:54) und ihr Ausgang um 06:41 nicht bekannt ist. Zeiten und Preise aus dob_trade_setups.
const row=(entry_time,exit_time,extra={})=>({instrument:'XAUUSD',run_id:'dob-setup-v4',direction:'short',entry_time,exit_time,features:{},...extra});
const e0608=row(1794460080,1794466440,{entry_price:3976.63,stop_price:3983.27,outcome:'success'});
const e0641=row(1794462060,1794462720,{entry_price:3974.54,stop_price:3979.3,outcome:'loss'});
const e1409=row(1794488940,1794489900,{entry_price:3938,stop_price:3948.35,outcome:'success'});
const reasons=(rows,config=DOB_RAW_CONFIG,options)=>{const m=dobRowsGuardrailReasons(config,rows,options);return rows.map(r=>m.get(r));};

describe('eine Position gleichzeitig',()=>{
 it('Gold-Short 12.11.: 06:41 gesperrt, 06:08 bleibt, 14:09 nach Ende der Position zählt',()=>
  expect(reasons([e1409,e0641,e0608])).toEqual([null,DOB_OPEN_POSITION_REASON,null]));
 it('Entry genau am Ausgang der Position zählt, eine offene Position sperrt alles danach',()=>{
  expect(reasons([e0608,row(1794466440,1794470000)])).toEqual([null,null]);
  expect(reasons([row(100,null),row(200,300),row(9e9,null)])).toEqual([null,DOB_OPEN_POSITION_REASON,DOB_OPEN_POSITION_REASON]);
 });
 it('Ausgang unknown (Kerzenlücke) sperrt nichts',()=>
  expect(reasons([row(100,null,{outcome:'unknown'}),row(200,300)])).toEqual([null,null]));
 it('ein gesperrter Entry öffnet keine Position',()=>{
  // 06:41 wird gesperrt; ein Entry nach dem Ende von 06:08, aber vor dem Ausgang von 06:41 gäbe es nur, wenn 06:41 zählte.
  const late=row(1794466500,1794467000),long41=row(1794462060,1794470000);
  expect(reasons([e0608,long41,late])).toEqual([null,DOB_OPEN_POSITION_REASON,null]);
  // Von der Konfig gesperrt (Sperrzeit 06:00–07:00 Berlin): 06:08 öffnet nichts, 06:41 trägt seinen eigenen Konfig-Grund.
  const cfg=dobGuardrailsFromRow({entry_windows:[{from:360,to:420,action:'block'}]});
  expect(reasons([e0608,e0641,row(1794463260,1794464000)],cfg)).toEqual(['blockedEntryHour','blockedEntryHour',null]);
 });
 it('die Gegenrichtung sperrt mit, eine andere POI-Familie oder ein anderes Instrument nicht',()=>{
  const at=extra=>reasons([e0608,row(1794462060,1794462720,extra)])[1];
  expect(at({direction:'long'})).toBe(DOB_OPEN_POSITION_REASON);
  expect(at({run_id:'dob-lq-sweep-v3d'})).toBeNull();
  expect(at({instrument:'GBPUSD'})).toBeNull();
  expect(reasons([e0608,row(1794462060,1794462720,{direction:'long'})],DOB_RAW_CONFIG,{sameDirection:true})[1]).toBeNull();
 });
 it('gleiche Entry-Minute: der erste der Eingabe zählt',()=>{
  const a={entryTime:1,endTime:5,key:'x'},b={entryTime:1,endTime:9,key:'x'};
  expect([...dobOpenPositionBlocked([a,b])]).toEqual([b]);
 });
 it('Positionsende folgt dem Konfig-TP, nicht dem 2R-Ausgang des Laufs',()=>{
  // Long 100, SL 99: 2R nach Minute 1, 3R nach Minute 2, danach zurück auf Entry (BE-Rest) und in den SL.
  const bar=(i,low,high)=>({time:6000+i*60,open:100,high,low,close:100});
  const candles=[bar(0,99.5,102.1),bar(1,100.5,103.1),bar(2,99.9,100.5),bar(3,98.9,100)];
  const pos_end=dobPositionEnds({direction:'long',entryTime:6000,entryPrice:100,stopPrice:99},{candles,dataEnd:9000});
  const r={...row(6000,6060),direction:'long',entry_price:100,stop_price:99,outcome:'success',max_r:3,sl_hit:true,features:{pos_end,be_3_max_r:3,be_3_stopped:true}};
  const cfg=extra=>dobGuardrailsFromRow({default_tp_r:5,...extra});
  expect(dobRowPositionEnd(dobGuardrailsFromRow({default_tp_r:2}),r)).toBe(6060);
  expect(dobRowPositionEnd(dobGuardrailsFromRow({default_tp_r:3}),r)).toBe(6120);
  expect(dobRowPositionEnd(cfg(),r)).toBe(6240);
  expect(dobRowPositionEnd(cfg({partial_at_r:3,partial_pct:50,partial_be:true}),r)).toBe(6180);
  // Zeile ohne pos_end (alter Lauf): Untergrenze 2R-Ausgang.
  expect(dobRowPositionEnd(cfg(),{...r,features:{}})).toBe(6060);
 });
});

// dob-watcher: kein neuer Entry-Alarm, solange die Position des letzten gesendeten Entry-Alarms läuft (gleiche POI-Familie).
describe('eine Position gleichzeitig im dob-watcher',()=>{
 // Montag 16.11.2026 10:00 UTC, Long Entry 100, SL 99 → 1R = 1.
 const t0=Date.UTC(2026,10,16,10,0)/1000,bar=(i,low,high)=>({time:t0+i*60,open:low,close:high,low,high});
 const a={id:'a',direction:'long',entryTime:t0,entryPrice:100,stopPrice:99,swingStopPrice:null,tpR:2,breakevenAtR:null};
 const next=(minutes,extra={})=>({...a,id:'b',entryTime:t0+minutes*60,...extra});
 const quiet=[bar(0,99.5,100.6),bar(1,99.6,100.8),bar(2,99.7,100.9),bar(3,99.8,101)];
 const gate=(candles,last=a)=>createDobAlarmPositionGate(last,{candles,dataEnd:t0+240,instrument:'XAUUSD'});
 it('Position läuft (weder TP noch SL): neuer Entry gesperrt, auch in Gegenrichtung',()=>{
  expect(dobAlarmPositionEnd(a,{candles:quiet,dataEnd:t0+240,instrument:'XAUUSD'})).toBeNull();
  expect(gate(quiet).blocks(next(3))).toBe(true);
  expect(gate(quiet).blocks(next(3,{direction:'short',stopPrice:101}))).toBe(true);
 });
 it('TP der Konfig oder SL erreicht: ab dann zählt der nächste Entry',()=>{
  const win=[bar(0,99.5,100.6),bar(1,100,102.1),bar(2,101,101.5),bar(3,101,101.5)],loss=[bar(0,99.5,100.6),bar(1,98.9,100),bar(2,99,99.5),bar(3,99,99.5)];
  for(const candles of [win,loss]){
   expect(dobAlarmPositionEnd(a,{candles,dataEnd:t0+240,instrument:'XAUUSD'})).toBe(t0+120);
   expect(gate(candles).blocks(next(1))).toBe(true);
   expect(gate(candles).blocks(next(2))).toBe(false);
  }
  // Gehalten wird bis zum Konfig-TP: bei TP 5R läuft dieselbe Position nach 2R weiter.
  expect(gate(win,{...a,tpR:5}).blocks(next(3))).toBe(true);
 });
 it('SL auf Entry nach Teilprofit beendet die Position am Entry',()=>{
  const candles=[bar(0,99.5,100.6),bar(1,100.5,103.1),bar(2,99.9,101),bar(3,100,100.5)],be={...a,tpR:5,breakevenAtR:3};
  expect(gate(candles,be).blocks(next(3))).toBe(false);
  expect(gate(candles,{...a,tpR:5}).blocks(next(3))).toBe(true);
 });
 it('derselbe Alarm sperrt sich nicht selbst, keine vorige Position sperrt nichts, eine uralte auch nicht',()=>{
  expect(gate(quiet).blocks(a)).toBe(false);
  expect(gate(quiet,null).blocks(next(3))).toBe(false);
  expect(gate(quiet,{...a,entryTime:t0-3*86400}).blocks(next(3))).toBe(false);
 });
 it('erst ein protokollierter Alarm öffnet die Position',()=>{
  const g=gate(quiet,null),b=next(1),c={...next(3),id:'c'};
  expect(g.blocks(b)).toBe(false);expect(g.blocks(c)).toBe(false);
  g.opened(b);
  expect(g.blocks(c)).toBe(true);
 });
});
