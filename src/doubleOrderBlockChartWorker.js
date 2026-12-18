import {detectDoubleOrderBlocks,dobLiveWindowStart,untouchedOlderOrderBlocks} from './chartTechnik/index.ts';
self.onmessage=({data})=>{
  try {self.postMessage({result:detectDoubleOrderBlocks({...data,
    olderOrderBlocks:untouchedOlderOrderBlocks(data).zu(dobLiveWindowStart(data.m1Candles,data.instrument,data.evaluatedAt))})});}
  catch(error){self.postMessage({error:error.message||'DOB-Auswertung fehlgeschlagen.'});}
};
