// Baut test/fixtures/ls-sweep-selection/ls-dob-coupling.json für die Spec der LS-DOB-Kopplung v3 (Pin 843, Prüffälle XAU 19.11. und
// GBP 20.11. aus dem Pseudochart-Tab „POI ↔ DOB Kopplung“, Pins 844, 632, 633, 636, 638 und R3-Fall 16.10.). Kerzen aus dem Lauf-Cache (.debug/dob-setup), OB-Geometrie aus detectSetupObs.
import {readFileSync,writeFileSync} from 'node:fs';
import {detectSetupObs} from '../src/tradeSetup.js';
import {obMinimum} from '../src/instrumentConfig.js';
import {markIgnoredCandles} from '../src/chartTechnik/index.ts';
import {berlinOffsetMinutes} from '../src/berlinTime.js';

const root=new URL('..',import.meta.url),rd=f=>{const d=JSON.parse(readFileSync(new URL(f,root),'utf8'));return d.rows??d;};
const CASES=[
 {key:'pin843',instrument:'XAUUSD',dir:1,ob1:1794841500,ob2:1794842400,entryTime:1794849720},
 {key:'xau1911',instrument:'XAUUSD',dir:1,ob1:1795056000,ob2:1795068000,entryTime:1795069440},
 {key:'gbp2011',instrument:'GBPUSD',dir:1,ob1:1795161300,ob2:1795168200,entryTime:1795174440},
 // Pin 844: Long 19.11. am TS1.1 #55608 (LS-Reaktion unknown/innerTrendUnknown), darf kein LQ-Sweep-DOB werden.
 {key:'pin844',instrument:'XAUUSD',dir:-1,ob1:1795060800,ob2:1795064700,entryTime:1795080780},
 // Pin 632: Short 30.10., Sweep 06:25 der OB-Kante 4.004,92 (OB 03:45, ohne Ursprungsfraktal) gehört zur Abwärts-Range.
 {key:'pin632',instrument:'XAUUSD',dir:1,ob1:1793339700,ob2:1793351100,entryTime:1793352180},
 // Pin 636: Short 14.10., Sweep 04:55 (LS 4.166,41) durch Regel A OUT (Gegen-FVG zwischen Touch und Extrem).
 {key:'pin636',instrument:'XAUUSD',dir:1,ob1:1791954300,ob2:1791958800,entryTime:1791966060},
 // R3-Filter (Philip): XAU Short 16.10. 19:03, LS 4.196,75 mit 5,5 ATR Abstand zu OB2 darf nicht koppeln; Mustertrades 633/638 bleiben.
 {key:'r3far1610',instrument:'XAUUSD',dir:1,ob1:1792168200,ob2:1792169100,entryTime:1792170180},
 {key:'pin633',instrument:'XAUUSD',dir:1,ob1:1792147500,ob2:1792150200,entryTime:1792154280},
 {key:'pin638',instrument:'XAUUSD',dir:1,ob1:1789449600,ob2:1789450200,entryTime:1789451460},
 // Pin 637: Short 22.09. 04:42 (Asia), R3 4,79 M5-ATR aber 1,21 H1-ATR – bleibt mit der H1-Grenze 1,5.
 {key:'pin637',instrument:'XAUUSD',dir:1,ob1:1790039400,ob2:1790041200,entryTime:1790044920},
];
const row=c=>[c.time,c.open,c.high,c.low,c.close],sessions={},cases=[];
for(const c of CASES){
 const s=sessions[c.instrument]??=rd(`.debug/dob-setup/sessions-v2-${c.instrument}.json`);
 const m5=rd(`.debug/dob-setup/ts11/candles-${c.instrument}-m5.json`),h1=rd(`.debug/dob-setup/candles-${c.instrument}-1h.json`);
 const d1=rd(`.debug/dob-setup/ts11/candles-${c.instrument}-1D.json`);
 const obs=detectSetupObs(markIgnoredCandles(m5,s.map(x=>({...x,instrument:c.instrument})),t=>berlinOffsetMinutes(t*1000)),obMinimum(c.instrument,'5m'));
 const ob=t=>{const o=obs.find(o=>o.dir===-c.dir&&o.startTime===t);if(!o)throw new Error(`${c.key}: kein OB ${t}`);return {startTime:o.startTime,top:o.top,bottom:o.bottom};};
 const end=c.entryTime+3600;
 cases.push({...c,pair:{direction:c.dir===1?'short':'long',firstOrderBlock:ob(c.ob1),secondOrderBlock:{...ob(c.ob2),recognizedAt:c.ob2+600},recognizedAt:c.entryTime},
  m5:m5.filter(x=>x.time>=c.ob1-20*86400&&x.time<end).map(row),h1:h1.filter(x=>x.time>=c.ob1-110*86400&&x.time<end).map(row),
  d1:d1.filter(x=>x.time<end).map(row)});
}
writeFileSync(new URL('test/fixtures/ls-sweep-selection/ls-dob-coupling.json',root),JSON.stringify({sessions,cases}));
for(const c of cases)console.log(c.key,JSON.stringify(c.pair));
