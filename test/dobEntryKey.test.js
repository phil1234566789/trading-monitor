import {expect,it} from 'vitest';
import {uniqueDobTrades} from '../scripts/dobSetupGrid.mjs';

// Ein Entry = ein Trade (Philip): gleiche Richtung, Entry-Zeit und Entry-Preis zählen einmal; es bleibt das Paar mit dem hinteren OB2.
const trade=(id,direction,entryTime,entryPrice,stopPrice)=>({id,direction,entryTime,entryPrice,stopPrice});
it('Long 16.10. 18:14 @ 4.167,41: OB2 15:30 (SL 4.154,68) bleibt, OB2 15:35 (SL 4.156,22) fällt weg',()=>{
 const ob2_1530=trade('…:1792117500:1792157400:a','long',1792174440,4167.41,4154.68),ob2_1535=trade('…:1792117500:1792157700:a','long',1792174440,4167.41,4156.22);
 expect(uniqueDobTrades([ob2_1530,ob2_1535])).toEqual([ob2_1530]);
 expect(uniqueDobTrades([ob2_1535,ob2_1530])).toEqual([ob2_1530]);
});
it('Short 22.09. 15:22 @ 4.335,28: OB2 07:20 (SL 4.347,39, hinterer OB2) bleibt, OB2 14:40 (SL 4.342,68) fällt weg',()=>{
 const ob2_0720=trade('…:1790048400:1790054400:b','short',1790083320,4335.28,4347.39),ob2_1440=trade('…:1790048400:1790080800:b','short',1790083320,4335.28,4342.68);
 expect(uniqueDobTrades([ob2_0720,ob2_1440])).toEqual([ob2_0720]);
 expect(uniqueDobTrades([ob2_1440,ob2_0720])).toEqual([ob2_0720]);
});
it('verschiedene Entries bleiben getrennt',()=>{
 expect(uniqueDobTrades([trade('a','long',1,10,9),trade('b','long',2,10,9),trade('c','short',1,10,11)])).toHaveLength(3);
});
