import {TradeMarkerPrimitive,tradeOptions} from './tradeMarkers.js';
import {LiquidityLinePrimitive} from './liquidity.js';
import {ScalePrimitive} from './scaleRendering.js';
import {entryRiskScale,entryRiskSpec} from './chartTechnik/index.ts';
import {cssColor,cssColorScaled} from './chartColors.js';
import {OrderBlockPrimitive} from './orderBlocks.js';
import {dobPoiLabel,dobLsReactionLabel} from './dobPoiLabel.js';
import {dobNewEntryOb} from './dobTradeFeatures.js';
import {barSecondsFor} from './timeframes.js';
import {lineWidth} from './chartLineWidths.js';
import {fmtPrice,pricePrecisionForInstrument} from './format.js';
import {formatBerlinTime} from './berlinTime.js';
import {TRADE_SETUP_OB_WIDTH_SEC,TRADE_SETUP_OB_FILL_RATIO,TRADE_SETUP_OB_BORDER_RATIO} from './priceChartConstants.js';

// Ein DOB-Statistik-Trade (Zeile aus dob_trade_setups) im Chart: Entry→Exit-Marke wie Journal-Trades, SL/TP nur vom Entry bis
// zum Exit (keine Linien über den ganzen Chart) und die R-Skala (am Entry oder an der letzten Kerze). Offene Trades laufen bis zur letzten Kerze.
const OUTCOME={success:'win',loss:'loss'};
export function dobTradePosition(row){
 return {id:row.id,direction:row.direction,entryTime:row.entry_time,entryPrice:row.entry_price,
  exitTime:row.exit_time,exitPrice:row.exit_price,outcome:OUTCOME[row.outcome]??null};
}

// Zieht Entry/SL/TP in die Preisskala, solange der Trade im sichtbaren Bereich liegt; sonst läge der TP oft außerhalb.
class DobTradeAutoscale {
 constructor(row,candles){
  const index=t=>{const i=candles.findIndex(c=>c.time>=t);return i<0?candles.length-1:i;};
  this.from=index(row.entry_time);this.to=row.exit_time==null?candles.length-1:index(row.exit_time);
  const prices=[row.entry_price,row.stop_price,row.target_price,row.poi_zone_top,row.poi_zone_bottom].filter(Number.isFinite);
  this.range={minValue:Math.min(...prices),maxValue:Math.max(...prices)};
 }
 paneViews(){return [];}
 autoscaleInfo(start,end){return end>=this.from&&start<=this.to?{priceRange:this.range}:null;}
}

// Ausschnitt beim Sprung: ab Retest des POI (falls vorhanden), sonst ab Entry, bis Exit.
export function dobTradeFrame(row){
 const retest=Number.isFinite(row.poi_retest_age_seconds)?row.first_ob_start-row.poi_retest_age_seconds:Infinity;
 // LQ-Sweep: ab dem gesweepten Level des LS-Reaktion, damit Pivot und Sweep im Bild sind.
 const lsPivot=hasLsPoi(row)?Math.min(...dobLsReactionLevels(row).map(l=>l.pivotTime).filter(Number.isFinite),Infinity):Infinity;
 return {from:Math.min(row.entry_time,retest,Number.isFinite(lsPivot)?lsPivot:Infinity),to:row.exit_time??row.entry_time};
}

// LS des LQ-Sweep-POI = bestandene LS-Reaktion-Quelle, die der Lauf gespeichert hat (features.poi_ls_*); ältere Läufe ohne sie zeigen die
// Primär-LS der trade_setups-Zeile (row.lsReaction).
// Kausale LS-Auswahl (Lauf v2, poi_ls_source): alle LS der Sweep-Kerze; 'none' = kein kausaler Sweep, dann keine LS-Linie statt der
// Primär-LS der Zeile.
// TS3-Läufe (v7+) haben keine trade_setups-Zeile, der LS steht nur in features.
const hasLsPoi=row=>row.lsReaction!=null||Number.isFinite(row.features?.poi_ls_price);
function dobLsReactionLevels(row){
 const f=row.features??{};
 if(f.poi_ls_source==='none')return [];
 const ls=dobLsReactionLs(row);
 return Array.isArray(f.poi_ls_levels)&&f.poi_ls_levels.length?f.poi_ls_levels.map(l=>({price:l.price,pivotTime:l.pivotTime,touchedTime:ls.touchedTime})):[ls];
}
function dobLsReactionLs(row){
 const f=row.features??{},ts=row.lsReaction,sec=t=>Date.parse(t)/1000;
 return Number.isFinite(f.poi_ls_price)?{price:f.poi_ls_price,pivotTime:f.poi_ls_pivot_time,touchedTime:f.poi_ls_touched_time}
  :{price:ts.ls_price==null?null:Number(ts.ls_price),pivotTime:sec(ts.ls_pivot_time),touchedTime:sec(ts.ls_touched_time)};
}

// Entry→Exit-Marke plus SL/TP vom Entry bis endTime; geteilt von Detail-Sprung (renderDobTrade) und Lauf-Positionen im Hauptchart.
// labels: Marken- und Linien-Labels immer zeigen (Einzel-Trade); muted: grau (gesperrter Trade, nur zur Ansicht).
export function addDobPosition(add,{position,stopPrice,targetPrice,targetLabel,endTime},candles,eventBarSeconds,{labels=false,muted=false}={}){
 const grey=cssColor('tradeInvalid');
 const greyed=muted?{entryColor:grey,entryColorKey:'tradeInvalid',exitColor:grey,exitColorKey:'tradeInvalid',connectorColor:grey}:{};
 add(new TradeMarkerPrimitive(position,{...tradeOptions(position,labels,false,false),...greyed,eventBarSeconds},candles));
 for(const [price,styleKey,label] of [[stopPrice,'tradeLoss','SL'],[targetPrice,'tradeWin',targetLabel]])
  if(Number.isFinite(price))add(new LiquidityLinePrimitive({price,pivotTime:position.entryTime,endTime},
   {color:muted?grey:cssColor(styleKey),lineWidth:1,label,labelSide:'end-above',forceLabel:labels,eventBarSeconds},candles));
}

// scaleAtLastCandle: R-Skala an der letzten (Replay-)Kerze statt am Entry — nur der Statistik-Detail-Chart, der Chart-Debugger
// (DobEntryM1Section) rahmt bis kurz nach dem Exit und bleibt beim Entry.
export function renderDobTrade(series,row,primitives,candles,currentBar,targetLabel='TP 2R',{scaleAtLastCandle=false}={}){
 for(const p of primitives)series.detachPrimitive(p);
 primitives.length=0;
 if(!row||!candles.length)return;
 const eventBarSeconds=barSecondsFor(currentBar),position=dobTradePosition(row);
 const endTime=row.exit_time??candles.at(-1).time;
 const add=p=>{series.attachPrimitive(p);primitives.push(p);};
 addDobPosition(add,{position,stopPrice:row.stop_price,targetPrice:row.target_price,targetLabel,endTime},candles,eventBarSeconds,{labels:true});
 const spec=entryRiskSpec(entryRiskScale(row.entry_price,row.stop_price,[{label:'TP',price:row.target_price}],row.instrument,row.direction),
  'SL','rScale',row.instrument);
 // An der letzten Kerze ist Platz, am Entry lag sie mitten im Kursgeschehen. side -1: Striche nach links, Labels rechts ins Leere.
 if(spec)add(new ScalePrimitive(scaleAtLastCandle?{...spec,side:-1,startTime:candles.at(-1).time}:{...spec,startTime:row.entry_time},candles));
 if(row.poi_kind==='ts11'){if(hasLsPoi(row))addLsReactionPoi(add,row,candles,eventBarSeconds);}
 // POI (v1/v2): H1/H4-Zone golden ab Zonenstart bis Exit, dazu der Retest (Start der letzten Touch-Episode vor OB1)
 // als kurze Marke an der Kante, an der der Preis die Zone berührt. Vor dem Kerzenfenster beginnende Zonen starten am Fensterrand.
 else if([row.poi_zone_top,row.poi_zone_bottom,row.poi_zone_start].every(Number.isFinite)){
  add(new OrderBlockPrimitive({top:row.poi_zone_top,bottom:row.poi_zone_bottom,startTime:row.poi_zone_start,
   drawStartTime:Math.max(row.poi_zone_start,candles[0].time),endTime,touched:true},
   {fillColor:cssColorScaled('dobPoi',.18),borderColor:cssColor('dobPoi'),textColor:cssColor('dobPoi'),borderWidth:2,
    label:`POI ${dobPoiLabel(row)}`,forceLabel:true,eventBarSeconds},candles));
  if(Number.isFinite(row.poi_retest_age_seconds)){
   const retest=row.first_ob_start-row.poi_retest_age_seconds;
   add(new LiquidityLinePrimitive({price:row.direction==='long'?row.poi_zone_top:row.poi_zone_bottom,pivotTime:retest,endTime:retest+3*eventBarSeconds},
    {color:cssColor('dobPoi'),lineWidth:4,label:'Retest',labelSide:'end-above',forceLabel:true,eventBarSeconds},candles));
  }
 }
 // OB1/OB2 zeichnet der DOB-Indikator, einen neuen OB nach OB2 kennt er nicht. Aussehen wie dort (doubleOrderBlockRendering.js).
 // labelEdge: bei flacher Box steht das Label jenseits der SL-Kante statt über den Kerzen.
 const entryOb=dobNewEntryOb(row);
 if(entryOb)add(new OrderBlockPrimitive({...entryOb,endTime:row.entry_time,touched:true},
  {fillColor:cssColorScaled('dobConfirmed',.12),borderColor:cssColor('dobConfirmed'),textColor:cssColor('dobConfirmed'),borderWidth:1,
   label:`Entry-OB ${formatBerlinTime(entryOb.startTime)}`,forceLabel:true,labelEdge:row.direction==='long'?'top':'bottom',eventBarSeconds},candles));
 add(new DobTradeAutoscale(row,candles));
}

// LQ-Sweep-POI (Philip: der goldene „POI … Überlappung“-Kasten sagt nichts): stattdessen das LS-Reaktion-Setup wie im Chart sonst,
// gesweepte LS-Linie vom Pivot bis zum Sweep plus kurze Sweep-Marke und die LS-Reaktion-OB-Box, Farben/Breiten wie
// usePriceChartTradeSetupDrawing (tradeSetupShort/-Long). lsReaction = trade_setups-Zeile, geladen in useDobChartRoute; ohne sie keine Box.
function addLsReactionPoi(add,row,candles,eventBarSeconds){
 const ts=row.lsReaction,f=row.features??{},key=row.direction==='short'?'tradeSetupShort':'tradeSetupLong',sec=t=>Date.parse(t)/1000;
 const box=ts?{top:Number(ts.ob_top),bottom:Number(ts.ob_bottom),start:sec(ts.ob_start_time)}:{};
 const price=v=>fmtPrice(Number(v),pricePrecisionForInstrument(row.instrument)),levels=dobLsReactionLevels(row),swept=levels[0]?.touchedTime;
 for(const {price:lsPrice,pivotTime:lsPivot} of levels)if([lsPivot,swept].every(Number.isFinite)&&lsPrice!=null)
  add(new LiquidityLinePrimitive({price:Number(lsPrice),pivotTime:Math.max(lsPivot,candles[0].time),endTime:swept},
   {color:cssColor(key),lineWidth:lineWidth(key),label:`LS ${price(lsPrice)}`,labelSide:'end-above',forceLabel:true,eventBarSeconds},candles));
 if(Number.isFinite(swept)&&levels[0]?.price!=null)add(new LiquidityLinePrimitive({price:Number(levels[0].price),pivotTime:swept,endTime:swept+3*eventBarSeconds},
  {color:cssColor(key),lineWidth:4,label:`Sweep ${formatBerlinTime(swept)}`,labelSide:'end-below',forceLabel:true,eventBarSeconds},candles));
 if(Number.isFinite(box.start))add(new OrderBlockPrimitive({top:box.top,bottom:box.bottom,startTime:box.start,
  drawStartTime:Math.max(box.start,candles[0].time),endTime:box.start+TRADE_SETUP_OB_WIDTH_SEC,touched:true},
  {fillColor:cssColorScaled(key,TRADE_SETUP_OB_FILL_RATIO),borderColor:cssColorScaled(key,TRADE_SETUP_OB_BORDER_RATIO),borderWidth:lineWidth(key),
   textColor:'rgba(255, 255, 255, 0.9)',forceLabel:true,eventBarSeconds,
   label:dobLsReactionLabel({tradeSetupId:ts?.id??f.poi_trade_setup_id,match:f.poi_match,gapUsd:f.poi_gap_usd,lsCount:f.poi_ls_count,
    lsPrice:f.poi_match==='causal'||!ts?f.poi_ls_price:null,lsTouchedTime:f.poi_match==='causal'||!ts?f.poi_ls_touched_time:null})},candles));
}
