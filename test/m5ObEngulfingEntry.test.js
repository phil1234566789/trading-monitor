import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {m5ObEngulfingEntry,orderBlockRecognitionTimes} from '../src/chartTechnik/index.ts';
import {obEngulfingEntrySuggestions} from '../src/obEngulfingEntrySuggestion.js';

// Echter Fall: XAUUSD Long 04.11.2026, M5-OBs 02:10 und 05:45 Berlin (Evidence der Dealing Range bzw. des Re-Entrys).
const fixture=JSON.parse(readFileSync(new URL('./fixtures/dob-native/2026-11-04.json',import.meta.url),'utf8'));
const {m5,m1}=fixture.candles,recognition=orderBlockRecognitionTimes(m5,'5m');
const at=hhmm=>Date.parse(`2026-11-04T${hhmm}:00+01:00`)/1000;
const ob=(start,bottom,top)=>({top,bottom,recognizedAt:recognition.get(at(start))});
const run=(orderBlock,extra={})=>m5ObEngulfingEntry({orderBlock,direction:'long',m1Candles:m1,instrument:'XAUUSD',...extra});

describe('m5ObEngulfingEntry (Entry d)',()=>{
  it('nimmt ab dem M1-Retest die erste M1-Engulfing: Entry = ihr Schluss, SL = ferne M5-Kante', ()=>{
    expect(run(ob('02:10',3923.93,3930.93))).toEqual({status:'ready',retestTime:at('04:01'),engulfingTime:at('04:04'),
      entryTime:at('04:05'),entryPrice:3930.48,stopLoss:3923.93});
    expect(run(ob('05:45',3937.72,3947.75))).toMatchObject({retestTime:at('06:04'),entryTime:at('06:12'),entryPrice:3949.48,stopLoss:3937.72});
  });
  it('meldet fehlende M1-Historie statt in einem falschen Fenster zu suchen', ()=>{
    expect(run(ob('02:10',3923.93,3930.93),{m1Candles:m1.filter(c=>c.time>=at('03:00'))}).status).toBe('unknown');
  });
  it('ohne M1-Retest kein Entry', ()=>{
    expect(run({top:3800,bottom:3790,recognizedAt:at('02:20')})).toMatchObject({status:'none',reason:'Kein M1-Retest des M5-OB.'});
  });
});

describe('obEngulfingEntrySuggestions',()=>{
  const ev=(level,start,bottom,top,category='confirmation')=>({kind:'ob',timeframe:'5M',level,category,sourceTime:at(start),rangeLow:bottom,rangeHigh:top});
  const run=evidence=>obEngulfingEntrySuggestions({m5,m1,evidence,direction:'long',instrument:'XAUUSD'});
  it('Positions-Evidence (Re-Entry) geht vor Range-Evidence; ohne eindeutige beste Ebene wird gewählt', ()=>{
    const range=ev('range','02:10',3923.93,3930.93);
    expect(run([range,ev('position','05:45',3937.72,3947.75)])).toMatchObject({preselectedKey:`ob:${at('05:45')}`,reason:''});
    expect(run([range])).toMatchObject({preselectedKey:`ob:${at('02:10')}`});
    expect(run([range,ev('range','05:45',3937.72,3947.75)]).preselectedKey).toBeNull();
  });
  it('lässt Anti-Confluence-OBs weg und nennt den Grund, statt still vorzubelegen', ()=>{
    expect(run([ev('range','02:10',3923.93,3930.93,'anti_confluence')]).reason).toContain('Keine M5-OB-Evidence');
    expect(run([ev('range','02:10',3790,3800)]).reason).toContain('Kein M1-Retest');
  });
});
