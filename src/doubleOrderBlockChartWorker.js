import {detectDoubleOrderBlocks} from './chartTechnik/index.ts';
self.onmessage=({data})=>{
  try {self.postMessage({result:detectDoubleOrderBlocks(data)});}
  catch(error){self.postMessage({error:error.message||'DOB-Auswertung fehlgeschlagen.'});}
};
