import {describe,it,expect} from 'vitest';
import {goldWeekendGapCovered,goldM1ClosureCovered} from '../src/chartTechnik/index.ts';
const sec=s=>Date.parse(s)/1000,bar=t=>({time:sec(t),open:10,high:11,low:9,close:10});
describe('native FXCM Gold weekend history',()=>{
 it('does not excuse missing candles during an open weekday',()=>expect(goldWeekendGapCovered(sec('2026-09-21T12:00:00+02:00'),sec('2026-09-21T12:05:00+02:00'))).toBe(false));
 it('follows the New York DST change at weekend boundaries',()=>{expect(goldWeekendGapCovered(sec('2026-03-06T16:45:00-05:00'),sec('2026-03-08T18:00:00-04:00'))).toBe(true);expect(goldWeekendGapCovered(sec('2026-10-30T16:45:00-04:00'),sec('2026-11-01T18:00:00-05:00'))).toBe(true);});
});
describe('XAU M1 closure gaps',()=>{
 // [from,to) = fehlende Minuten zwischen letzter Kerze+60 und nächster Kerze.
 it('covers the daily pause through the never-delivered 18:00 minute, also in the EDT/CET week',()=>{
  expect(goldM1ClosureCovered(sec('2026-11-10T17:00:00-05:00'),sec('2026-11-10T18:01:00-05:00'))).toBe(true);
  expect(goldM1ClosureCovered(sec('2026-10-27T17:00:00-04:00'),sec('2026-10-27T18:01:00-04:00'))).toBe(true);
 });
 it('keeps open-session minutes around the pause unknown',()=>{
  expect(goldM1ClosureCovered(sec('2026-11-10T17:00:00-05:00'),sec('2026-11-10T18:02:00-05:00'))).toBe(false);
  expect(goldM1ClosureCovered(sec('2026-11-10T16:59:00-05:00'),sec('2026-11-10T18:01:00-05:00'))).toBe(false);
  expect(goldM1ClosureCovered(sec('2026-11-13T16:45:00-05:00'),sec('2026-11-15T18:02:00-05:00'))).toBe(false);
  expect(goldM1ClosureCovered(sec('2026-11-15T18:01:00-05:00'),sec('2026-11-15T18:03:00-05:00'))).toBe(false);
 });
 it('covers the weekend up to the first 18:01 candle',()=>{
  expect(goldM1ClosureCovered(sec('2026-11-13T16:45:00-05:00'),sec('2026-11-15T18:01:00-05:00'))).toBe(true);
 });
});
