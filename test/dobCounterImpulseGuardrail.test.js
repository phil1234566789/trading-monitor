import {describe,expect,it} from 'vitest';
import {DOB_GUARDRAILS_DEFAULT,dobCounterImpulseBlocked,dobGuardrailsFromRow,dobGuardrailsToRow,dobRowGuardrailReason} from '../src/dobGuardrails.js';
import {dobMaxDrawdown} from '../src/dobTradeStatistics.js';

const ci=(distH1Atr,intermediatePivotsP5=0)=>({counter_impulse:{distH1Atr,intermediatePivotsP5}});
const on=(atr,noPivot=true)=>({...DOB_GUARDRAILS_DEFAULT,counterImpulse:{enabled:true,atr,noPivot}});

describe('Gegenimpuls-Sperre',()=>{
 it('Default aus: sperrt nie',()=>expect(dobCounterImpulseBlocked(DOB_GUARDRAILS_DEFAULT,ci(9))).toBe(false));
 it('Schwelle inklusive, Zwischen-Pivot nur mit noPivot entscheidend',()=>{
  expect(dobCounterImpulseBlocked(on(1.4),ci(1.42))).toBe(true);
  expect(dobCounterImpulseBlocked(on(1.5),ci(1.42))).toBe(false);
  expect(dobCounterImpulseBlocked(on(1.4),ci(1.42,1))).toBe(false);
  expect(dobCounterImpulseBlocked(on(1.4,false),ci(1.42,1))).toBe(true);
 });
 it('fehlendes Merkmal (ältere Läufe, Watcher) und keine Gegenbewegung sperren nicht',()=>{
  expect(dobCounterImpulseBlocked(on(0.1),{})).toBe(false);
  expect(dobCounterImpulseBlocked(on(0.1),{counter_impulse:null})).toBe(false);
 });
 it('Grund im Gesamturteil',()=>expect(dobRowGuardrailReason(on(1.4),{entry_time:1792158420,features:ci(1.42)})).toBe('counterImpulse'));
 it('DB-Rundweg, null-Spalte = Default aus',()=>{
  expect(dobGuardrailsFromRow({counter_impulse:null}).counterImpulse).toEqual({enabled:false,atr:2,noPivot:true});
  expect(dobGuardrailsFromRow(dobGuardrailsToRow('XAUUSD',on(1.4,false),'lq_sweep')).counterImpulse).toEqual({enabled:true,atr:1.4,noPivot:false});
 });
});
describe('dobMaxDrawdown',()=>{
 it('Peak bis Tal in Entry-Reihenfolge, Start bei 0',()=>
  expect(dobMaxDrawdown([{time:3,r:-1},{time:1,r:2},{time:2,r:-1},{time:4,r:-1},{time:5,r:2}])).toBe(3));
});
