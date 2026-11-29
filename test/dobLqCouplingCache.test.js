import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {createLiquiditySweepSelector,lsReactionCandidateVerdict} from '../src/liquiditySweepSelection.js';
import {lqSweepPoi} from '../src/dobLqSweepPoi.js';
import {DOB_LQ_R3_MAX_H1_ATR} from '../src/dobLqSweepCoupling.js';
import {slimCouplingCandidates,cachedCouplingSelector,couplingListDue,DOB_LQ_COUPLING_FINAL_SECONDS,pendingCouplingVerdicts,applyCouplingVerdict,slimVerdict} from '../src/dobLqCouplingCache.js';

// Paritätswächter Lauf ↔ Live: der dob-watcher koppelt über gespeicherte Kandidatenlisten (dob_ls_selections, JSON-Rundreise), der
// Lauf über den vollen LQ-Algo. Für jeden Prüffall der v3-Spec (Mustertrades, R1–R6, R3, Regel A) muss derselbe POI herauskommen,
// auch wenn die Liste live nur mit Kerzen bis kurz nach OB1 gebaut wurde und R1 (Extrem bis zum Entry gehalten) erst später entscheidet.
const fixture=JSON.parse(readFileSync(new URL('fixtures/ls-sweep-selection/ls-dob-coupling.json',import.meta.url),'utf8'));
const candles=rows=>rows.map(([time,open,high,low,close])=>({time,open,high,low,close}));
const poiOptions={match:'adjacent',coupling:'causal',maxR3Atr:DOB_LQ_R3_MAX_H1_ATR};
const selectorOf=(c,cut=Infinity)=>createLiquiditySweepSelector({instrument:c.instrument,m5Candles:candles(c.m5).filter(x=>x.time+300<=cut),
 h1Candles:candles(c.h1).filter(x=>x.time+3600<=cut),d1Candles:candles(c.d1).filter(x=>x.time+86400<=cut),sessionConfigs:fixture.sessions[c.instrument]});
const poiOf=(c,selector)=>lqSweepPoi({instrument:c.instrument,poiOptions,tradeSetups:[],tradeSetupRows:[],liquiditySweepSelector:selector})(c.pair,{entryTime:c.entryTime});

describe('Kopplungs-Cache des dob-watchers (v3)',()=>{
 for(const c of fixture.cases)it(`${c.key}: gecachter POI = POI des Laufs`,()=>{
  const select=selectorOf(c),run=poiOf(c,select),store=new Map(),m5=candles(c.m5);
  const live=()=>{const cached=cachedCouplingSelector({lookup:(dir,before)=>store.get(`${dir}:${before}`),m5Clean:m5});return {cached,result:poiOf(c,cached)};};
  // Erster Durchlauf ohne Cache: kein POI, der gefragte Schlüssel ist fällig (Watcher baut dann den LQ-Algo).
  const first=live(),key=`${c.pair.direction==='short'?1:-1}:${c.pair.firstOrderBlock.startTime}`;
  expect(first.result.poi).toBeNull();
  expect([...first.cached.asked]).toEqual([key]);
  const [dir,before]=key.split(':').map(Number);
  store.set(key,JSON.parse(JSON.stringify(slimCouplingCandidates(select,{dir,before}))));
  const second=live();
  expect(second.result.reason).toBe(run.reason);
  expect(second.result.poi).toEqual(run.poi);
 });
 // Liste mit Kerzen bis OB1 + 10 min bzw. + Endgültig-Grenze gebaut, gegen die vollen M5 ausgewertet (frisches R1 aus dem Live-Fenster).
 for(const cutAfter of [600,DOB_LQ_COUPLING_FINAL_SECONDS])for(const c of fixture.cases)it(`${c.key}: Liste bei OB1 + ${cutAfter/60} min gebaut = Lauf`,()=>{
  const run=poiOf(c,selectorOf(c)),dir=c.pair.direction==='short'?1:-1,before=c.pair.firstOrderBlock.startTime;
  const list=JSON.parse(JSON.stringify(slimCouplingCandidates(selectorOf(c,before+cutAfter),{dir,before})));
  const live=poiOf(c,cachedCouplingSelector({lookup:()=>list,m5Clean:candles(c.m5)}));
  expect(live.reason).toBe(run.reason);
  expect(live.poi).toEqual(run.poi);
 });
 // Zweistufig wie der Watcher: Aufruf A speichert die Liste ohne Urteil (dann koppelt nichts), Aufruf B urteilt je Kandidat ohne Selector.
 for(const c of fixture.cases)it(`${c.key}: Liste ohne Urteil, Urteil getrennt = Lauf`,()=>{
  const run=poiOf(c,selectorOf(c)),dir=c.pair.direction==='short'?1:-1,before=c.pair.firstOrderBlock.startTime,m5=candles(c.m5);
  const list=JSON.parse(JSON.stringify(slimCouplingCandidates(selectorOf(c,before+DOB_LQ_COUPLING_FINAL_SECONDS),{dir,before},{verdicts:false})));
  const live=()=>poiOf(c,cachedCouplingSelector({lookup:()=>list,m5Clean:m5}));
  if(list.length)expect(live().poi).toBeNull();
  for(const cand of pendingCouplingVerdicts([list])){
   const v=lsReactionCandidateVerdict(JSON.parse(JSON.stringify(cand)),{instrument:c.instrument,m5Candles:m5,h1Candles:candles(c.h1),d1Candles:candles(c.d1),sessionConfigs:fixture.sessions[c.instrument]});
   expect(applyCouplingVerdict(list,cand,JSON.parse(JSON.stringify(slimVerdict(v))))).toBe(true);
  }
  expect(pendingCouplingVerdicts([list])).toEqual([]);
  const result=live();
  expect(result.reason).toBe(run.reason);
  expect(result.poi).toEqual(run.poi);
 });
 it('fällig: fehlende Liste; vorläufige alle 10 min und einmal nach der Endgültig-Grenze; endgültige nie',()=>{
  const before=1_000_000,final=before+DOB_LQ_COUPLING_FINAL_SECONDS;
  expect(couplingListDue(undefined,before,before+60)).toBe(true);
  expect(couplingListDue({builtAt:before+300},before,before+600)).toBe(false);
  expect(couplingListDue({builtAt:before+300},before,before+900)).toBe(true);
  expect(couplingListDue({builtAt:final-60},before,final)).toBe(true);
  expect(couplingListDue({builtAt:final},before,final+86400)).toBe(false);
 });
});
