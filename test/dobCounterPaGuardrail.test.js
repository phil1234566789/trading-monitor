import {describe,it,expect} from 'vitest';
import {dobCounterPa,dobTradeFeatures} from '../src/dobTradeFeatures.js';
import {dobCounterPaBlocked,dobGuardrailReason,dobGuardrailsFromRow,dobGuardrailsToRow,DOB_GUARDRAILS_DEFAULT} from '../src/dobGuardrails.js';

const c=(time,open,high,low,close)=>({time,open,high,low,close});
// Short-Entry um 1500 (Schluss der Kerze 1200): bullischer Hammer bei 900, Morning Star 600–1200.
const m5=[
 c(0,10,10.2,9.8,10.1),c(300,10.1,10.3,9.9,10.2),
 c(600,10,10.1,9,9.1),     // bärisch, großer Körper
 c(900,9.1,9.15,8.5,9.05), // kleiner Körper am Schluss der ersten, langer unterer Docht: bullischer Hammer + Star-Mitte
 c(1200,9.2,10,9.15,9.9),  // bullisch, Schluss über der Mitte der ersten Kerze
 c(1500,9.9,10,9.8,9.85),  // erst nach dem Entry geschlossen, zählt nicht
];

describe('dobCounterPa',()=>{
 it('zählt Muster gegen den Trade je Fenster, Star nur vollständig im Fenster',()=>{
  expect(dobCounterPa(m5,1500,'short')).toEqual({hammer:[0,1,1,1,1],star:[0,0,1,1,1]});
 });
 it('Muster in Trade-Richtung zählen nicht',()=>{
  expect(dobCounterPa(m5,1500,'long')).toEqual({hammer:[0,0,0,0,0],star:[0,0,0,0,0]});
 });
 it('landet in den Trade-Merkmalen',()=>{
  expect(dobTradeFeatures({m5Candles:m5,entryTime:1500,direction:'short'}).counter_pa.star[2]).toBe(1);
 });
});

describe('dobCounterPaBlocked',()=>{
 const features={counter_pa:{hammer:[0,1,1,2,2],star:[0,0,1,1,1]}};
 const cfg=counterPa=>({...DOB_GUARDRAILS_DEFAULT,counterPa});
 it('aus sperrt nie',()=>expect(dobCounterPaBlocked(cfg({enabled:false,window:3,min:{hammer:1,star:1}}),features)).toBe(false));
 it('Hammer ab n im Fenster',()=>{
  expect(dobCounterPaBlocked(cfg({enabled:true,window:2,min:{hammer:1,star:0}}),features)).toBe(true);
  expect(dobCounterPaBlocked(cfg({enabled:true,window:3,min:{hammer:2,star:0}}),features)).toBe(false);
  expect(dobCounterPaBlocked(cfg({enabled:true,window:4,min:{hammer:2,star:0}}),features)).toBe(true);
 });
 it('Star allein, Hammer 0 = aus',()=>{
  expect(dobCounterPaBlocked(cfg({enabled:true,window:2,min:{hammer:0,star:1}}),features)).toBe(false);
  expect(dobCounterPaBlocked(cfg({enabled:true,window:3,min:{hammer:0,star:1}}),features)).toBe(true);
 });
 it('fehlendes Merkmal sperrt nicht, Grund heißt counterPa',()=>{
  const config=cfg({enabled:true,window:5,min:{hammer:1,star:1}});
  expect(dobCounterPaBlocked(config,{})).toBe(false);
  expect(dobGuardrailReason(config,{entryTime:1795000000,features})).toBe('counterPa');
 });
 it('Konfig übersteht Zeile hin und zurück, ungültige Werte fallen auf Default',()=>{
  const counterPa={enabled:true,window:4,min:{hammer:2,star:0}};
  expect(dobGuardrailsFromRow(dobGuardrailsToRow('XAUUSD',{...DOB_GUARDRAILS_DEFAULT,counterPa},'lq_sweep')).counterPa).toEqual(counterPa);
  expect(dobGuardrailsFromRow({...dobGuardrailsToRow('XAUUSD',DOB_GUARDRAILS_DEFAULT,'lq_sweep'),counter_pa:{enabled:true,window:9,min:{hammer:-1}}}).counterPa).toEqual({enabled:true,window:3,min:{hammer:1,star:1}});
 });
});
