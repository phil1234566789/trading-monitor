import {expect,it} from 'vitest';
import {dobSetupChecklistSections,dobPairIdOf} from '../src/dobSetupChecklist.js';
import {DOB_GUARDRAILS_DEFAULT} from '../src/dobGuardrails.js';

// Beispiel-Trade aus Philips Frage (v3-probe, XAU Short 17.11.), Zeile wie in dob_trade_setups.
const row={id:'dob-lq-sweep-v3-probe:dob:XAUUSD:-1:1794918300:1794921300:a',setup_id:'dob:XAUUSD:-1:1794918300:1794921300:a',instrument:'XAUUSD',
 direction:'short',route:'a',entry_time:1794922320,entry_price:3850.8,stop_price:3859.58,first_ob_start:1794918300,second_ob_start:1794921300,
 poi_kind:'ts11',poi_zone_top:3869.17,poi_zone_bottom:3866.46,poi_zone_start:1794917400,counter_dob_status:null,
 features:{poi_match:'causal',poi_trade_setup_id:null,poi_ls_price:3870.8,poi_ls_touched_time:1794915900,poi_ls_count:2,counter_candles_3:1,counter_candles_5:1,
  poi_ls_levels:[{price:3868.11,pivotTime:1794908700,sourceKind:'liquidity'},{price:3870.8,pivotTime:1794906600,sourceKind:'orderBlock'}],
  poi_coupling:{r1:{extreme:3870.88}}}};
const byKey=s=>Object.fromEntries(s.map(x=>[x.key,x]));

it('POI kompakt: alle Level ältestes zuerst mit Alter bis zur Sweep-Kerze, darunter das LS-Level, ohne Prosa (Philips Beispiel 19.11.)',()=>{
 const long={...row,direction:'long',features:{...row.features,poi_ls_price:3719.76,poi_ls_touched_time:1795056900,poi_ls_count:3,
  poi_ls_levels:[{price:3719.76,pivotTime:1795030500,sourceKind:'liquidity'},{price:3722.88,pivotTime:1795038600,sourceKind:'liquidity'},
   {price:3719.87,pivotTime:1795032000,sourceKind:'orderBlock'}],poi_coupling:{r1:{extreme:3693.43}}}};
 const m5=[{time:1795056900,high:3724.24,low:3704.56},{time:1795057800,high:3704.35,low:3693.43}];
 const {poi}=byKey(dobSetupChecklistSections({row:long,m5}));
 expect(poi.grid).toEqual([
  ['LQ-Level','3.719,76','M5-Pivot','2026-11-18 20:35','(Alter 7,3 h)'],
  ['LQ-Level','3.719,87','OB-Kante','2026-11-18 21:00','(Alter 6,9 h)'],
  ['LQ-Level','3.722,88','M5-Pivot','2026-11-18 22:50','(Alter 5,1 h)'],
  ['LS-Level','3.693,43','','04:10','']]);
 expect(byKey(dobSetupChecklistSections({row:long})).poi.grid.at(-1)[3]).toBe('');
 expect(poi.lines).toEqual([]);
 expect(byKey(dobSetupChecklistSections({row:{...long,features:{...long.features,poi_coupling:{r1:{extreme:3693.43},r3:{multipleH1:1.21}}}}})).poi.lines)
  .toEqual(['Abstand LS-Extrem → OB2: 1,21 H1-ATR']);
 expect(poi.frames.map(f=>f.label)).toEqual(['Umkehr-OB nach dem Sweep (13:10)']);
});
it('DOB mit beiden OB-Rahmen, Entry mit Bestätigungskerze; ohne Paar nur die Startzeiten',()=>{
 const pair={firstOrderBlock:{startTime:1794918300,top:3866.28,bottom:3860,recognizedAt:1794918900},secondOrderBlock:{startTime:1794921300,top:3858,bottom:3852,recognizedAt:1794921900},
  firstRetest:{candleTime:1794919800},secondRetest:{candleTime:1794922080},entries:{a:{status:'ready',confirmationCandleTime:1794922260,stopAnchor:'retestExtreme'}}};
 const s=byKey(dobSetupChecklistSections({row,pair}));
 expect(s.dob.frames.map(f=>f.label)).toEqual(['OB1 (13:25)','OB2 (14:15)']);
 expect(s.entry.lines[1]).toBe('Bestätigungskerze: M1 14:31 Uhr, Entry 2026-11-17 14:32 Uhr zum Schlusskurs 3.850,80.');
 expect(s.entry.lines[2]).toBe('SL 3.859,58 (Extrem beim Retest).');
 expect(byKey(dobSetupChecklistSections({row})).dob.frames).toEqual([]);
 expect(dobPairIdOf(row)).toBe('dob:XAUUSD:-1:1794918300:1794921300');
});
it('Targets aus der Konfig wie im Alarm, Anti-Confluences mit Konfig-Urteil; Buchstaben fortlaufend',()=>{
 const s=dobSetupChecklistSections({row,config:DOB_GUARDRAILS_DEFAULT});
 expect(s.map(x=>x.letter+x.title)).toEqual(['APOI','BDOB','CTargets','DAnti-Confluences','EEntry']);
 expect(byKey(s).targets.lines[0]).toMatch(/^TP 2R @ 3\.833,24/);
 expect(byKey(s).antiConfluences.lines).toContain('Gegenkerzen vor dem Entry: 1 von 3 bzw. 1 von 5 letzten M5 gegen den Trade.');
});
it('Zeitsperre der Konfig steht bei den Targets, nicht bei den Anti-Confluences (Pin 843, Entry 18:22)',()=>{
 const config={...DOB_GUARDRAILS_DEFAULT,entryWindows:[{from:18*60,to:23*60,action:'block'}]};
 const s=byKey(dobSetupChecklistSections({row:{...row,entry_time:1794849720},config}));
 expect(s.targets.status).toBe('found');
 expect(s.targets.lines[1]).toMatch(/^Die Konfig sperrt diesen Entry: /);
 expect(s.antiConfluences).toMatchObject({status:'clear'});
 expect(s.antiConfluences.lines.at(-1)).toBe('Keine Anti-Confluence sperrt diesen Trade.');
});
