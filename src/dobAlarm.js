import {formatBerlinTime,berlinDateStrFor} from './berlinTime.js';
import {dobPoiLabel,dobRetestLabel,dobLsReactionLabel} from './dobPoiLabel.js';
import {m1GapCovered} from './goldWeekendGap.js';
import {dobConfigTpR,dobPartialPlan,dobEntryRule,dobMonthBlocked,dobEntryTimeBlocked} from './dobGuardrails.js';
import {dobBlockKey,dobBlockStatsText,dobTpWinrateText} from './dobBlockStats.js';
import {instrumentConfig} from './instrumentConfig.js';
import {slAlgoApplies} from './slAlgo.js';
import {DOB_DEFAULT_POI_TYPE,dobPoiTypeLabel} from './dobPoiType.js';
import {dobEntryKey,dobBackOb2} from './dobEntryKey.js';

// Alarme des DOB-Live-Watchers (supabase/functions/dob-watcher) aus dem Ergebnis von checkDobTradeSetup(). Rein, damit Vitest
// und Edge Function dieselben Schlüssel und Texte nutzen. Alarm-Zeitpunkt (Q3): OB2-Retest; zweiter Alarm beim Entry.
export const DOB_SITE_URL='https://phil1234566789.github.io/trading-monitor/';
// Beim (Neu-)Start meldet der Watcher nur frische Phasen, keine des ganzen Tages nach.
export const DOB_ALARM_FRESH_SECONDS=15*60;
// Ohne neue M1-Kerze so lange bei offenem Markt: lieber ein Hinweis als stilles Schweigen.
export const DOB_STALE_SECONDS=5*60;
const ENTERED=new Set(['entry','win','loss','ambiguous','unknown']);
// Sperren aus dob_guardrails: gesperrte Fälle kommen ins Protokoll (dob_alarm_events.guardrail), aber nicht als normaler Alarm.
const GUARDRAILS=new Set(['blockedMonth','blockedZoneAge','blockedEntryHour','counterDob','counterCandles','counterPa','counterImpulse','counterFvg']);
// Q23 (Philip): jede Konfig-Sperre beim Entry als ⛔ mit Grund und Statistik der Sperre, damit er dort nicht von Hand tradet.
// 'warn' = ⛔-Alarm „kein Trade“, 'none' = nur Protokoll.
export const DOB_BLOCKED_ENTRY_ALARM='warn';
// v3: Entry trotz Gegen-DOB seit POI-Retest → 'warn' = „⛔ Gegen-DOB seit Retest, kein Trade“, 'none' = nur Protokoll.
export const DOB_COUNTER_DOB_ALARM='warn';
export const DOB_COUNTER_CANDLES_ALARM='warn';
const WARN_TEXT={blockedEntryHour:'Entry in Sperrzeit',counterDob:'Gegen-DOB seit Retest, Entry',counterCandles:'3 Gegenkerzen vor Entry',counterPa:'Gegen-Price-Action vor Entry',counterImpulse:'Gegenimpuls vor Entry',counterFvg:'offene Gegen-FVG M1 vor Entry',
 blockedMonth:'Monat gesperrt, Entry',blockedZoneAge:'POI-Zone jünger als das Mindestalter, Entry'};
const clock=m=>`${String(Math.floor(m/60)%24).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
// Sperrzeit mit Fenster („Entry in Sperrzeit 10:30–12:00“), sonst der feste Text.
export const dobWarnText=(guardrail,guardrails,entryTime)=>{const w=guardrail==='blockedEntryHour'&&guardrails?dobEntryRule(guardrails,entryTime).window:null;
 return w?`${WARN_TEXT[guardrail]} ${clock(w.from)}–${clock(w.to)}, Entry`:WARN_TEXT[guardrail];};

// Sperrgrund ohne „Entry“-Rahmen („Sperrzeit 09:30–12:00“, „Monat gesperrt“) für Panel-Status und Retest-Vorschau.
export const dobBlockReasonText=(guardrail,guardrails,at)=>dobWarnText(guardrail,guardrails,at).replace(/^Entry in /,'').replace(/, Entry$/,'');
// Preise mit der Nachkommazahl des Instruments (XAU 2, Forex 5).
export const dobPrice=(v,instrument='XAUUSD')=>{const d=instrumentConfig(instrument).precision;return Number.isFinite(v)?v.toLocaleString('de-DE',{minimumFractionDigits:d,maximumFractionDigits:d}):'–';};
const price=dobPrice;
const zone=(z,instrument)=>`${price(z.bottom,instrument)}–${price(z.top,instrument)}`;
const rText=k=>`${k.toLocaleString('de-DE')}R`;
// TP nach Konfig wie die Statistik (dobConfigTpR: Gegen-DOB tot → 5R, Zeitfenster-TP, sonst Default) samt Teilprofit; Preise aus dem
// Risiko Entry ↔ SL. Ohne Konfig keine Zeile.
export function dobTpLine(s,guardrails,blockStats=null){
 if(!guardrails)return null;
 const tp=dobConfigTpR(guardrails,s.entryTime,s.counterDob?.status??null),plan=dobPartialPlan(guardrails,tp);
 const at=k=>price(s.entryPrice+(s.direction==='long'?1:-1)*k*Math.abs(s.entryPrice-s.stopPrice),s.instrument);
 // WR zum empfohlenen TP aus der vorberechneten Statistik (dobBlockStats.tp); ohne Zahl fehlt sie still.
 const wr=dobTpWinrateText(blockStats,guardrails,s.entryTime,s.counterDob?.status??null);
 return (plan?`TP1 ${rText(plan.atR)} @ ${at(plan.atR)} (${plan.pct} %${plan.be?', danach SL auf Entry':''}) · TP2 ${rText(tp)} @ ${at(tp)}`:`TP ${rText(tp)} @ ${at(tp)}`)+wr;
}
// Retest-Vorschau: was ein Entry jetzt bekäme (gleiche Konfig und gleicher Statistik-Cache wie der Entry-Alarm). Nur Zeit-Sperren
// (Monat, Sperrzeit) stehen beim Retest fest; Zonenalter, Gegen-DOB und Gegenkerzen entscheidet erst der Entry, daher „voraussichtlich“.
export function dobRetestOutlook(s,guardrails,blockStats=null){
 if(!guardrails)return 'noch kein Entry';
 const at=s.phaseSince,reason=dobMonthBlocked(guardrails,at)?'blockedMonth':dobEntryTimeBlocked(guardrails,at)?'blockedEntryHour':null;
 if(reason)return `noch kein Entry · Entry jetzt wäre gesperrt: ${dobBlockReasonText(reason,guardrails,at)}${dobBlockStatsText(blockStats,dobBlockKey(guardrails,reason,at))}`;
 const status=s.counterDob?.status??null,tp=dobConfigTpR(guardrails,at,status),plan=dobPartialPlan(guardrails,tp);
 return `noch kein Entry · voraussichtlich ${plan?`TP1 ${rText(plan.atR)} / TP2 ${rText(tp)}`:`TP ${rText(tp)}`}${dobTpWinrateText(blockStats,guardrails,at,status)}`;
}
// SL nach Konfig: SL-Algo Struktur-P2 nennt den SL hinter dem M15-P2 (Ziel bleibt, dobTpLine rechnet vom DOB-SL); sonst der DOB-SL.
// Der Chart liest denselben SL aus der Lauf-Zeile (dobRowStopPrice); test/dobSwingStop.test.js hält beide gleich.
export const dobSwingStopOf=(s,guardrails,poiType=DOB_DEFAULT_POI_TYPE)=>slAlgoApplies(guardrails?.slAlgo,poiType)?s.swingStop?.stop??null:null;
export function dobStopText(s,guardrails,poiType){
 const stop=dobSwingStopOf(s,guardrails,poiType);
 return stop?`SL ${price(stop.stopPrice,s.instrument)} (hinter M15-Swing ${formatBerlinTime(stop.swingTime)}, Anti-Confluence; DOB-SL ${price(s.stopPrice,s.instrument)})`
  :`SL ${price(s.stopPrice,s.instrument)}`;
}
// Position eines echten Entry-Alarms nach Konfig (TP, SL-Algo, SL auf Entry nach Teilprofit), für „eine Position gleichzeitig“
// (src/dobOnePosition.js: dobAlarmPositionEnd). Wie in der Statistik hat der SL-Algo-Stopp kein SL-auf-Entry.
export function dobAlarmPosition(s,guardrails,poiType){
 const tpR=dobConfigTpR(guardrails,s.entryTime,s.counterDob?.status??null),plan=dobPartialPlan(guardrails,tpR),swing=dobSwingStopOf(s,guardrails,poiType);
 return {direction:s.direction,entryTime:s.entryTime,entryPrice:s.entryPrice,stopPrice:s.stopPrice,swingStopPrice:swing?.stopPrice??null,tpR,
  breakevenAtR:!swing&&plan?.be?plan.atR:null};
}
const side=direction=>direction==='long'?'Long':'Short';
export const dobChartUrl=(id,instrument,at)=>`${DOB_SITE_URL}#/?dob=${encodeURIComponent(id)}&instrument=${instrument}&bar=5m&replay=${at}`;
// Link auf eine gespeicherte Lauf-Zeile (Analysen, Listen): Replay am Schluss der M5-Kerze, in der der Entry liegt; ohne replay landet der Chart
// irgendwo, nur nicht am Trade.
export const dobRunTradeChartUrl=({run_id,setup_id,instrument,entry_time})=>dobChartUrl(`${run_id}:${setup_id}`,instrument,(Math.floor(entry_time/300)+1)*300);
// Die POI-Zeile nennt die Art (H1-OB/H4-OB bei HTF-OB, sonst den Namen der POI-Art); die Kopfzeile bleibt ohne Art.
export function dobPoiLine({poi:s,instrument},poiType){
 if(poiType!==DOB_DEFAULT_POI_TYPE)return `POI: ${dobPoiTypeLabel(poiType)}${s?.kind==='ts11'?`${Number.isFinite(s.lsPrice)?' ':' · '}${dobLsReactionLabel({...s,instrument})}`:''}`;
 if(!s)return 'POI: –';
 const label=dobPoiLabel({poi_kind:`ob_${s.timeframe.toLowerCase()}`,poi_distance_atr:s.distanceAtr});
 const touch=dobRetestLabel({kind:s.retestKind,count:s.retestCount,ageSeconds:s.retestAgeSeconds});
 const retest=touch?` · ${touch}`:s.retested?' · retestet':'';
 return `POI: ${label} · Zone ${zone(s.zone,instrument)}${retest}`;
}
const obLines=({chart,instrument})=>[`OB1 ${formatBerlinTime(chart.firstOrderBlockStart)} · ${zone(chart.firstOrderBlock,instrument)}`,
 `OB2 ${formatBerlinTime(chart.secondOrderBlockStart)} · ${zone(chart.secondOrderBlock,instrument)}`];

// Dedup: mehrere OB1-Partner tragen oft dasselbe OB2 bzw. denselben Trade, deshalb Schlüssel über OB2 bzw. Entry/SL statt Setup-ID.
// Erlaubte Setups zuerst: trägt irgendein Paar den Alarm ungesperrt, gewinnt es den Schlüssel (wie die Statistik-Dedup).
// suppressed = nur Protokoll, nicht senden.
export function dobAlarmEvents(result,evaluatedAt,{blockedEntryAlarm=DOB_BLOCKED_ENTRY_ALARM,counterDobAlarm=DOB_COUNTER_DOB_ALARM,counterCandlesAlarm=DOB_COUNTER_CANDLES_ALARM,poiType=DOB_DEFAULT_POI_TYPE,guardrails=null,blockStats=null}={}){
 const events=new Map(),entryCarrier=new Map();
 // HTF-OB behält die bisherigen IDs (Dedup gegen die Alarm-Historie), jede andere POI-Art bekommt ihren Schlüssel davor.
 const key=rest=>poiType===DOB_DEFAULT_POI_TYPE?`dob:${rest}`:`dob:${poiType}:${rest}`;
 for(const s of [...result.setups,...result.rejected.filter(r=>GUARDRAILS.has(r.reason))]){
  const instrument=s.instrument??'XAUUSD',guardrail=s.reason??null;
  if(s.phase==='ob2Retest'&&s.phaseSince>=evaluatedAt-DOB_ALARM_FRESH_SECONDS){
   const id=key(`retest:${instrument}:${s.direction}:${s.chart.secondOrderBlockStart}`);
   if(!events.has(id))events.set(id,{id,poiType,phase:'ob2Retest',setupId:s.id,instrument,direction:s.direction,signalAt:s.phaseSince,guardrail,suppressed:!!guardrail,
    text:[`🟡 DOB ${instrument} ${side(s.direction)} · OB2-Retest ${formatBerlinTime(s.phaseSince)}`,dobPoiLine(s,poiType),...obLines(s),
     dobRetestOutlook({...s,instrument},guardrails,blockStats),
     dobChartUrl(id,instrument,s.phaseSince)].join('\n')});
  }
  if(ENTERED.has(s.phase)&&s.entryTime>=evaluatedAt-DOB_ALARM_FRESH_SECONDS){
   // Ein Entry = ein Alarm (dobEntryKey, ohne SL): von mehreren Paaren mit demselben Entry gewinnt das erlaubte, unter gleich erlaubten der
   // hintere OB2 (dobBackOb2), wie im Lauf.
   const id=key(`entry:${instrument}:${dobEntryKey(s)}`),prev=events.get(id);
   const warn=({blockedEntryHour:blockedEntryAlarm,blockedMonth:blockedEntryAlarm,blockedZoneAge:blockedEntryAlarm,counterDob:counterDobAlarm,counterCandles:counterCandlesAlarm,counterPa:counterCandlesAlarm,counterImpulse:counterCandlesAlarm,counterFvg:counterCandlesAlarm})[guardrail]==='warn';
   const kept=entryCarrier.get(id);
   if(!prev||(!prev.guardrail===!guardrail&&kept.stopPrice!==s.stopPrice&&dobBackOb2(kept,s)===s)){entryCarrier.set(id,s);events.set(id,{id,poiType,phase:'entry',setupId:s.id,instrument,direction:s.direction,signalAt:s.entryTime,guardrail,suppressed:!!guardrail&&!warn,
    ...(guardrail||!guardrails?{}:{position:dobAlarmPosition(s,guardrails,poiType)}),
    text:[warn?`⛔ DOB ${instrument} ${side(s.direction)} · ${dobWarnText(guardrail,guardrails,s.entryTime)} ${formatBerlinTime(s.entryTime)}, kein Trade${guardrails?dobBlockStatsText(blockStats,dobBlockKey(guardrails,guardrail,s.entryTime)):''}`
     :`🟢 DOB ${instrument} ${side(s.direction)} · Entry ${s.route} ${formatBerlinTime(s.entryTime)}`,
     // Die POI-Zeile zeigt auch hier die Art (Philip); OB-Zonen stehen im Retest-Alarm. TP nach Konfig nur beim echten Entry, nie bei ⛔.
     dobPoiLine(s,poiType),`Entry ${price(s.entryPrice,instrument)} · ${dobStopText({...s,instrument},guardrails,poiType)}`,...(warn?[]:[dobTpLine({...s,instrument},guardrails,blockStats)].filter(Boolean)),
     dobChartUrl(id,instrument,s.entryTime+60)].join('\n')});}
  }
 }
 return [...events.values()];
}

// Watcher je POI-Art: jede mit eigener Konfig und eigenen Alarm-IDs; ein gesperrter Monat rechnet trotzdem und meldet ⛔ (Q23).
// check = checkDobTradeSetup, hereingereicht, damit dieses Modul die Erkennung nicht bündeln muss.
// poiTypes: [{poiType, guardrails, blockStats}] (blockStats: src/dobBlockStats.js, für die Zahl im ⛔-Text).
export function dobPoiTypeAlarmRuns({poiTypes,input,evaluatedAt,check}){
 // poiOptions je POI-Art (Watcher: LQ-Sweep-Kopplung v3), sonst die des Eingangs.
 return poiTypes.map(({poiType,guardrails,blockStats=null,poiOptions})=>{
  const result=check({...input,poiType,guardrails,...(poiOptions?{poiOptions}:{})});
  return {poiType,guardrails,result,events:dobAlarmEvents(result,evaluatedAt,{poiType,guardrails,blockStats})};
 });
}

// Datenlücke bei offenem Markt (FXCM-Collector steht): ein Hinweis je Stunde statt stillem Ausfall.
export function dobStaleAlarm({instrument='XAUUSD',lastM1Time,evaluatedAt}){
 const next=Number.isFinite(lastM1Time)?lastM1Time+60:null;
 if(next!=null&&(evaluatedAt-next<DOB_STALE_SECONDS||m1GapCovered(instrument,next,Math.floor(evaluatedAt/60)*60)))return null;
 const hour=formatBerlinTime(Math.floor(evaluatedAt/3600)*3600);
 return {id:`dob:stale:${instrument}:${berlinDateStrFor(evaluatedAt)}:${hour}`,phase:'stale',instrument,signalAt:evaluatedAt,
  text:`⚠️ DOB-Watcher ${instrument}: keine neuen M1-Kerzen seit ${next==null?'–':formatBerlinTime(next)}. Alarme können fehlen, FXCM-Collector prüfen.`};
}
