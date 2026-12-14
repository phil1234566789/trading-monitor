// DOB-Live-Watcher: jede Minute (pg_cron) checkDobTradeSetup() auf dem Fenster seit der letzten Tagespause, Alarm an Telegram
// („Milky Land Alerts“, TELEGRAM_CHAT_ID). Erkennung und Texte kommen unverändert aus src/, damit Statistik und Alarm gleich rechnen.
import {checkDobTradeSetup,dobDataAsOf,dobLiveWindowInput} from '../../../src/dobTradeSetup.js';
import {markIgnoredCandles,htfObCandles,SESSION_ROW_COLUMNS,sessionFromRow} from '../../../src/chartTechnik/index.ts';
import {berlinOffsetMinutes,berlinDateStrFor,formatBerlinTime} from '../../../src/berlinTime.js';
import {insideEntryWindow} from '../../../src/orderBlockReaction.js';
import {dobPoiTypeAlarmRuns,dobStaleAlarm} from '../../../src/dobAlarm.js';
import {dobBlockStats} from '../../../src/dobBlockStats.js';
import {dobWatcherCandidates} from '../../../src/dobWatcherCandidates.js';
import {dobCanonicalRunId,dobLqCouplingFor} from '../../../src/dobPoiType.js';
import {fetchAllRows} from '../_shared/fetchAllRows.ts';
import {readClosedFxcmCandles} from '../_shared/fxcmCandles.ts';
import {dobGuardrailsFromRow,dobEntryRule} from '../../../src/dobGuardrails.js';
import {createDobCounterDobGate} from '../../../src/dobCounterDob.js';
import {createDobSwingStopGate} from '../../../src/dobSwingStop.js';
import {createDobCounterImpulseGate} from '../../../src/dobCounterImpulse.js';
import {closedHourAtrResolver} from '../../../src/chartTechnik/index.ts';
import {dobH1AtrSeries} from '../../../src/dobHtfObPoi.js';
import {dobAutoPin} from '../../../src/dobAutoPin.js';
import {createDobAlarmPositionGate,DOB_OPEN_POSITION_REASON} from '../../../src/dobOnePosition.js';
import {dobLsReactionFromRow,slimLiquiditySweepSelection} from '../../../src/dobLqSweepPoi.js';
import {computeLsReactionVerdicts,LS_REACTION_VERSION,LS_REACTION_CONTEXT} from '../_shared/lsReactionVerdicts.ts';
import {createLiquiditySweepSelector,LIQUIDITY_SWEEP_SELECTION_VERSION,lsReactionCandidateVerdict,lsReactionCandidateM5Start} from '../../../src/liquiditySweepSelection.js';
import {DOB_LQ_V3_POI_OPTIONS,DOB_LQ_COUPLING_CACHE_SCHEMA,cachedCouplingSelector,slimCouplingCandidates,couplingListDue,pendingCouplingVerdicts,applyCouplingVerdict,slimVerdict} from '../../../src/dobLqCouplingCache.js';
import {LQ_COUPLING_MAX_OB1_SECONDS} from '../../../src/dobLqSweepCoupling.js';
import {secretMatches} from '../_shared/notifications.js';
import {flushDobOutbox} from '../_shared/dobDelivery.js';
import {db,env,json,checked,headers} from '../_shared/edgeHttp.ts';
import {isWithinTradingWindows,type TradingWindows} from '../_shared/tradingHoursGate.ts';

// Jedes Instrument mit eigener Konfig (dob_guardrails), eigenem Alarmfenster und eigenem Herzschlag (dob_watcher_state); ein Fehler
// bei einem Instrument hält die anderen nicht auf.
const INSTRUMENTS=['XAUUSD','GBPUSD','EURUSD'];
// M1/M5 decken 2 Tage für das Gegen-DOB-Gate (v3) samt Wochenende, M5 zusätzlich 2 Tage + 1 Tag Vorlauf für die SL-Variante (c); H1/H4 für beliebig alte POI-Zonen und den ATR.
// ponytail: HTF jede Minute neu aus der DB (~12 Lesezugriffe); ein Stunden-Cache erst, falls Laufzeit oder Requests stören.
const COUNTS: Record<string,number>={'1m':3000,'5m':900,'1h':6000,'4h':1500};
// LS-Reaktion-Trendkontext wie der Chart (lsReactionContextLoader: 300 D1, M5 ab dem D1-Anker, höchstens 15000).
// ponytail: ein neues LS-Reaktion-Urteil je Tick und Instrument (Edge-CPU-Limit); fehlende gelten bis dahin
// nicht als LS-Reaktion, d. h. ein LQ-Sweep-Alarm kommt höchstens ein paar Minuten später, nie fälschlich.
const LS_REACTION_PER_TICK=1;
const offset=(sec:number)=>berlinOffsetMinutes(sec*1000);
// Versand steuert die Alarme-Seite: Schalter alarm_settings.dob_setup (fehlende Zeile = an, wie poi-watcher) und
// trading_schedules.alarm_windows des Instruments (fehlende Zeile = nie senden, wie poi-watcher).
// Erkennung und Protokoll laufen unabhängig davon 02:00–22:00 (Dedup, Statistik).
async function alarmPolicy(client:any,instrument:string){
  const [setting,schedule]=await Promise.all([
    client.from('alarm_settings').select('enabled').eq('key','dob_setup').maybeSingle(),
    client.from('trading_schedules').select('alarm_windows').eq('instrument',instrument).maybeSingle()]);
  const enabled=(checked(setting) as any)?.enabled??true;
  const windows=((checked(schedule) as any)?.alarm_windows??{weekday:[],saturday:[],sunday:[]}) as TradingWindows;
  return {enabled,windows,decide:(at:number)=>!enabled?'alarmDisabled':isWithinTradingWindows(at,windows)?null:'outsideAlarmWindow'};
}

// Geschlossene FXCM-Kerzen; dasselbe Lesen nutzt das MCP für das LS-Reaktion-Urteil (_shared/fxcmCandles.ts).
const closedCandles=(client:any,instrument:string,bar:string,evaluatedAt:number,count=COUNTS[bar])=>
  readClosedFxcmCandles(client,instrument,bar,evaluatedAt,count);

// Nur protokollieren; gesendet wird danach gesammelt (flushDobOutbox), damit ein hängendes Telegram die Erkennung nicht aufhält.
// Gesperrt (Schalter aus, außerhalb des Fensters oder Sperre aus dob_guardrails): suppressed mit Grund, nie nachsenden (der
// Dedup-Schlüssel ist damit verbraucht). guardrail hält die Sperre auch bei gesendeten Warn-Alarmen fest.
async function record(client:any,event:any,blockedReason:string|null=null){
  const row={id:event.id,instrument:event.instrument,poi_type:event.poiType??'htf_ob',phase:event.phase,setup_id:event.setupId??null,
    direction:event.direction??null,signal_at:new Date(event.signalAt*1000).toISOString(),text:event.text,guardrail:event.guardrail??null,
    ...(blockedReason?{status:'suppressed',error:blockedReason}:{})};
  const write=(extra:Record<string,unknown>)=>client.from('dob_alarm_events').upsert({...row,...extra},{onConflict:'id',ignoreDuplicates:true}).select('id');
  // Fehlt die Spalte position noch (Migration nicht eingespielt), den Alarm ohne sie schreiben statt ihn zu verlieren.
  let result=await write(event.position?{position:event.position}:{});
  if(result.error&&event.position&&/position/.test(result.error.message)){console.error('dob_alarm_events.position fehlt',result.error.message);result=await write({});}
  const inserted=checked(result) as any[];
  if(!inserted.length)return null;
  return blockedReason?{id:event.id,status:'suppressed',reason:blockedReason}:{id:event.id,status:'pending'};
}

// Position des letzten gesendeten Entry-Alarms je Instrument und POI-Familie (abgelehnte und gesperrte zählen nicht).
// Lesefehler (Spalte noch nicht migriert): ohne Sperre weiter, nie den Alarm verlieren.
async function lastAlarmPosition(client:any,instrument:string,poiType:string){
  const read=await client.from('dob_alarm_events').select('id,position').eq('instrument',instrument).eq('poi_type',poiType).eq('phase','entry')
    .not('position','is',null).in('status',['pending','sending','uncertain','sent']).order('signal_at',{ascending:false}).limit(1);
  if(read.error){console.error('dob_alarm_events.position lesen fehlgeschlagen',instrument,read.error.message);return null;}
  const row=read.data?.[0];
  return row?{...row.position,id:row.id}:null;
}

// Statistik der Sperren (⛔-Text) und WR je TP-Fall (Entry-Alarm) aus dem Referenzlauf: nur neu, wenn die Konfig seit der letzten Rechnung gespeichert wurde oder die
// Zahl einen Tag alt ist (Läufe werden neu gefüllt), sonst die gespeicherte. updated_at bleibt unberührt.
async function blockStatsFor(client:any,instrument:string,row:any,guardrails:any){
  const at=row.blocked_stats_at?Date.parse(row.blocked_stats_at):0;
  // Ohne tp (Stand vor der WR im Entry-Alarm) sofort neu rechnen statt bis zu einem Tag ohne Zahl.
  // Auch neu, wenn der kanonische Lauf gewechselt hat (LQ-Sweep v0 → v3d): sonst stünde bis zu einem Tag die WR des alten Laufs im Alarm.
  const runId=dobCanonicalRunId(instrument,row.poi_type);
  if(row.blocked_stats?.tp&&row.blocked_stats.runId===runId&&at>=Date.parse(row.updated_at)&&Date.now()-at<86400e3)return row.blocked_stats;
  const rows=await fetchAllRows((from:number,to:number)=>client.from('dob_trade_setups').select('run_id,entry_time,entry_price,stop_price,outcome,max_r,sl_hit,ambiguous_r,swing_max_r,swing_sl_hit,swing_ambiguous_r,swing_risk_usd,counter_dob_status,poi_zone_age_seconds,features')
    .eq('instrument',instrument).eq('run_id',runId).order('entry_time').order('id').range(from,to));
  const stats={...dobBlockStats(guardrails,rows),runId};
  checked(await client.from('dob_guardrails').update({blocked_stats:stats,blocked_stats_at:new Date().toISOString()}).eq('instrument',instrument).eq('poi_type',row.poi_type));
  return stats;
}

// LQ-Sweep-POI = LS-Reaktion wie im Chart: trade_setups der letzten 2 Tage (decken jeden DOB des Live-Fensters) durch lsReactionRowVerdicts.
// Das Urteil wird je Zeile einmal gerechnet und gespeichert; M5/D1 für den Trendkontext nur laden, wenn eins fehlt (Edge-CPU).
const recentTradeSetupRows=async(client:any,instrument:string,evaluatedAt:number)=>checked(await client.from('trade_setups')
  .select('*,trade_setup_sweeps(price,pivot_time,touched_time,timeframe,is_primary),ob_zones(top,bottom)')
  .eq('instrument',instrument).gte('ob_start_time',new Date((evaluatedAt-2*86400)*1000).toISOString()).order('ob_start_time').limit(1000)) as any[];
async function lsReactionSetups(client:any,instrument:string,evaluatedAt:number,h1:any[],sessions:any[],dry:boolean,budget:{left:number}){
  const rows=await recentTradeSetupRows(client,instrument,evaluatedAt);
  const cached=rows.length?checked(await client.from('ls_reaction_verdicts').select('trade_setup_id,status,witness').eq('version',LS_REACTION_VERSION)
    .in('trade_setup_id',rows.map(r=>r.id)).limit(1000)) as any[]:[];
  // witness = bestandene LS-Reaktion-Quelle (LS des POI); {} = bestanden ohne eigene Quelle. Ein passed ohne witness stammt von vor der
  // Spalte und wird neu gerechnet; bis dahin zählt es weiter (mit Primär-LS), damit kein Alarm ausfällt.
  const verdict=new Map<number,{status:string;witness?:unknown}>(cached.map(v=>[Number(v.trade_setup_id),{status:v.status,witness:v.witness}]));
  const pending=rows.filter(r=>!verdict.has(r.id)||(verdict.get(r.id)!.status==='passed'&&verdict.get(r.id)!.witness==null)),
    missing=budget.left>0?pending.slice(-budget.left):[];
  budget.left-=missing.length;
  if(missing.length){
    const verdicts=await computeLsReactionVerdicts({rows:missing,instrument,evaluatedAt,sessionConfigs:sessions,h1,
      load:(bar,count)=>closedCandles(client,instrument,bar,evaluatedAt,count)});
    // unknown erst nach 1 h endgültig: vorher kann der Kerzenstand bis zur Setup-Erkennung noch fehlen.
    const final=missing.filter(r=>verdicts.get(r.id)!.status!=='unknown'||Date.parse(r.ob_start_time)/1000+3600<evaluatedAt);
    if(!dry&&final.length)checked(await client.from('ls_reaction_verdicts').upsert(final.map(r=>({trade_setup_id:r.id,version:LS_REACTION_VERSION,
      status:verdicts.get(r.id)!.status,reason:verdicts.get(r.id)!.reason,
      witness:verdicts.get(r.id)!.status==='passed'?verdicts.get(r.id)!.witness??{}:null})),{onConflict:'trade_setup_id,version'}));
    for(const [id,v] of verdicts)verdict.set(Number(id),v);
  }
  return {setups:rows.filter(r=>verdict.get(r.id)?.status==='passed').map(r=>dobLsReactionFromRow(r,verdict.get(r.id))),rows:rows.length,evaluated:missing.length,pending:pending.length-missing.length};
}

// Kausale LS-Auswahl je (Richtung, OB1-Start) aus dob_ls_selections; den LQ-Algo (15000 M5 + Strukturkontext, der größte CPU-Posten
// je Aufruf) nur bauen, wenn eine fehlt. Gespeichert erst 30 min nach OB1-Start: an Live-Daten war die Auswahl ab 15 min danach stabil
// (eine noch unbestätigte Umkehr-OB kann sie davor ändern), so gleicht die gespeicherte der frisch gerechneten.
const LS_SELECTION_SETTLE_SECONDS=1800;
async function lsSelectionCache(client:any,instrument:string,evaluatedAt:number,build:()=>(q:{dir:number,before:number})=>unknown){
  // Lesefehler (z. B. Tabelle noch nicht migriert): ohne Cache rechnen wie bisher, nie den Alarm verlieren.
  const read=await client.from('dob_ls_selections').select('dir,before_time,result').eq('instrument',instrument)
    .eq('version',LIQUIDITY_SWEEP_SELECTION_VERSION).gte('before_time',new Date((evaluatedAt-2*86400)*1000).toISOString()).order('before_time').limit(1000);
  if(read.error)console.error('dob_ls_selections lesen fehlgeschlagen',instrument,read.error.message);
  const rows=(read.data??[]) as any[];
  const key=(dir:number,before:number)=>`${dir}:${before}`,iso=(sec:number)=>new Date(sec*1000).toISOString();
  const map=new Map<string,unknown>(rows.map(r=>[key(r.dir,Date.parse(r.before_time)/1000),r.result]));
  const fresh:[number,number][]=[];let selector:ReturnType<typeof build>|null=null;
  return {cached:rows.length,get built(){return selector!=null;},
    select({dir,before}:{dir:number,before:number}){
      const k=key(dir,before);
      if(!map.has(k)){selector??=build();map.set(k,slimLiquiditySweepSelection(selector({dir,before})));fresh.push([dir,before]);}
      return map.get(k);
    },
    async save(){
      const settled=fresh.filter(([,before])=>before<=evaluatedAt-LS_SELECTION_SETTLE_SECONDS);
      if(settled.length)checked(await client.from('dob_ls_selections').upsert(settled.map(([dir,before])=>({instrument,version:LIQUIDITY_SWEEP_SELECTION_VERSION,
        dir,before_time:iso(before),result:map.get(key(dir,before))})),{onConflict:'instrument,version,dir,before_time',ignoreDuplicates:true}));
      return settled.length;
    }};
}

// Kopplung v3: Kandidaten mit TS1.1-Urteil je (Richtung, OB1-Start) in dob_ls_selections (eigene Version, dieselbe jsonb-Spalte). Jede
// gebaute Liste wird sofort gespeichert, vorläufige überschrieben, bis sie endgültig ist (couplingListDue): so baut der Watcher den LQ-Algo
// höchstens einmal je Tick und nur bei fälligen Listen, statt nach jedem neuen OB1 jede Minute.
const COUPLING_CACHE_VERSION=`${LIQUIDITY_SWEEP_SELECTION_VERSION}+v3-${LS_REACTION_VERSION}+r2-${LQ_COUPLING_MAX_OB1_SECONDS}+s${DOB_LQ_COUPLING_CACHE_SCHEMA}`;
async function couplingCache(client:any,instrument:string,evaluatedAt:number){
  const read=await client.from('dob_ls_selections').select('dir,before_time,result').eq('instrument',instrument)
    .eq('version',COUPLING_CACHE_VERSION).gte('before_time',new Date((evaluatedAt-2*86400)*1000).toISOString()).order('before_time').limit(1000);
  if(read.error)console.error('dob_ls_selections (v3) lesen fehlgeschlagen',instrument,read.error.message);
  const map=new Map<string,{builtAt:number,candidates:unknown[]}>(((read.data??[]) as any[]).map(r=>[`${r.dir}:${Date.parse(r.before_time)/1000}`,r.result]));
  const fresh:string[]=[];
  return {cached:map.size,fresh,lookup:(dir:number,before:number)=>map.get(`${dir}:${before}`)?.candidates as any,
    due:(keys:Iterable<string>)=>[...keys].filter(k=>couplingListDue(map.get(k),Number(k.split(':')[1]),evaluatedAt)),
    put(key:string,candidates:unknown[]){map.set(key,{builtAt:evaluatedAt,candidates});fresh.push(key);},
    pending:(keys:Iterable<string>)=>pendingCouplingVerdicts([...keys].map(k=>map.get(k)?.candidates)),
    // Urteil in alle geladenen Listen mit diesem Kandidaten; builtAt bleibt (Fälligkeit hängt am Listenbau, nicht am Urteil).
    verdict(cand:any,verdict:unknown){for(const [k,e] of map)if(applyCouplingVerdict(e.candidates,cand,verdict)&&!fresh.includes(k))fresh.push(k);},
    async save(){
      if(fresh.length)checked(await client.from('dob_ls_selections').upsert(fresh.map(k=>{const [dir,before]=k.split(':').map(Number);
        return {instrument,version:COUPLING_CACHE_VERSION,dir,before_time:new Date(before*1000).toISOString(),result:{schema:DOB_LQ_COUPLING_CACHE_SCHEMA,...map.get(k)}};}),
        {onConflict:'instrument,version,dir,before_time'}));
      return fresh.length;
    }};
}

async function writeState(client:any,instrument:string,state:Record<string,unknown>){
  checked(await client.from('dob_watcher_state').upsert({instrument,last_run_at:new Date().toISOString(),updated_at:new Date().toISOString(),...state}));
}

// dry: rechnet auch außerhalb 02:00–22:00, verschickt nichts und schreibt keinen Herzschlag (Prüfung von Datenpfad und Laufzeit).
async function tickInstrument(client:any,instrument:string,evaluatedAt:number,dry=false,probes:number[]=[],budget={left:LS_REACTION_PER_TICK},couplingOverride?:string){
  const started=performance.now();
  // Einziger Guardrail (Q2): kein Entry 22:00–02:00 Berlin, also auch kein Alarm.
  if(!dry&&!insideEntryWindow(evaluatedAt)){await writeState(client,instrument,{evaluated_at:new Date(evaluatedAt*1000).toISOString(),skipped:'outsideEntryWindow',error:null});return {skipped:'outsideEntryWindow'};}
  // Sperr-Konfig je POI-Art jede Minute frisch (Statistikseite speichert direkt). Auch ein gesperrter Monat rechnet und meldet ⛔ (Q23).
  const configRows=checked(await client.from('dob_guardrails').select('poi_type,entry_windows,default_tp_r,blocked_months,min_zone_age_seconds,counter_dob_mode,counter_candles_mode,partial_at_r,partial_pct,partial_be,poi_match_mode,alarm_enabled,sl_algo,counter_impulse,counter_fvg,counter_pa,updated_at,blocked_stats,blocked_stats_at')
    .eq('instrument',instrument).order('poi_type').limit(10)) as any[];
  const poiTypes=await Promise.all(configRows.map(async row=>{const guardrails=dobGuardrailsFromRow(row);
    return {poiType:row.poi_type,guardrails,blockStats:dry?row.blocked_stats:await blockStatsFor(client,instrument,row,guardrails)};}));
  if(!poiTypes.length){await writeState(client,instrument,{evaluated_at:new Date(evaluatedAt*1000).toISOString(),skipped:'noConfig',error:null});return {skipped:'noConfig'};}
  const sessions=(checked(await client.from('sessions').select(SESSION_ROW_COLUMNS).eq('instrument',instrument).limit(200)) as any[]).map(sessionFromRow);
  const [m1,m5,h1,h4]=await Promise.all(['1m','5m','1h','4h'].map(bar=>closedCandles(client,instrument,bar,evaluatedAt)));
  const mark=(rows:any[])=>markIgnoredCandles(rows,sessions,offset);
  const m1Marked=mark(m1),m5Marked=mark(m5);
  const lq=poiTypes.some(p=>p.poiType==='lq_sweep'),v3=lq&&dobLqCouplingFor(instrument,{dry,coupling:couplingOverride})==='v3';
  if(v3)for(const p of poiTypes as any[])if(p.poiType==='lq_sweep')p.poiOptions=DOB_LQ_V3_POI_OPTIONS;
  // POI wie Lauf v2: Geometrie über die LS-Reaktion-Zeilen, der LS kausal aus dem LQ-Algo (M5 bis zur Kontext-Obergrenze, reicht für
  // den D1-Anker; D1 für die Anker). Ohne bestandene LS-Reaktion findet die Geometrie keinen POI und fragt den LS nie ab: dann
  // weder 15000 M5 laden noch den LQ-Algo bauen (Edge-CPU).
  // v3 koppelt selbst (TS1.1-Urteil je Kandidat); die LS-Reaktion-Zeilen braucht es dort nur für die TS1.1-ID im Alarm.
  const lsReaction=lq&&!v3?await lsReactionSetups(client,instrument,evaluatedAt,h1,sessions,dry,budget):null,tradeSetups=lsReaction?.setups??[];
  const tradeSetupRows=v3?await recentTradeSetupRows(client,instrument,evaluatedAt):undefined;
  const lsM5=tradeSetups.length?await closedCandles(client,instrument,'5m',evaluatedAt,LS_REACTION_CONTEXT.maxM5):[];
  const lsD1=tradeSetups.length?await closedCandles(client,instrument,'1D',evaluatedAt,LS_REACTION_CONTEXT.d1):[];
  const lsSelection=tradeSetups.length?await lsSelectionCache(client,instrument,evaluatedAt,
    ()=>createLiquiditySweepSelector({instrument,sessionConfigs:sessions,h1Candles:h1,m5Candles:lsM5,d1Candles:lsD1})):null;
  const coupling=v3?await couplingCache(client,instrument,evaluatedAt):null,m5Clean=m5Marked.filter((c:any)=>!c.ignored);
  const couplingSelector=()=>cachedCouplingSelector({lookup:coupling!.lookup,m5Clean});
  const v3Selector=coupling?couplingSelector():null;
  const liquiditySweepSelector=v3Selector??(lsSelection?(q:{dir:number,before:number})=>lsSelection.select(q):undefined);
  // Erkennung zum Datenstand (letzte M1, Feed-Verzug ≤ 3 min), Herzschlag, Stale-Alarm und Alarmfenster zur Uhrzeit.
  const asOf=dobDataAsOf(m1Marked,evaluatedAt);
  const htfCandles={'1h':htfObCandles(mark(h1),sessions,offset),'4h':htfObCandles(mark(h4),sessions,offset)};
  // SL-Algo wie der Lauf (scripts/dobTradeSetupsFill.mjs): alle M5, nicht der Live-Schnitt, und dieselbe H1-ATR-Serie.
  const h1AtrBefore=closedHourAtrResolver(m5Clean,14);
  const input={...dobLiveWindowInput({instrument:instrument,evaluatedAt:asOf,m1Candles:m1Marked,m5Candles:m5Marked,htfCandles}),
    counterDobGate:createDobCounterDobGate({m5Candles:m5Marked,m1Candles:m1Marked,instrument:instrument}),
    swingStopGate:createDobSwingStopGate({m5Candles:m5Marked,instrument,atr:dobH1AtrSeries(htfCandles['1h'])}),tradeSetups,
    // Eine H1-ATR für Gegenimpuls und Gegen-FVG (Größe in H1-ATR), aus denselben M5 ohne ignored wie bisher im Gate.
    counterImpulseGate:createDobCounterImpulseGate({m5Marked,h1AtrBefore}),h1AtrBefore,
    ...(tradeSetupRows?{tradeSetupRows}:{}),liquiditySweepSelector};
  // Je aktive POI-Art ein Durchlauf mit deren Konfig; Ereignisse tragen ihre POI-Art (eigene IDs, eigene Historie).
  const calcStart=performance.now();
  const runs:any[]=dobPoiTypeAlarmRuns({poiTypes,input,evaluatedAt:asOf,check:checkDobTradeSetup});
  // v3: fehlende oder fällige Kandidatenlisten baut nie dieser Tick (Edge-CPU: ein Bau allein kostete 1,85 s), sondern der Verteiler danach
  // in einem eigenen Aufruf (buildCouplingLists). Bis dahin koppelt ein neues OB1 nicht, der Alarm kommt höchstens eine Minute später.
  const couplingDue=coupling?coupling.due(v3Selector!.asked):[],couplingPending=coupling?coupling.pending(v3Selector!.asked).length:0;
  const calcMs=Math.round(performance.now()-calcStart);
  // Ein Speicherfehler kostet nur CPU im nächsten Aufruf, nie einen Alarm.
  const cacheStore=lsSelection??coupling;
  const lsSaved=!dry&&cacheStore?await cacheStore.save().catch(error=>{console.error('dob_ls_selections speichern fehlgeschlagen',instrument,error);return 0;}):0;
  const couplingInfo=coupling&&{mode:'v3',cached:coupling.cached,due:couplingDue,pending:couplingPending,asked:[...v3Selector!.asked]};
  const stale=dobStaleAlarm({instrument:instrument,lastM1Time:m1.at(-1)?.time,evaluatedAt});
  const events=[...runs.flatMap(r=>r.events.map((event:any)=>({event,run:r}))),...(stale?[{event:stale,run:null}]:[])].sort((a,b)=>a.event.signalAt-b.event.signalAt);
  const count=(key:'setups'|'rejected')=>runs.reduce((n,r)=>n+r.result[key].length,0);
  const policy=await alarmPolicy(client,instrument),blocked=policy.decide(evaluatedAt);
  // Eine Position gleichzeitig (src/dobOnePosition.js): je POI-Familie mit Entry-Alarm in diesem Tick die letzte gesendete Position.
  const gates=new Map<string,ReturnType<typeof createDobAlarmPositionGate>>();
  for(const r of runs)if(r.events.some((e:any)=>e.position))gates.set(r.poiType,createDobAlarmPositionGate(await lastAlarmPosition(client,instrument,r.poiType),{candles:m1Marked,dataEnd:asOf,instrument}));
  const positionOf=(event:any)=>({...event.position,id:event.id});
  // Sperrgrund eines Ereignisses: Konfig-Sperre, POI-Art-Schalter (aus = nur Protokoll), Alarmfenster, zuletzt die laufende Position.
  const reasonFor=(event:any,run:any):string|null=>event.suppressed?event.guardrail:(run&&run.guardrails?.alarmEnabled===false?'poiTypeAlarmOff':null)??blocked
    ??(run&&event.position&&gates.get(run.poiType)!.blocks(positionOf(event))?DOB_OPEN_POSITION_REASON:null);
  if(dry)return {dry:true,evaluatedAt,asOf,alarmEnabled:policy.enabled,alarmWindows:policy.windows,blocked,
    alarmWindowProbes:Object.fromEntries(probes.map(p=>[`${berlinDateStrFor(p)} ${formatBerlinTime(p)}`,policy.decide(p)??'senden'])),runtimeMs:Math.round(performance.now()-started),calcMs,lsReaction:lsReaction&&{rows:lsReaction.rows,evaluated:lsReaction.evaluated,pending:lsReaction.pending,passed:lsReaction.setups.length},lsSelection:lsSelection&&{cached:lsSelection.cached,built:lsSelection.built},coupling:couplingInfo,bars:{m1:m1.length,m5:m5.length,h1:h1.length,h4:h4.length,
    liveM1:input.m1Candles.length,liveM5:input.m5Candles.length},lastM1:m1.at(-1)?.time??null,
    poiTypes:Object.fromEntries(poiTypes.map(({poiType,guardrails})=>{const r=runs.find(x=>x.poiType===poiType);
      return [poiType,{guardrails,entryRuleNow:dobEntryRule(guardrails,evaluatedAt),setups:r?.result.setups.length??null,rejected:r?.result.rejected.length??null,
        rejectedReasons:r?.result.rejected.reduce((n:any,x:any)=>({...n,[x.reason]:(n[x.reason]??0)+1}),{})??null}];})),
    events:events.map(({event:e,run})=>{const reason=reasonFor(e,run);if(!reason&&run&&e.position)gates.get(run.poiType)!.opened(positionOf(e));
      return {id:e.id,poiType:e.poiType??null,phase:e.phase,guardrail:e.guardrail??null,suppressed:!!e.suppressed,blockedReason:reason,position:e.position??null};})};
  const delivered=[];
  for(const {event,run} of events){
    const d:any=await record(client,event,reasonFor(event,run));
    if(!d)continue;
    if(d.status==='pending'&&run&&event.position)gates.get(run.poiType)!.opened(positionOf(event));
    delivered.push(d);
    // Erster Alarm eines Paars: DOB + POI anpinnen. Ein Pin-Fehler darf den Alarm nicht stören.
    const setup=run&&event.setupId&&[...run.result.setups,...run.result.rejected].find((s:any)=>s.id===event.setupId),pair=setup&&run.result.pairs.get(setup.pairId);
    if(pair&&d.status==='pending'){
      try{d.autoPin=await dobAutoPin(client,{event,setup,pair,evaluatedAt:asOf,m5Candles:m5Marked,m1Candles:m1Marked});}
      catch(error){d.autoPin={error:error instanceof Error?error.message:String(error)};console.error('DOB-Auto-Pin fehlgeschlagen',event.id,d.autoPin.error);}
    }
  }
  await writeState(client,instrument,{evaluated_at:new Date(evaluatedAt*1000).toISOString(),last_m1_time:m1.length?new Date(m1[m1.length-1].time*1000).toISOString():null,
    runtime_ms:Math.round(performance.now()-started),calc_ms:calcMs,setups:count('setups'),rejected:count('rejected'),skipped:null,error:null,
    // Heutige Kandidaten fürs DOB-Watcher-Panel; außerhalb 02–22 Uhr bleibt der letzte Stand stehen.
    candidates:dobWatcherCandidates(runs,asOf,instrument)});
  return {evaluatedAt,calcMs,lsSelection:lsSelection&&{cached:lsSelection.cached,built:lsSelection.built,saved:lsSaved},coupling:couplingInfo&&{...couplingInfo,saved:lsSaved},poiTypes:runs.map(r=>r.poiType),setups:count('setups'),events:events.length,delivered};
}

// Fehler im Lauf: Herzschlag mit Fehler und ein Hinweis je Stunde, statt still zu schweigen.
async function reportError(client:any,instrument:string,error:unknown){
  const message=error instanceof Error?error.message:String(error),now=Math.floor(Date.now()/1000);
  await writeState(client,instrument,{error:message}).catch(()=>{});
  await record(client,{id:`dob:error:${instrument}:${berlinDateStrFor(now)}:${formatBerlinTime(Math.floor(now/3600)*3600)}`,instrument,phase:'error',
    signalAt:now,text:`⚠️ DOB-Watcher ${instrument}: Lauf fehlgeschlagen (${message.slice(0,300)}). Alarme können fehlen.`},
    (await alarmPolicy(client,instrument).catch(()=>null))?.decide(now)??null).catch(()=>{});
  return message;
}

const CANDLE_ARRIVAL_SECONDS=20;

// Aufruf A der Kopplung v3 (eigenes CPU-Budget): lädt M5 bis zur Kontext-Obergrenze, baut den LQ-Algo einmal und rechnet die übergebenen
// fälligen Schlüssel ohne TS1.1-Urteil, solange das Zeitbudget reicht; der Rest bleibt fällig. Die Urteile rechnet Aufruf B
// (verdictCoupling), je Kandidat einer: Bau + Urteile zusammen kosteten auf der Edge bis 1,1 s CPU (EUR). dry: rechnet, speichert nichts.
const COUPLING_BUILD_BUDGET_MS=600;
async function buildCouplingLists(client:any,instrument:string,evaluatedAt:number,keys:string[],dry=false){
  const started=performance.now();
  const sessions=(checked(await client.from('sessions').select(SESSION_ROW_COLUMNS).eq('instrument',instrument).limit(200)) as any[]).map(sessionFromRow);
  const [lsM5,lsD1,h1]=await Promise.all([closedCandles(client,instrument,'5m',evaluatedAt,LS_REACTION_CONTEXT.maxM5),
    closedCandles(client,instrument,'1D',evaluatedAt,LS_REACTION_CONTEXT.d1),closedCandles(client,instrument,'1h',evaluatedAt)]);
  const loadedMs=Math.round(performance.now()-started),coupling=await couplingCache(client,instrument,evaluatedAt);
  const due=coupling.due(keys),calcStart=performance.now();
  const full=createLiquiditySweepSelector({instrument,sessionConfigs:sessions,h1Candles:h1,m5Candles:lsM5,d1Candles:lsD1});
  for(const key of due){
    if(coupling.fresh.length&&performance.now()-calcStart>COUPLING_BUILD_BUDGET_MS)break;
    const [dir,before]=key.split(':').map(Number);coupling.put(key,slimCouplingCandidates(full,{dir,before},{verdicts:false}));
  }
  const calcMs=Math.round(performance.now()-calcStart),saved=dry?0:await coupling.save();
  return {instrument,evaluatedAt,dry,due:due.length,built:coupling.fresh.length,saved,loadedMs,calcMs,runtimeMs:Math.round(performance.now()-started)};
}

// Aufruf B: ein offenes TS1.1-Urteil der gefragten Listen, ohne LQ-Algo; M5 nur ab dem D1-Anker des Kandidaten wie computeLsReactionVerdicts.
async function verdictCouplingCandidate(client:any,instrument:string,evaluatedAt:number,keys:string[],dry=false){
  const started=performance.now(),coupling=await couplingCache(client,instrument,evaluatedAt),pending=coupling.pending(keys);
  if(!pending.length)return {instrument,evaluatedAt,dry,pending:0,judged:0};
  const cand=pending[0];
  const sessions=(checked(await client.from('sessions').select(SESSION_ROW_COLUMNS).eq('instrument',instrument).limit(200)) as any[]).map(sessionFromRow);
  const [h1,d1]=await Promise.all([closedCandles(client,instrument,'1h',evaluatedAt),closedCandles(client,instrument,'1D',evaluatedAt,LS_REACTION_CONTEXT.d1)]);
  const from=lsReactionCandidateM5Start(cand,{instrument,h1Candles:h1,d1Candles:d1});
  const m5=from==null?[]:await closedCandles(client,instrument,'5m',evaluatedAt,Math.min(LS_REACTION_CONTEXT.maxM5,Math.ceil((evaluatedAt-from)/300)));
  const loadedMs=Math.round(performance.now()-started),calcStart=performance.now();
  const verdict=slimVerdict(lsReactionCandidateVerdict(cand,{instrument,m5Candles:m5,h1Candles:h1,d1Candles:d1,sessionConfigs:sessions}));
  coupling.verdict(cand,verdict);
  const calcMs=Math.round(performance.now()-calcStart),saved=dry?0:await coupling.save();
  return {instrument,evaluatedAt,dry,pending:pending.length,judged:1,status:verdict.status,m5:m5.length,saved,loadedMs,calcMs,runtimeMs:Math.round(performance.now()-started)};
}

// Jedes Instrument zur selben Minute in einem eigenen Aufruf dieser Function: das Edge-CPU-Limit (~2 s) gilt je Worker, und seit dem
// LQ-Algo für den kausalen LS reichte es nicht mehr für alle drei in einem (546 WORKER_RESOURCE_LIMIT ohne jeden Hinweis). Nacheinander,
// weil parallele Aufrufe im selben Worker landen können und ihre CPU dort zusammenzählt. Stirbt ein Instrument-Aufruf, meldet der
// Verteiler es in dessen Herzschlag und als Hinweis.
const COUPLING_VERDICTS_PER_TICK=2;
async function callSelf(token:string,body:Record<string,unknown>){
  const response=await fetch(`${env('SUPABASE_URL')}/functions/v1/dob-watcher`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},
    body:JSON.stringify(body)});
  const text=await response.text();
  return response.ok?JSON.parse(text):{error:`HTTP ${response.status}: ${text.slice(0,200)}`};
}
async function tick(client:any,token:string,dry=false,probes:number[]=[]){
  const started=performance.now(),evaluatedAt=Math.floor(Date.now()/60000)*60,results:Record<string,unknown>={};
  for(const instrument of INSTRUMENTS){
    try{
      const response=await fetch(`${env('SUPABASE_URL')}/functions/v1/dob-watcher`,{method:'POST',
        headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify({instrument,evaluatedAt,dry,probes})});
      const text=await response.text();
      if(!response.ok)throw new Error(`HTTP ${response.status}: ${text.slice(0,200)}`);
      const result=JSON.parse(text);results[instrument]=result;
      // Kopplung v3 in eigenen Aufrufen, nacheinander wie die Instrumente (nie parallel, CPU zählt je Worker): fällige Listen (A), sonst
      // offene Urteile (B, je Aufruf eins, höchstens COUPLING_VERDICTS_PER_TICK).
      if(!dry&&result?.coupling?.due?.length)result.couplingBuild=await callSelf(token,{instrument,evaluatedAt,buildCoupling:result.coupling.due});
      else if(!dry&&result?.coupling?.pending){
        result.couplingVerdicts=[];
        for(let i=0;i<Math.min(result.coupling.pending,COUPLING_VERDICTS_PER_TICK);i++){
          const r=await callSelf(token,{instrument,evaluatedAt,verdictCoupling:result.coupling.asked});
          result.couplingVerdicts.push(r);
          if(r.error||!r.judged)break;
        }
      }
    }catch(error){results[instrument]={error:await reportError(client,instrument,error)};}
  }
  // Auch außerhalb 02–22 Uhr: Wiederholungen und Ausfallmeldungen dürfen nicht bis zum Morgen warten.
  const delivery=dry?null:await flushDobOutbox(client,env,Math.floor(Date.now()/1000)).catch(error=>({error:error instanceof Error?error.message:String(error)}));
  return {evaluatedAt,runtimeMs:Math.round(performance.now()-started),instruments:results,delivery};
}

Deno.serve(async request=>{
  if(request.method==='OPTIONS')return new Response(null,{headers});
  const client=db();
  if(request.method==='GET')return json(checked(await client.from('dob_watcher_state').select('*').in('instrument',INSTRUMENTS).order('instrument').limit(10)));
  if(request.method!=='POST')return json({error:'Method not allowed'},405);
  const token=request.headers.get('authorization')?.replace(/^Bearer /,'');
  // Secret-Name bewusst alt: dob-watcher und mt5-health teilen das Vault-Secret setup2_watch_token der Cronjobs.
  if(!await secretMatches(token,env('SETUP2_WATCH_TOKEN')))return json({error:'Unauthorized'},401);
  const body=await request.json().catch(()=>({}));
  try{
    // Testnachricht: belegt Zustellung an den Kanal, bevor der erste echte Alarm kommt.
    if(body?.test){
      const now=Math.floor(Date.now()/1000);
      await record(client,{id:`dob:test:${new Date(now*1000).toISOString()}`,instrument:'XAUUSD',phase:'test',signalAt:now,
        text:`🧪 DOB-Watcher ${INSTRUMENTS.join(', ')}: Testnachricht ${berlinDateStrFor(now)} ${formatBerlinTime(now)}. Ab jetzt kommen Alarme beim OB2-Retest und beim Entry (02:00–22:00).`});
      return json(await flushDobOutbox(client,env,now));
    }
    const probes=Array.isArray(body?.probes)?body.probes.filter(Number.isFinite):[];
    // Instrument-Aufruf vom Verteiler (tick): Minute steht schon fest, also nicht noch einmal auf die Kerze warten.
    const couplingKeys=(list:unknown)=>Array.isArray(list)?list.filter((k:unknown)=>typeof k==='string'&&/^-?1:\d+$/.test(k)):[];
    if(INSTRUMENTS.includes(body?.instrument)&&Number.isInteger(body?.evaluatedAt)&&Array.isArray(body?.verdictCoupling)){
      try{return json(await verdictCouplingCandidate(client,body.instrument,body.evaluatedAt,couplingKeys(body.verdictCoupling),Boolean(body.dry)));}
      catch(error){console.error('Kopplungsurteil fehlgeschlagen',body.instrument,error);return json({error:error instanceof Error?error.message:String(error)},500);}
    }
    if(INSTRUMENTS.includes(body?.instrument)&&Number.isInteger(body?.evaluatedAt)&&Array.isArray(body?.buildCoupling)){
      const keys=couplingKeys(body.buildCoupling);
      try{return json(await buildCouplingLists(client,body.instrument,body.evaluatedAt,keys,Boolean(body.dry)));}
      catch(error){console.error('Kopplungsbau fehlgeschlagen',body.instrument,error);return json({error:error instanceof Error?error.message:String(error)},500);}
    }
    if(INSTRUMENTS.includes(body?.instrument)&&Number.isInteger(body?.evaluatedAt)){
      try{return json(await tickInstrument(client,body.instrument,body.evaluatedAt,Boolean(body.dry),probes,undefined,body.coupling));}
      catch(error){return json({error:await reportError(client,body.instrument,error)});}
    }
    // FXCM liefert die M1-Kerze erst ~14 s nach Schluss (10 s Abschlussabstand + Upload). Ohne Warten sieht der Lauf zu :00 sie nicht,
    // und jeder Alarm kommt eine Minute zu spät.
    const wait=CANDLE_ARRIVAL_SECONDS*1000-Date.now()%60000;
    if(!body?.dry&&wait>0)await new Promise(resolve=>setTimeout(resolve,wait));
    return json(await tick(client,token!,Boolean(body?.dry),probes));
  }catch(error){
    return json({error:error instanceof Error?error.message:String(error)},500);
  }
});
