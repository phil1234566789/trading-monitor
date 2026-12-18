import {doubleOrderBlocksWithOlder} from './doubleOrderBlockInput.js';
self.onmessage=({data})=>{
  try {self.postMessage({result:doubleOrderBlocksWithOlder(data)});}
  catch(error){self.postMessage({error:error.message||'DOB-Auswertung fehlgeschlagen.'});}
};
