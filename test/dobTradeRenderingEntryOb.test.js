import {describe,expect,it} from 'vitest';
import {renderDobTrade} from '../src/dobTradeRendering.js';
import {OrderBlockPrimitive} from '../src/orderBlocks.js';

// Gold Long 21.04.2026, Entry 13:06 (LQ-Sweep): OB2 10:15, eingestiegen am neuen M5-OB 12:50.
const OB2=1776759300,ENTRY_OB=1776768600,ENTRY=1776769560;
const row={id:'x',instrument:'XAUUSD',direction:'long',entry_time:ENTRY,entry_price:4788.49,stop_price:4785.42,target_price:4794.63,exit_time:1776769740,
 outcome:'loss',first_ob_start:1776755100,second_ob_start:OB2,poi_kind:'ts11',features:{poi_ls_price:4770,poi_ls_pivot_time:1776750000,poi_ls_touched_time:1776754000,
  entry_ob:{start_time:ENTRY_OB,top:4787.78,bottom:4785.42}}};
const candles=Array.from({length:100},(_,i)=>({time:1776747600+i*300,open:4785,high:4790,low:4780,close:4785}));
const boxes=r=>{const attached=[];renderDobTrade({attachPrimitive:p=>attached.push(p),detachPrimitive:()=>{}},r,[],candles,'5m');
 return attached.filter(p=>p instanceof OrderBlockPrimitive);};

describe('Entry-OB im Chart',()=>{
 it('neuer OB nach OB2: eine beschriftete Box bis zum Entry',()=>{
  const found=boxes(row);
  expect(found.map(b=>b._options.label)).toEqual(['Entry-OB 12:50']);
  expect(found[0]._zone).toMatchObject({startTime:ENTRY_OB,endTime:ENTRY,top:4787.78,bottom:4785.42});
 });
 it('Beschriftung sitzt auf der SL-Seite: Long unter der Box, Short darüber',()=>{
  expect(boxes(row)[0]._options.labelEdge).toBe('top'); // flache Box: labelEdge nennt die Gegenkante
  expect(boxes({...row,direction:'short'})[0]._options.labelEdge).toBe('bottom');
 });
 it('Entry an OB2: keine zweite Box',()=>{
  expect(boxes({...row,features:{...row.features,entry_ob:{start_time:OB2,top:4781.68,bottom:4774.63}}})).toEqual([]);
 });
 it('älterer Lauf ohne das Feld: keine Box',()=>{
  expect(boxes({...row,features:{...row.features,entry_ob:undefined}})).toEqual([]);
 });
});
