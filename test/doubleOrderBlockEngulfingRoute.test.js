import {describe,expect,it} from 'vitest';
import {detectDoubleOrderBlocks} from '../src/chartTechnik/index.ts';
import {load} from './dobFixtures.js';
import {doubleOrderBlockPinSnapshot} from '../src/doubleOrderBlockPin.js';

// Route d (Trade-Setup 3.0): Die M1-Engulfing am OB2 ist der Entry und bestätigt OB2. Von Philip geflaggter XAU Short 12.11.2026:
// OB1 05:05, OB2 05:25, Engulfing 06:07 (Schluss 06:08 bei 3976,63); die M1-FVG, die das a/b-Paar erst entstehen lässt, ist 06:13 fertig.
const at=(day,hhmm)=>Date.parse(`${day}T${hhmm}:00+01:00`)/1000;
const detect=(day,hhmm,options)=>{
 const f=load(day);
 return detectDoubleOrderBlocks({instrument:'XAUUSD',m5Candles:f.candles.m5,m1Candles:f.candles.m1,evaluatedAt:hhmm?at(day,hhmm):f.provenance.query.to,options});
};
const D='2026-11-12',on={engulfingRoute:true},muster=`dob:XAUUSD:-1:${at(D,'05:05')}:${at(D,'05:25')}`;
const pair=(day,hhmm,id,options=on)=>detect(day,hhmm,options).pairs.find(p=>p.id===id);

describe('DOB Route d: Engulfing am OB2 (engulfingRoute)',()=>{
 it('Mustertrade: Paar entsteht am Schluss der Engulfing, ohne M1-FVG an OB2',()=>{
  expect(pair(D,'06:07',muster)).toBeUndefined();
  const p=pair(D,'06:08',muster);
  expect(p.recognizedAt).toBe(at(D,'06:08'));
  expect(p.secondReaction).toBeNull();
  expect(Object.keys(p.entries)).toEqual(['d']);
  expect(p.entries.d).toMatchObject({status:'ready',entryTime:at(D,'06:08'),entryPrice:3976.63,stopPrice:3983.27,confirmationCandleTime:at(D,'06:07')});
  // Ohne die Route gibt es das Paar zu diesem Zeitpunkt nicht.
  expect(pair(D,'06:08',muster,{})).toBeUndefined();
 });
 it('ein Paar nur mit Route d ist anpinnbar (gültiger Pin-Kontext)',()=>{
  const t=at(D,'06:08'),bounds={from:t-3600,through:t,count:12};
  expect(()=>doubleOrderBlockPinSnapshot(pair(D,'06:08',muster),{symbol:'XAUUSD',currentBar:'1m',replayUntil:t,evaluatedAt:t,coverage:{m5:bounds,m1:bounds}})).not.toThrow();
 });
 it('OB1-Hold wird bis zur Engulfing geprüft, nicht bis zur FVG von OB2',()=>{
  expect(pair(D,'06:08',muster).firstRetestHold).toMatchObject({status:'passed',checkedThrough:at(D,'06:08')});
 });
 it('kommt die M1-FVG später, trägt dasselbe Paar a/b und d und bleibt ab der Engulfing sichtbar',()=>{
  const p=pair(D,'06:13',muster);
  expect(p.recognizedAt).toBe(at(D,'06:08'));
  expect(p.entries.a).toMatchObject({status:'ready',entryTime:at(D,'06:13'),entryPrice:3974.06});
  expect(p.entries.d).toMatchObject({entryTime:at(D,'06:08'),entryPrice:3976.63,stopPrice:3983.27});
  expect(pair(D,null,muster).entries.d.outcome.status).toBe('success');
 });
 it('XAU Short 12.11. 06:41: OB1 05:25, OB2 06:10, Entry 3974,54, SL 3979,30',()=>{
  const p=pair(D,'06:41',`dob:XAUUSD:-1:${at(D,'05:25')}:${at(D,'06:10')}`);
  expect(p.entries.d).toMatchObject({entryTime:at(D,'06:41'),entryPrice:3974.54,stopPrice:3979.3});
  expect(p.entries.a).toBeUndefined();
 });
 it('kein Entry-Fenster 22–02 Uhr: XAU Long 04.11. Entry 22:32 zählt',()=>{
  const day='2026-11-04',p=pair(day,null,`dob:XAUUSD:1:${at(day,'21:00')}:${at(day,'21:55')}`);
  expect(p.entries.d).toMatchObject({entryTime:at(day,'22:32'),entryPrice:4060.83,stopPrice:4057.37});
 });
 it('Standard aus: a/b-Paare unverändert, keine Route d',()=>{
  const off=detect(D,null,{}),ein=detect(D,null,on),ohneD=p=>{const {d,...entries}=p.entries;return {...p,entries};};
  expect(off.pairs.some(p=>p.entries.d)).toBe(false);
  // Mit der Route bleiben die a/b-Paare erhalten; nur recognizedAt rückt bei früherer Engulfing vor.
  for(const p of off.pairs)expect({...ohneD(ein.pairs.find(q=>q.id===p.id)),recognizedAt:p.recognizedAt}).toEqual(p);
  expect(ein.stats).toEqual(off.stats);
 });
});
