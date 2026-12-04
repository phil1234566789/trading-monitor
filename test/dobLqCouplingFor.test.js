import {expect,it} from 'vitest';
import {dobLqCouplingFor,DOB_LQ_LIVE_COUPLING} from '../src/dobPoiType.js';

// Dry-Override des dob-watchers: Body-Feld coupling gilt nur bei dry:true; live entscheidet immer DOB_LQ_LIVE_COUPLING.
it('ohne dry wird coupling ignoriert, mit dry übersteuert es (nur v2/v3)',()=>{
 for(const instrument of Object.keys(DOB_LQ_LIVE_COUPLING)){
  const live=DOB_LQ_LIVE_COUPLING[instrument],other=live==='v3'?'v2':'v3';
  expect(dobLqCouplingFor(instrument,{coupling:other})).toBe(live);
  expect(dobLqCouplingFor(instrument,{dry:false,coupling:other})).toBe(live);
  expect(dobLqCouplingFor(instrument,{dry:true,coupling:other})).toBe(other);
  expect(dobLqCouplingFor(instrument,{dry:true,coupling:'v9'})).toBe(live);
  expect(dobLqCouplingFor(instrument,{dry:true})).toBe(live);
 }
});
