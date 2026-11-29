import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {createLiquiditySweepSelector} from '../src/liquiditySweepSelection.js';
import {lqSweepPoi} from '../src/dobLqSweepPoi.js';
import {DOB_LQ_R3_MAX_H1_ATR} from '../src/dobLqSweepCoupling.js';
import {slimCouplingCandidates,cachedCouplingSelector} from '../src/dobLqCouplingCache.js';

// Paritätswächter Lauf ↔ Live: der dob-watcher koppelt über gespeicherte Kandidatenlisten (dob_ls_selections, JSON-Rundreise), der
// Lauf über den vollen LQ-Algo. Für jeden Prüffall der v3-Spec (Mustertrades, R1–R6, R3, Regel A) muss derselbe POI herauskommen.
const fixture=JSON.parse(readFileSync(new URL('fixtures/ls-sweep-selection/ls-dob-coupling.json',import.meta.url),'utf8'));
const candles=rows=>rows.map(([time,open,high,low,close])=>({time,open,high,low,close}));
const poiOptions={match:'adjacent',coupling:'causal',maxR3Atr:DOB_LQ_R3_MAX_H1_ATR};

describe('Kopplungs-Cache des dob-watchers (v3)',()=>{
 for(const c of fixture.cases)it(`${c.key}: gecachter POI = POI des Laufs`,()=>{
  const m5=candles(c.m5),select=createLiquiditySweepSelector({instrument:c.instrument,m5Candles:m5,h1Candles:candles(c.h1),d1Candles:candles(c.d1),
   sessionConfigs:fixture.sessions[c.instrument]});
  const run=lqSweepPoi({instrument:c.instrument,poiOptions,tradeSetups:[],tradeSetupRows:[],liquiditySweepSelector:select})(c.pair,{entryTime:c.entryTime});
  const store=new Map();
  const live=()=>{const cached=cachedCouplingSelector({lookup:(dir,before)=>store.get(`${dir}:${before}`),m5Clean:m5});
   return {cached,result:lqSweepPoi({instrument:c.instrument,poiOptions,tradeSetups:[],tradeSetupRows:[],liquiditySweepSelector:cached})(c.pair,{entryTime:c.entryTime})};};
  // Erster Durchlauf ohne Cache: kein POI, der fehlende Schlüssel wird gemeldet (Watcher baut dann den LQ-Algo).
  const first=live();
  expect(first.result.poi).toBeNull();
  expect([...first.cached.missing]).toEqual([`${c.pair.direction==='short'?1:-1}:${c.pair.firstOrderBlock.startTime}`]);
  for(const key of first.cached.missing){const [dir,before]=key.split(':').map(Number);
   store.set(key,JSON.parse(JSON.stringify(slimCouplingCandidates(select,{dir,before}))));}
  const second=live();
  expect(second.cached.missing.size).toBe(0);
  expect(second.result.reason).toBe(run.reason);
  expect(second.result.poi).toEqual(run.poi);
 });
});
