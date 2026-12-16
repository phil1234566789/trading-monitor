import {describe,expect,it} from 'vitest';
import {detectDoubleOrderBlocks,DOUBLE_ORDER_BLOCK_DEFAULT_OPTIONS} from '../src/chartTechnik/index.ts';
import {load} from './dobFixtures.js';

// Philip (XAU Short 12.11.2026, OB1 05:05): „bei mehreren DOBs, bitte den oberen (bei short) nehmen“, „nicht den unteren“.
// OB2 05:30 (3975,88–3979,88) wird zuerst retestet, OB2 05:25 (3977,96–3983,27) liegt darüber und ist da noch unberührt.
const fixture=load('2026-11-12'),at=hhmm=>Date.parse(`2026-11-12T${hhmm}:00+01:00`)/1000;
const ids=(secondOrderBlock,evaluatedAt=fixture.provenance.query.to)=>{
 const r=detectDoubleOrderBlocks({instrument:'XAUUSD',m5Candles:fixture.candles.m5,m1Candles:fixture.candles.m1,evaluatedAt,options:{retests:true,...(secondOrderBlock?{secondOrderBlock}:{})}});
 return {pairs:r.pairs.map(p=>p.id),retests:r.retests.map(p=>p.id),rejected:r.stats.rearSecondRejected};
};
const upper=`dob:XAUUSD:-1:${at('05:05')}:${at('05:25')}`,lower=`dob:XAUUSD:-1:${at('05:05')}:${at('05:30')}`;

describe('DOB: mehrere OB2 zu einem OB1 (secondOrderBlock)',()=>{
 it("'rear': bei Short zählt nur der obere OB2, der untere fällt heraus",()=>{
  const r=ids('rear');
  expect(r.pairs).toContain(upper);
  expect(r.pairs).not.toContain(lower);
  expect(r.rejected).toBeGreaterThan(0);
 });
 it("'rear' gilt schon beim Retest des unteren OB2 (05:50), bevor der obere berührt ist",()=>{
  expect(ids('all',at('05:51')).retests).toContain(lower);
  expect(ids('rear',at('05:51')).retests).not.toContain(lower);
 });
 it("Standard 'all' führt beide Paare wie bisher",()=>{
  expect(DOUBLE_ORDER_BLOCK_DEFAULT_OPTIONS.secondOrderBlock).toBe('all');
  expect(ids('all').pairs).toEqual(expect.arrayContaining([upper,lower]));
  expect(ids(undefined).pairs).toEqual(ids('all').pairs);
 });
 it('unbekannter Modus wirft',()=>{
  expect(()=>ids('front')).toThrow(RangeError);
 });
});
