import {formatBerlinTime,formatDatedTime} from './berlinTime.js';
import {dobPoiLabel} from './dobPoiLabel.js';
import {dobPrice,dobTpLine,dobBlockReasonText} from './dobAlarm.js';
import {dobRowGuardrailReason} from './dobGuardrails.js';
import {dobFeature,dobNewEntryOb} from './dobTradeFeatures.js';

// DOB Setup Checklist (Chart-Seite): erklärt einen DOB-Trade aus dob_trade_setups. row = Lauf-Zeile, pair = dasselbe Paar aus
// detectDoubleOrderBlocks (OB-Grenzen, Retests, Bestätigungskerze; null, solange es rechnet oder fehlt), config/blockStats = Konfig
// der POI-Art wie im Alarm. Abschnitte: POI, DOB, Targets, Anti-Confluences, Entry; frames = OB-Rahmen wie ChecklistOrderBlock.
const SOURCE_KIND={liquidity:'M5-Pivot',orderBlock:'OB-Kante'};
const ROUTE_REASON={opposingFvgOpen:'offene Gegen-FVG vor dem Entry',outsideEntryWindow:'außerhalb des Entry-Fensters',entryAlreadyFound:'Entry a schon gefunden'};
const COUNTER_DOB={none:'Kein Gegen-DOB seit dem POI-Retest.',dead:'Toter Gegen-DOB (Retest bereits gescheitert).',live:'Lebender Gegen-DOB in Gegenrichtung.'};
// Alter immer in Stunden (Philip: „Alter XX h“), auch über einen Tag; dobAge schaltet dort auf Tage um.
const hours=sec=>`${(sec/3600).toLocaleString('de-DE',{maximumFractionDigits:1})} h`;
const frame=(ob,dir,label)=>({ob:{dir,top:ob.top,bottom:ob.bottom,startTime:ob.startTime},label});

// Erste M5-Kerze ab der Sweep-Kerze, deren Docht das Sweep-Extrem bildet (dir -1 = Short-OBs, also Hoch; 1 = Long, Tief).
function extremeTime(m5,touch,extreme,dir){
 const c=m5?.find(c=>c.time>=touch&&Math.abs((dir===-1?c.high:c.low)-extreme)<1e-9);
 return c?formatBerlinTime(c.time):null;
}

function poiSection(row,dir,m5){
 const f=row.features??{},price=v=>dobPrice(v,row.instrument);
 const zone=Number.isFinite(row.poi_zone_top)?{top:row.poi_zone_top,bottom:row.poi_zone_bottom,startTime:row.poi_zone_start}:null;
 // Lauf v3: der LS, dessen Sweep den DOB erzeugt hat (dobLqSweepCoupling.js), keine LS-Reaktion-Zeile. Kompakt als Tabelle (Philip:
 // „zu viel Text“): alle Level der Sweep-Kerze, ältestes zuerst, Alter bis zur Sweep-Kerze; darunter das LS-Level = Sweep-Extrem (R1)
 // mit der Zeit der M5-Kerze, die es bildet (m5 aus useDobTradePair; bis dahin leer). grid-Zeilen haben gleich viele Zellen, damit die Spalten bündig stehen.
 if(row.poi_kind==='ts11'&&f.poi_match==='causal'&&Number.isFinite(f.poi_ls_price)){
  const touch=f.poi_ls_touched_time,extreme=f.poi_coupling?.r1?.extreme;
  const levels=[...(f.poi_ls_levels??[{price:f.poi_ls_price,pivotTime:f.poi_ls_pivot_time,sourceKind:'liquidity'}])].sort((a,b)=>a.pivotTime-b.pivotTime);
  const r3=f.poi_coupling?.r3;
  // R3 in H1-ATR (Philips Messgröße); ältere Läufe ohne H1-Wert zeigen nichts.
  return {status:'passed',lines:Number.isFinite(r3?.multipleH1)?[`Abstand LS-Extrem → OB2: ${r3.multipleH1.toLocaleString('de-DE')} H1-ATR`]:[],grid:[...levels.map(l=>['LQ-Level',price(l.price),SOURCE_KIND[l.sourceKind]??l.sourceKind,formatDatedTime(l.pivotTime),
    `(Alter ${hours(touch-l.pivotTime)})`]),...(Number.isFinite(extreme)?[['LS-Level',price(extreme),'',extremeTime(m5,touch,extreme,dir)??'','']]:[])],
   frames:zone?[frame(zone,dir,`Umkehr-OB nach dem Sweep (${formatBerlinTime(zone.startTime)})`)]:[]};
 }
 return {status:row.poi_kind?'passed':'unknown',lines:[dobPoiLabel(row)],frames:zone?[frame(zone,dir,`POI-Zone (${formatBerlinTime(zone.startTime)})`)]:[]};
}

function dobSection(row,pair,dir){
 const neu=dobNewEntryOb(row),entryFrames=neu?[frame(neu,dir,`Entry-OB (${formatBerlinTime(neu.startTime)})`)]:[];
 if(!pair)return {status:'unknown',lines:[`OB1 ${formatDatedTime(row.first_ob_start)} · OB2 ${formatDatedTime(row.second_ob_start)} (OB-Grenzen werden nachgerechnet)`],frames:entryFrames};
 const ob1=pair.firstOrderBlock,ob2=pair.secondOrderBlock;
 return {status:'passed',lines:[`OB1 erkannt ${formatBerlinTime(ob1.recognizedAt)}, retestet ${formatBerlinTime(pair.firstRetest.candleTime)} · OB2 erkannt ${formatBerlinTime(ob2.recognizedAt)}, retestet ${formatBerlinTime(pair.secondRetest.candleTime)}.`],
  frames:[frame(ob1,dir,`OB1 (${formatBerlinTime(ob1.startTime)})`),frame(ob2,dir,`OB2 (${formatBerlinTime(ob2.startTime)})`),...entryFrames]};
}

// Sperren der Konfig: Gegen-DOB und Gegenkerzen sind Anti-Confluences, alles andere (Monat, Sperrzeit, Zonenalter) betrifft den Entry selbst.
const ANTI_REASONS=new Set(['counterDob','counterCandles','counterPa','counterImpulse','counterFvg']);
const blockReason=(row,config)=>config?dobRowGuardrailReason(config,row):null;

function targetSection(row,config,blockStats){
 const line=dobTpLine({direction:row.direction,entryTime:row.entry_time,entryPrice:row.entry_price,stopPrice:row.stop_price,instrument:row.instrument,
  counterDob:{status:row.counter_dob_status??null}},config,blockStats);
 const reason=blockReason(row,config),blocked=reason&&!ANTI_REASONS.has(reason);
 return {status:!line?'unknown':blocked?'found':'passed',lines:[line??'Keine Setup-Konfiguration geladen.',
  ...(blocked?[`Die Konfig sperrt diesen Entry: ${dobBlockReasonText(reason,config,row.entry_time)}.`]:[])],frames:[]};
}

// Anti-Confluences des DOB stehen als Merkmal in der Lauf-Zeile; sperren tut erst die Konfig (Statistik, Watcher), nicht der Lauf.
function antiSection(row,config){
 const n3=dobFeature(row.features,'counterCandles3'),n5=dobFeature(row.features,'counterCandles5');
 const r=blockReason(row,config),reason=ANTI_REASONS.has(r)?r:null;
 return {status:reason?'found':'clear',lines:[COUNTER_DOB[row.counter_dob_status]??'Gegen-DOB nicht gemessen.',
  ...(n3!=null?[`Gegenkerzen vor dem Entry: ${n3} von 3 bzw. ${n5} von 5 letzten M5 gegen den Trade.`]:[]),
  reason?`Die Konfig sperrt diesen Trade: ${dobBlockReasonText(reason,config,row.entry_time)}.`:'Keine Anti-Confluence sperrt diesen Trade.'],frames:[]};
}

function entrySection(row,pair){
 const price=v=>dobPrice(v,row.instrument),side=row.direction==='short'?'bärische':'bullische';
 // Das Paar kennt nur den Entry an OB2. Lag er an einem neuen OB, gelten dessen Retest, Kerze und SL-Anker nicht.
 const neu=dobNewEntryOb(row),entry=neu?null:pair?.entries?.[row.route],conf=entry?.confirmationCandleTime??row.entry_time-60;
 const why=neu
  ?`Nach dem Retest des neuen M5-OB (${formatBerlinTime(neu.startTime)}) schließt eine ${side} M1-Engulfing. Route d steigt mit ihrem Schluss ein, ohne auf eine M1-FVG zu warten.`
  :row.route==='d'
  ?`Nach dem OB2-Retest${pair?` (${formatBerlinTime(pair.secondRetest.candleTime)})`:''} schließt eine ${side} M1-Engulfing. Route d steigt mit ihrem Schluss ein, ohne auf eine M1-FVG zu warten.`
  :row.route==='a'
  ?`Nach dem OB2-Retest${pair?` (${formatBerlinTime(pair.secondRetest.candleTime)})`:''} bildet die M1-Reaktion eine ${side} M1-FVG, keine offene Gegen-FVG davor. Route a steigt sofort bei ihrer Bestätigung ein.`
  :`Route a kam nicht zustande${pair?.entries?.a?.reason?` (${ROUTE_REASON[pair.entries.a.reason]??pair.entries.a.reason})`:''}. Route b wartet, bis die Reaktions-FVG zu mindestens 50 % retestet ist, und steigt mit der nächsten ${side} M1-Kerze ein.`;
 const stop=neu?' (ferne Kante des Entry-OB)':entry?.stopAnchor==='m5-edge'?' (ferne OB2-Kante, weil eine OB-FVG offen war)':entry?.stopAnchor==='retestExtreme'?' (Extrem beim Retest)':entry?.stopAnchor==='m5FarEdge'?' (ferne OB2-Kante)':'';
 return {status:'passed',lines:[why,`Bestätigungskerze: M1 ${formatBerlinTime(conf)} Uhr, Entry ${formatDatedTime(row.entry_time)} Uhr zum Schlusskurs ${price(row.entry_price)}.`,
  `SL ${price(row.stop_price)}${stop}.`],frames:[]};
}

export function dobSetupChecklistSections({row,pair=null,config=null,blockStats=null,m5=null}){
 const dir=row.direction==='short'?-1:1;
 return [['poi','POI',poiSection(row,dir,m5)],['dob','DOB',dobSection(row,pair,dir)],['targets','Targets',targetSection(row,config,blockStats)],
  ['antiConfluences','Anti-Confluences',antiSection(row,config)],['entry','Entry',entrySection(row,pair)]]
  .map(([key,title,s],i)=>({key,title,letter:String.fromCharCode(65+i),...s}));
}
// Paar-ID aus der Lauf-Zeile: setup_id = Paar-ID plus Route.
export const dobPairIdOf=row=>row.setup_id.replace(/:[abd]$/,'');
