import {it,expect} from 'vitest';
import {evaluateOrderBlockMitigation} from '../src/orderBlockMitigation.js';

const rows=Array.from({length:12},(_,i)=>({time:i*60,open:1.3,close:1.3,
 high:i%4===1?1.311:i%4===2?1.307:1.301,low:i%4===1?1.309:i%4===2?1.305:1.299}));
const ob={dir:-1,startTime:0,recognizedAt:0,top:1.312,bottom:1.299};
it.each(['5m','1h','4h'])('OB timeframe %s does not change the M1 mitigation proof',timeframe=>{
 const orderBlock={...ob,timeframe};
 expect(evaluateOrderBlockMitigation({orderBlock,m1Candles:rows,fromTime:0,evaluatedAt:239}).fvg).toBeNull();
 expect(evaluateOrderBlockMitigation({orderBlock,m1Candles:rows,fromTime:0,evaluatedAt:240})).toMatchObject({
  retest:{candleTime:0,recognizedAt:60,orderBlock:{timeframe}},fvg:{direction:'short',recognizedAt:240}});
});
it('mirrors long mitigation, rejects missing/ignored proof, and recovers repaired history',()=>{
 const longOB={...ob,dir:1,top:3-ob.bottom,bottom:3-ob.top};
 const mirrored=rows.map(c=>({...c,high:3-c.low,low:3-c.high,close:3-c.close}));
 expect(evaluateOrderBlockMitigation({orderBlock:longOB,m1Candles:mirrored,fromTime:0,evaluatedAt:240}).fvg)
  .toMatchObject({direction:'long',recognizedAt:240});
 const progress={};
 expect(evaluateOrderBlockMitigation({orderBlock:ob,m1Candles:rows.filter(c=>c.time!==120),fromTime:0,evaluatedAt:240,progress}).status).toBe('unknown');
 expect(evaluateOrderBlockMitigation({orderBlock:ob,m1Candles:rows,fromTime:0,evaluatedAt:240,progress}).fvg.recognizedAt).toBe(240);
 expect(evaluateOrderBlockMitigation({orderBlock:ob,m1Candles:rows.map(c=>({...c,ignored:true})),fromTime:0,evaluatedAt:720}).retest).toBeNull();
});
