import {describe,expect,it} from 'vitest';
import {renderDobTrade} from '../src/dobTradeRendering.js';
import {ScalePrimitive} from '../src/scaleRendering.js';

// R-Skala im DOB-Detail: an der letzten (Replay-)Kerze statt am Entry, Labels rechts im freien Bereich.
const row={id:'x',instrument:'XAUUSD',direction:'long',entry_time:1778118000,entry_price:4696.04,stop_price:4693.79,target_price:4700.54,
 exit_time:1778118600,outcome:'success',first_ob_start:1778115900,poi_kind:'ob_h1',features:{}};
const candles=Array.from({length:100},(_,i)=>({time:1778110000+i*300,open:4696,high:4700,low:4692,close:4697}));
const scaleOf=(c,opts={scaleAtLastCandle:true})=>{const attached=[];renderDobTrade({attachPrimitive:p=>attached.push(p),detachPrimitive:()=>{}},row,[],c,'5m',undefined,opts);
 return attached.find(p=>p instanceof ScalePrimitive)._scale;};

describe('DOB-Detail R-Skala',()=>{
 it('steht an der letzten Kerze, Striche nach links',()=>{
  const scale=scaleOf(candles);
  expect(scale.startTime).toBe(candles.at(-1).time);
  expect(scale.side).toBe(-1);
 });
 it('wandert mit dem Replay-Stand, Stufenpreise bleiben',()=>{
  const full=scaleOf(candles),clipped=scaleOf(candles.slice(0,60));
  expect(clipped.startTime).toBe(candles[59].time);
  expect(clipped.startTime).not.toBe(row.entry_time);
  expect(clipped.levels).toEqual(full.levels);
 });
 // Chart-Debugger (DobEntryM1Section) ruft ohne Option: Skala bleibt am Entry.
 it('ohne Option bleibt sie am Entry',()=>{
  const scale=scaleOf(candles,{});
  expect(scale.startTime).toBe(row.entry_time);
  expect(scale.side).toBe(1);
 });
});
