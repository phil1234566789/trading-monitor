import {expect,it} from 'vitest';
import {dobModelRunIds,missingDobModelTrades} from '../src/dobTradeStatistics.js';
const row={id:'r1',instrument:'GBPUSD',direction:'short',entry_time:1000,entry_price:1.31553};
const pin=(over={})=>({id:1,pinType:'model',dobTradeContext:{run_id:'dob-lq-sweep-gbpusd-v1',instrument:'GBPUSD',direction:'short',entry_time:1000,entry_price:1.31553},...over});
it('reports a model trade only when its POI type run in range lost it',()=>{
 expect(missingDobModelTrades([pin()],[row],{poiType:'lq_sweep'})).toEqual([]);
 expect(missingDobModelTrades([pin()],[],{poiType:'lq_sweep'})).toHaveLength(1);
 expect(missingDobModelTrades([pin()],[{...row,entry_time:1060}],{poiType:'lq_sweep'})).toHaveLength(1);
 expect(missingDobModelTrades([pin()],[],{poiType:'htf_ob'})).toEqual([]);
 expect(missingDobModelTrades([pin()],[],{poiType:'lq_sweep',fromSec:2000})).toEqual([]);
 expect(missingDobModelTrades([pin({pinType:'observation'})],[],{poiType:'lq_sweep'})).toEqual([]);
});
it('ignores model trades after the end of a run that stops early',()=>{
 expect(missingDobModelTrades([pin()],[],{poiType:'lq_sweep',toSec:1000})).toEqual([]);
 expect(missingDobModelTrades([pin()],[],{poiType:'lq_sweep',toSec:1001})).toHaveLength(1);
});
// Läufe wie in scripts/dobTradeSetupsFill.mjs: v1–v4 LS-Reaktion (ohne ts3 'lq'), v5–v11 Trade-Setup 3.0 LQ-Sweep; v12 erbt per Spread.
const runs={'dob-setup-v4':{ts3:true,sort:4},'dob-lq-sweep-v1':{sort:11},'dob-lq-sweep-v4':{sort:17},
 'dob-lq-sweep-v5':{ts3:'lq',sort:18},'dob-lq-sweep-v8b':{ts3:'lq',sort:21},'dob-lq-sweep-v10':{ts3:'lq',sort:23}};
runs['dob-lq-sweep-v11']={...runs['dob-lq-sweep-v10'],sort:24};
runs['dob-lq-sweep-v12']={...runs['dob-lq-sweep-v11'],sort:25};
it('a later LQ sweep run checks the model trades of all earlier runs of its family without a list',()=>{
 expect(dobModelRunIds(runs,'dob-lq-sweep-v12')).toEqual(['dob-lq-sweep-v5','dob-lq-sweep-v8b','dob-lq-sweep-v10','dob-lq-sweep-v11','dob-lq-sweep-v12']);
});
it('skips the old LS reaction setup and runs newer than the calculated one',()=>{
 const ids=dobModelRunIds(runs,'dob-lq-sweep-v10');
 for(const id of ['dob-setup-v4','dob-lq-sweep-v1','dob-lq-sweep-v4','dob-lq-sweep-v11','dob-lq-sweep-v12'])expect(ids).not.toContain(id);
});
