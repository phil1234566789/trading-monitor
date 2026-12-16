import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {detectDoubleOrderBlocks} from '../src/chartTechnik/index.ts';
import {DOB_ENTRY_M1_CASES,dobEntryM1Window,dobEntryM1Display,dobEntryM1CaseOf,dobEntryM1LeadOf,dobEntryM1Zones} from '../src/dobEntryM1Cases.js';

describe('DOB-Entry-M1-Fälle',()=>{
 it('15 eindeutige v3-Trades: 10 Losses inkl. 28.08. 15:38 Short, 5 Wins',()=>{
  expect(new Set(DOB_ENTRY_M1_CASES.map(c=>c.id)).size).toBe(20);
  expect(DOB_ENTRY_M1_CASES.filter(c=>c.kind==='loss')).toHaveLength(10);
  expect(DOB_ENTRY_M1_CASES.filter(c=>c.kind==='win')).toHaveLength(10);
  expect(DOB_ENTRY_M1_CASES.every(c=>c.id.startsWith('dob-setup-v3:dob:XAUUSD:'))).toBe(true);
  expect(DOB_ENTRY_M1_CASES.find(c=>c.label==='28.08. 15:38 Short b').kind).toBe('loss');
 });
 it('Fenster: Default ab OB1 − 1 h bis Ausgang, Ladebereich deckt OB1 ab',()=>{
  const row={entry_time:10_000,exit_time:12_000,first_ob_start:5_000};
  const w=dobEntryM1Window(row,'loss');
  expect(w.view).toEqual({from:1_400,to:12_000+3*3600});
  expect(w.loadTo).toBe(12_000+3*3600);
  expect(w.count['1m']*60).toBeGreaterThanOrEqual(w.loadTo-(5_000-7_200));
  expect(dobEntryM1Window(row,'loss','bogus').view.from).toBe(1_400);
 });
 it('Vorlauf 3/6/12/24 h vor Entry, Ladebereich wächst mit',()=>{
  const row={entry_time:200_000,exit_time:201_000,first_ob_start:199_000};
  for(const h of [3,6,12,24]){
   const w=dobEntryM1Window(row,'loss',h+'h');
   expect(w.view.from).toBe(200_000-h*3600);
   expect(w.count['1m']*60).toBeGreaterThanOrEqual(w.view.to-w.view.from);
  }
  expect(dobEntryM1LeadOf('24h')).toBe('24h');
  expect(dobEntryM1LeadOf(undefined)).toBe('ob1');
 });
 it('Win: Fenster und TP bis 5R, Loss bleibt beim gespeicherten Ausgang',()=>{
  const row={instrument:'XAUUSD',direction:'long',entry_time:600_000,entry_price:4000,stop_price:3998,target_price:4004,exit_time:600_600,first_ob_start:599_000};
  expect(dobEntryM1Window(row,'win').view.to).toBe(600_000+5*24*3600+3*3600);
  // 5R = 4010: erst die M1-Kerze 600_000+1200 erreicht es.
  const m1=Array.from({length:40},(_,i)=>({time:600_000+i*60,open:4001,high:i===20?4011:4005,low:3999,close:4002}));
  const d=dobEntryM1Display(row,'win',m1,dobEntryM1Window(row,'win','ob1','15m'));
  expect(d).toMatchObject({targetLabel:'TP 5R',row:{target_price:4010,exit_time:600_000+1260},view:{to:600_000+1260+900}});
  expect(dobEntryM1Display(row,'loss',m1,dobEntryM1Window(row,'loss')).row).toBe(row);
 });
 it('Kürzel L1–L10 / W1–W10, per Kürzel oder ID auffindbar',()=>{
  expect(DOB_ENTRY_M1_CASES.map(c=>c.code)).toEqual([...Array.from({length:10},(_,i)=>'L'+(i+1)),...Array.from({length:10},(_,i)=>'W'+(i+1))]);
  expect(dobEntryM1CaseOf('L2').label).toBe('10.02. 10:23 Long a');
  expect(dobEntryM1CaseOf(DOB_ENTRY_M1_CASES[14].id).code).toBe('W5');
  expect(dobEntryM1CaseOf('W10').label).toBe('04.11. 20:51 Long b');
  expect(dobEntryM1CaseOf('X9')).toBeNull();
 });
});

describe('dobEntryM1Zones',()=>{
 const load=name=>JSON.parse(readFileSync(new URL(`./fixtures/dob-native/${name}.json`,import.meta.url),'utf8'));
 const {candles:{m5,m1},provenance}=load(load('references').days[0]);
 const [pair]=detectDoubleOrderBlocks({instrument:'XAUUSD',m5Candles:m5,m1Candles:m1,evaluatedAt:provenance.query.to}).pairs;
 const row={instrument:'XAUUSD',direction:pair.firstOrderBlock.dir===1?'long':'short',exit_time:provenance.query.to,
  first_ob_start:pair.firstOrderBlock.startTime,second_ob_start:pair.secondOrderBlock.startTime};

 it('findet OB1 und OB2 wie der Detektor',()=>{
  const zones=dobEntryM1Zones(row,m5,m1);
  expect(zones.map(z=>[z.label,z.zone?.startTime,z.zone?.top,z.zone?.bottom])).toEqual(
   [['OB1',pair.firstOrderBlock],['OB2',pair.secondOrderBlock]].map(([l,o])=>[l,o.startTime,o.top,o.bottom]));
 });
 it('Gegenrichtung: keine Zone',()=>{
  const direction=row.direction==='long'?'short':'long';
  expect(dobEntryM1Zones({...row,direction},m5,m1).map(z=>z.zone)).toEqual([null,null]);
 });
});
